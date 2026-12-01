<?php

namespace App\Services;

use App\Models\Assessment;
use App\Models\AssessmentType;
use App\Models\AuditLog;
use App\Models\Enrollment;
use App\Models\FinalGrade;
use App\Models\Grade;
use App\Models\ImportBatch;
use App\Models\Score;
use App\Models\SemesterGradingRule;
use App\Models\Setting;
use App\Models\Subject;
use App\Models\SubjectStandard;
use App\Models\TeacherSubject;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Layanan Terpusat Perhitungan Nilai Akhir Berbobot, Evaluasi KKM,
 * dan Sinkronisasi Skema 3NF (assessments, scores, final_grades, grades).
 */
class GradingService
{
    /** @var array<int, array<string, float>> */
    private static array $weightsCache = [];

    /** @var array<string, float> */
    private static array $kkmCache = [];

    /** @var array<int, ?Subject> */
    private static array $subjectCache = [];

    public static function flushCache(): void
    {
        self::$weightsCache = [];
        self::$kkmCache = [];
        self::$subjectCache = [];
    }

    /**
     * Ambil bobot komponen penilaian untuk suatu semester:
     * Mengutamakan tabel `semester_grading_rules`, lalu `assessment_types`, lalu `settings`.
     *
     * @return array<string, float> contoh: ['tugas' => 30.0, 'uh' => 40.0, 'pts' => 15.0, 'pas' => 15.0, 'blok' => 30.0]
     */
    public static function weightsForSemester(?int $semesterId = null): array
    {
        $cacheKey = $semesterId ?? 0;
        if (isset(self::$weightsCache[$cacheKey])) {
            return self::$weightsCache[$cacheKey];
        }

        $taskWeight = (float) (Setting::getValue('grades.task_weight', 30) ?: 30);
        $uhWeight = (float) (Setting::getValue('grades.uh_weight', 40) ?: 40);
        $blockWeight = (float) (Setting::getValue('grades.block_weight', 30) ?: 30);

        $weights = [
            'tugas' => $taskWeight,
            'uh' => $uhWeight,
            'pts' => round($blockWeight / 2, 2),
            'pas' => round($blockWeight / 2, 2),
            'blok' => $blockWeight,
        ];

        try {
            if ($semesterId) {
                $rules = SemesterGradingRule::with('assessmentType')
                    ->where('semester_id', $semesterId)
                    ->get();

                if ($rules->isNotEmpty()) {
                    foreach ($rules as $rule) {
                        if ($rule->assessmentType?->code) {
                            $weights[$rule->assessmentType->code] = (float) $rule->weight;
                        }
                    }
                    return self::$weightsCache[$cacheKey] = $weights;
                }
            }

            $types = AssessmentType::where('is_active', true)->get(['code', 'default_weight']);
            foreach ($types as $type) {
                if ((float) $type->default_weight > 0) {
                    $weights[$type->code] = (float) $type->default_weight;
                }
            }
        } catch (\Throwable) {
            // Fallback ke bobot default bila tabel belum dimigrasikan pada lingkungan lama
        }

        return self::$weightsCache[$cacheKey] = $weights;
    }

    /**
     * Ambil KKM efektif untuk suatu mata pelajaran (mendukung standar per jenjang/tahun).
     */
    public static function effectiveKkm(
        Subject|int|null $subject,
        ?int $classLevelId = null,
        ?int $academicYearId = null,
        ?float $fallbackKkm = null
    ): float {
        $subjectId = is_int($subject) ? $subject : $subject?->id;
        $cacheKey = ($subjectId ?? 0) . ':' . ($classLevelId ?? 0) . ':' . ($academicYearId ?? 0) . ':' . ($fallbackKkm ?? 'null');
        if (isset(self::$kkmCache[$cacheKey])) {
            return self::$kkmCache[$cacheKey];
        }

        if (is_int($subject)) {
            if (!array_key_exists($subject, self::$subjectCache)) {
                self::$subjectCache[$subject] = Subject::find($subject);
            }
            $subjectModel = self::$subjectCache[$subject];
        } else {
            $subjectModel = $subject;
            if ($subjectModel) {
                self::$subjectCache[$subjectModel->id] = $subjectModel;
            }
        }

        if ($subjectId && $classLevelId && $academicYearId) {
            try {
                $std = SubjectStandard::where('subject_id', $subjectId)
                    ->where('class_level_id', $classLevelId)
                    ->where('academic_year_id', $academicYearId)
                    ->first();
                if ($std) {
                    return self::$kkmCache[$cacheKey] = (float) $std->kkm;
                }
            } catch (\Throwable) {
                // Abaikan jika belum ada baris standar khusus
            }
        }

        if ($subjectModel && $subjectModel->kkm !== null && (float) $subjectModel->kkm > 0) {
            return self::$kkmCache[$cacheKey] = (float) $subjectModel->kkm;
        }

        if ($fallbackKkm !== null && $fallbackKkm > 0) {
            return self::$kkmCache[$cacheKey] = $fallbackKkm;
        }

        return self::$kkmCache[$cacheKey] = (float) (Setting::getValue('grades.kkm_default', 75) ?: 75);
    }

    /**
     * Normalisasi skor mentah terhadap nilai maksimal ke skala 0..100.
     */
    public static function normalizeScore(float $score, float $maxScore = 100.0): float
    {
        $max = $maxScore > 0 ? $maxScore : 100.0;
        return round(($score / $max) * 100.0, 2);
    }

    /**
     * Hitung nilai akhir berbobot untuk sekumpulan baris Grade pada satu mata pelajaran.
     *
     * Aturan:
     * 1. Setiap skor dinormalisasi terhadap `max_score` ke skala 0..100.
     * 2. Dihitung rata-rata per jenis komponen (`tugas`, `uh`, `pts`, `pas`, `blok`).
     * 3. Nilai akhir adalah rata-rata tertimbang berdasarkan bobot komponen yang sudah memiliki nilai.
     */
    public static function computeWeightedAverage(
        Collection $gradeItems,
        array|int|null $weightsOrSemesterId = null,
        ?array $explicitWeights = null
    ): ?float {
        if ($gradeItems->isEmpty()) {
            return null;
        }

        $weights = is_array($weightsOrSemesterId)
            ? $weightsOrSemesterId
            : ($explicitWeights ?? self::weightsForSemester(is_int($weightsOrSemesterId) ? $weightsOrSemesterId : null));

        $byType = $gradeItems->groupBy(fn ($g) => strtolower((string) $g->type));
        $weightedSum = 0.0;
        $totalActiveWeight = 0.0;

        foreach ($byType as $type => $items) {
            $normalizedScores = $items->map(fn ($item) => self::normalizeScore(
                (float) $item->score,
                (float) ($item->max_score ?? 100.0)
            ));

            $typeMean = $normalizedScores->avg();
            $w = (float) ($weights[$type] ?? 20.0);

            $weightedSum += ($typeMean * $w);
            $totalActiveWeight += $w;
        }

        if ($totalActiveWeight <= 0) {
            return round((float) $gradeItems->avg('score'), 1);
        }

        return round($weightedSum / $totalActiveWeight, 1);
    }

    /**
     * Sinkronkan penyimpanan penilaian dari NilaiController ke tabel 3NF
     * (`assessments`, `scores`, `final_grades`) sekaligus `grades`.
     */
    public static function syncAssessmentScores(
        TeacherSubject $ts,
        string $typeCode,
        string $label,
        string $date,
        float $maxScore,
        array $studentScores,
        int $teacherId,
        string $source = 'manual',
        ?int $importBatchId = null
    ): int {
        return DB::transaction(function () use (
            $ts, $typeCode, $label, $date, $maxScore, $studentScores, $teacherId, $source, $importBatchId
        ) {
            $assessmentType = AssessmentType::firstOrCreate(
                ['code' => strtolower($typeCode)],
                ['name' => strtoupper($typeCode), 'default_weight' => 25.00, 'is_active' => true]
            );

            $assessment = Assessment::updateOrCreate(
                [
                    'teacher_subject_id' => $ts->id,
                    'assessment_type_id' => $assessmentType->id,
                    'title' => $label,
                ],
                [
                    'max_score' => $maxScore,
                    'date' => $date,
                ]
            );

            // Peta enrollment aktif siswa di kelas ini
            $enrollmentsByStudent = Enrollment::where('classroom_id', $ts->classroom_id)
                ->pluck('id', 'student_id');

            $saved = 0;
            $touchedStudentIds = [];

            foreach ($studentScores as $row) {
                $studentId = (int) $row['student_id'];
                $rawScore = $row['score'] ?? null;

                $gradeKey = [
                    'student_id' => $studentId,
                    'subject_id' => $ts->subject_id,
                    'classroom_id' => $ts->classroom_id,
                    'semester_id' => $ts->semester_id,
                    'type' => strtolower($typeCode),
                    'label' => $label,
                ];

                // Nilai null atau kosong saat input nilai otomatis dianggap = 0
                $numericScore = ($rawScore === null || $rawScore === '') ? 0.0 : (float) $rawScore;

                Grade::updateOrCreate($gradeKey, [
                    'teacher_id' => $teacherId,
                    'score' => $numericScore,
                    'max_score' => $maxScore,
                    'date' => $date,
                ]);

                Score::updateOrCreate(
                    [
                        'assessment_id' => $assessment->id,
                        'student_id' => $studentId,
                    ],
                    [
                        'enrollment_id' => $enrollmentsByStudent[$studentId] ?? null,
                        'score' => $numericScore,
                        'source' => $source,
                        'import_batch_id' => $importBatchId,
                    ]
                );

                $touchedStudentIds[] = $studentId;
                $saved++;
            }

            // Perbarui snapshot final_grades untuk siswa yang nilainya berubah
            self::recalculateFinalGrades($ts, array_unique($touchedStudentIds));

            return $saved;
        });
    }

    /**
     * Hitung ulang dan simpan snapshot `final_grades` untuk penugasan guru mapel.
     */
    public static function recalculateFinalGrades(TeacherSubject $ts, array $studentIds = []): void
    {
        try {
            $weights = self::weightsForSemester($ts->semester_id);
            $subject = Subject::find($ts->subject_id);
            $kkm = self::effectiveKkm($subject);

            $query = Grade::where('subject_id', $ts->subject_id)
                ->where('classroom_id', $ts->classroom_id)
                ->where('semester_id', $ts->semester_id);

            if (!empty($studentIds)) {
                $query->whereIn('student_id', $studentIds);
            }

            $gradesByStudent = $query->get()->groupBy('student_id');
            $enrollmentsByStudent = Enrollment::where('classroom_id', $ts->classroom_id)
                ->pluck('id', 'student_id');

            $targetStudents = !empty($studentIds) ? $studentIds : $gradesByStudent->keys()->all();

            $allAssessments = Grade::where('subject_id', $ts->subject_id)
                ->where('classroom_id', $ts->classroom_id)
                ->where('semester_id', $ts->semester_id)
                ->select('type', 'label', 'max_score')
                ->distinct()
                ->get();

            foreach ($targetStudents as $studentId) {
                $items = collect($gradesByStudent->get($studentId, collect()));
                if ($allAssessments->isNotEmpty()) {
                    foreach ($allAssessments as $ass) {
                        $hasItem = $items->contains(fn ($g) => $g->type === $ass->type && $g->label === $ass->label);
                        if (!$hasItem) {
                            $items->push((object) [
                                'type' => $ass->type,
                                'label' => $ass->label,
                                'score' => 0.0,
                                'max_score' => $ass->max_score ?? 100.0,
                            ]);
                        }
                    }
                }
                $finalScore = self::computeWeightedAverage($items, $weights);

                if ($finalScore === null) {
                    FinalGrade::where('teacher_subject_id', $ts->id)
                        ->where('student_id', $studentId)
                        ->delete();
                    continue;
                }

                FinalGrade::updateOrCreate(
                    [
                        'teacher_subject_id' => $ts->id,
                        'student_id' => $studentId,
                    ],
                    [
                        'enrollment_id' => $enrollmentsByStudent[$studentId] ?? null,
                        'final_score' => $finalScore,
                        'kkm_used' => $kkm,
                        'is_passed' => $finalScore >= $kkm,
                    ]
                );
            }
        } catch (\Throwable) {
            // Abaikan bila tabel final_grades belum dimigrasi
        }
    }
}

