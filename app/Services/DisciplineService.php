<?php

namespace App\Services;

use App\Models\Attendance;
use App\Models\AttitudeAssessment;
use App\Models\Semester;
use App\Models\Setting;
use App\Models\StudentLateness;
use App\Models\Violation;
use Illuminate\Support\Collection;

class DisciplineService
{
    public const BASE_POINTS = 100;

    /** @var ?array<string, mixed> */
    private static ?array $settingsCache = null;

    public static function flushCache(): void
    {
        self::$settingsCache = null;
    }

    /**
     * Ambil konfigurasi aturan poin sikap dan disiplin dari tabel settings.
     */
    public static function getSettings(): array
    {
        if (self::$settingsCache !== null) {
            return self::$settingsCache;
        }

        $pointsAlpha = (int) Setting::getValue('discipline.points_alpha', 8);
        $pointsLatePagi = (int) Setting::getValue('discipline.points_late_pagi', 6);
        $pointsLateIstirahat = (int) Setting::getValue('discipline.points_late_istirahat', 3);

        $spThresholds = Setting::getValue('discipline.sp_thresholds', [70, 59, 39]);
        if (!is_array($spThresholds) || count($spThresholds) < 3) {
            $spThresholds = [70, 59, 39];
        }

        $predicateBands = Setting::getValue('discipline.predicate_bands', [
            'Sangat Baik' => 90,
            'Baik'        => 60,
            'Cukup'       => 0,
        ]);
        if (!is_array($predicateBands)) {
            $predicateBands = [
                'Sangat Baik' => 90,
                'Baik'        => 60,
                'Cukup'       => 0,
            ];
        }

        return self::$settingsCache = [
            'points_alpha'          => max(0, $pointsAlpha),
            'points_late_pagi'      => max(0, $pointsLatePagi),
            'points_late_istirahat' => max(0, $pointsLateIstirahat),
            'sp_thresholds'         => array_values(array_map('intval', $spThresholds)),
            'predicate_bands'       => [
                'Sangat Baik' => (int) ($predicateBands['Sangat Baik'] ?? 90),
                'Baik'        => (int) ($predicateBands['Baik'] ?? 60),
                'Cukup'       => (int) ($predicateBands['Cukup'] ?? 0),
            ],
        ];
    }

    /**
     * Hitung ringkasan saldo 100 poin untuk satu siswa.
     *
     * @return array<string, mixed>
     */
    public function summarizeStudent(int $studentId, ?Semester $semester = null): array
    {
        $map = $this->summarize([$studentId], $semester);

        return $map[$studentId] ?? [];
    }

    /**
     * Hitung ringkasan saldo 100 poin, potongan (mapel, alpa, terlambat), status SP,
     * saran predikat per aspek, dan daftar alasan lengkap untuk sekumpulan siswa sekaligus.
     *
     * @param  Collection<int, int>|array<int, int>  $studentIds
     * @return array<int, array<string, mixed>>
     */
    public function summarize(Collection|array $studentIds, ?Semester $semester = null): array
    {
        $ids = collect($studentIds)->map(fn ($id) => (int) $id)->unique()->values();
        if ($ids->isEmpty()) {
            return [];
        }

        $settings = self::getSettings();
        $activeSemester = $semester ?? Semester::active() ?? Semester::latest('id')->first();
        $semesterIds = $activeSemester ? [(int) $activeSemester->id] : [];
        $semEndFormatted = $activeSemester?->end_date
            ? $activeSemester->end_date->copy()->locale('id')->translatedFormat('d M Y')
            : null;
        $semesterCleanLabel = $semEndFormatted
            ? "Bersih otomatis: {$semEndFormatted} (Akhir Semester)"
            : 'Bersih otomatis di akhir semester';

        // 1. Ambil seluruh pelanggaran siswa yang masih aktif dalam record:
        //    - Pengurangan poin < 30 (validity_period = 'semester') hanya berlaku selama semester berjalan ($activeSemester)
        //    - Pengurangan poin >= 30 (validity_period = '1_tahun') berlaku selama 12 bulan (1 tahun) sejak tanggal kasus tercatat
        $violations = !$activeSemester
            ? collect()
            : Violation::whereIn('student_id', $ids)
                ->whereNull('attendance_session_id')
                ->activeRecord($activeSemester)
                ->with([
                    'violationType:id,name,category,aspect,validity_period,score',
                    'subject:id,name,code',
                    'reporter:id,name',
                ])
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get()
                ->groupBy('student_id');

        // 2. Ambil seluruh ketidakhadiran Alpa (-8 poin, < 30 -> berlaku 1 semester berjalan)
        $alphaAttendances = empty($semesterIds)
            ? collect()
            : Attendance::whereIn('student_id', $ids)
                ->whereIn('semester_id', $semesterIds)
                ->where('status', 'alpha')
                ->with('recorder:id,name')
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get()
                ->groupBy('student_id');

        // 3. Ambil seluruh catatan keterlambatan Pagi (-6) & Istirahat (-3) (< 30 -> berlaku 1 semester berjalan)
        $latenesses = empty($semesterIds)
            ? collect()
            : StudentLateness::whereIn('student_id', $ids)
                ->whereIn('semester_id', $semesterIds)
                ->with('dutyTeacher:id,name')
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get()
                ->groupBy('student_id');

        $result = [];

        foreach ($ids as $studentId) {
            $sViolations = $violations->get($studentId, collect());
            $sAlphas = $alphaAttendances->get($studentId, collect());
            $sLates = $latenesses->get($studentId, collect());

            $mapelDeduction = 0;
            $alphaDeduction = 0;
            $lateDeduction = 0;
            $latePagiCount = 0;
            $lateIstirahatCount = 0;

            $aspectDeductions = [];
            foreach (array_keys(AttitudeAssessment::ASPECTS) as $aspectKey) {
                $aspectDeductions[$aspectKey] = 0;
            }

            $reasons = [];

            // Proses pelanggaran tata tertib / mapel
            foreach ($sViolations as $v) {
                $pts = max(0, (int) ($v->violationType?->score ?? 0));
                $mapelDeduction += $pts;

                $rawAspect = $v->violationType?->aspect ?? 'disiplin';
                $aspectKey = array_key_exists($rawAspect, AttitudeAssessment::ASPECTS) ? $rawAspect : 'disiplin';
                $aspectDeductions[$aspectKey] += $pts;

                $subjLabel = $v->subject
                    ? "Mapel {$v->subject->name}"
                    : ($v->source === 'wali_kelas' ? 'Wali Kelas' : 'Tata Tertib');
                $validityPeriod = $pts >= 30 ? '1_tahun' : 'semester';
                $cleanDateLabel = $validityPeriod === '1_tahun'
                    ? ($v->date
                        ? 'Bersih otomatis: ' . $v->date->copy()->addMonths(12)->locale('id')->translatedFormat('d M Y')
                        : 'Bersih otomatis setelah 12 bulan')
                    : $semesterCleanLabel;

                $reasons[] = [
                    'id'              => 'v_' . $v->id,
                    'date'            => $v->date ? $v->date->format('Y-m-d') : '',
                    'date_formatted'  => $v->date ? $v->date->format('d M Y') : '-',
                    'source'          => $v->source ?? 'mapel',
                    'source_label'    => $subjLabel,
                    'subject_id'      => $v->subject_id,
                    'subject_name'    => $v->subject?->name,
                    'aspect'          => $aspectKey,
                    'aspect_label'    => AttitudeAssessment::ASPECTS[$aspectKey] ?? 'Disiplin',
                    'validity_period' => $validityPeriod,
                    'validity_label'  => $validityPeriod === '1_tahun' ? 'Berlaku 1 Tahun (12 Bulan)' : 'Berlaku 1 Semester',
                    'clean_date_label'=> $cleanDateLabel,
                    'label'           => $v->violationType?->name ?? 'Pelanggaran',
                    'category'        => $v->violationType?->category ?? 'ringan',
                    'notes'           => $v->description,
                    'by'              => $v->reporter?->name ?? '-',
                    'points'          => $pts,
                ];
            }

            // Proses Alpa (per tanggal unik agar tidak dobel jika ada multi-sesi di hari yang sama)
            $uniqueAlphas = $sAlphas->unique(fn ($a) => $a->date ? $a->date->format('Y-m-d') : $a->id);
            foreach ($uniqueAlphas as $a) {
                $pts = $settings['points_alpha'];
                $alphaDeduction += $pts;
                $aspectDeductions['disiplin'] += $pts;
                $alphaValidity = $pts >= 30 ? '1_tahun' : 'semester';
                $alphaCleanLabel = $alphaValidity === '1_tahun'
                    ? ($a->date
                        ? 'Bersih otomatis: ' . $a->date->copy()->addMonths(12)->locale('id')->translatedFormat('d M Y')
                        : 'Bersih otomatis setelah 12 bulan')
                    : $semesterCleanLabel;

                $reasons[] = [
                    'id'              => 'a_' . $a->id,
                    'date'            => $a->date ? $a->date->format('Y-m-d') : '',
                    'date_formatted'  => $a->date ? $a->date->format('d M Y') : '-',
                    'source'          => 'alpha',
                    'source_label'    => 'Absensi Harian',
                    'subject_id'      => null,
                    'subject_name'    => null,
                    'aspect'          => 'disiplin',
                    'aspect_label'    => AttitudeAssessment::ASPECTS['disiplin'] ?? 'Disiplin',
                    'validity_period' => $alphaValidity,
                    'validity_label'  => $alphaValidity === '1_tahun' ? 'Berlaku 1 Tahun (12 Bulan)' : 'Berlaku 1 Semester',
                    'clean_date_label'=> $alphaCleanLabel,
                    'label'           => 'Alpa (Tanpa Keterangan)',
                    'category'        => 'sedang',
                    'notes'           => $a->notes,
                    'by'              => $a->recorder?->name ?? '-',
                    'points'          => $pts,
                ];
            }

            // Proses Keterlambatan (Guru Piket)
            foreach ($sLates as $l) {
                $isPagi = $l->type === 'pagi';
                $pts = $isPagi ? $settings['points_late_pagi'] : $settings['points_late_istirahat'];
                $lateDeduction += $pts;
                $aspectDeductions['disiplin'] += $pts;
                $lateValidity = $pts >= 30 ? '1_tahun' : 'semester';
                $lateCleanLabel = $lateValidity === '1_tahun'
                    ? ($l->date
                        ? 'Bersih otomatis: ' . $l->date->copy()->addMonths(12)->locale('id')->translatedFormat('d M Y')
                        : 'Bersih otomatis setelah 12 bulan')
                    : $semesterCleanLabel;

                if ($isPagi) {
                    $latePagiCount++;
                } else {
                    $lateIstirahatCount++;
                }

                $typeLabel = $isPagi ? 'Terlambat Pagi' : 'Terlambat Siang / Istirahat';
                if ($l->arrival_time) {
                    $typeLabel .= ' (Jam ' . str_replace(':', '.', $l->arrival_time) . ')';
                } elseif ($l->late_minutes) {
                    $typeLabel .= " ({$l->late_minutes} mnt)";
                }

                $reasons[] = [
                    'id'              => 'l_' . $l->id,
                    'date'            => $l->date ? $l->date->format('Y-m-d') : '',
                    'date_formatted'  => $l->date ? $l->date->format('d M Y') : '-',
                    'source'          => 'piket',
                    'source_label'    => 'Guru Piket',
                    'subject_id'      => null,
                    'subject_name'    => null,
                    'aspect'          => 'disiplin',
                    'aspect_label'    => AttitudeAssessment::ASPECTS['disiplin'] ?? 'Disiplin',
                    'validity_period' => $lateValidity,
                    'validity_label'  => $lateValidity === '1_tahun' ? 'Berlaku 1 Tahun (12 Bulan)' : 'Berlaku 1 Semester',
                    'clean_date_label'=> $lateCleanLabel,
                    'label'           => $typeLabel,
                    'category'        => 'ringan',
                    'notes'           => $l->notes,
                    'by'              => $l->dutyTeacher?->name ?? '-',
                    'points'          => $pts,
                ];
            }

            // Urutkan alasan berdasarkan tanggal terbaru
            usort($reasons, fn ($a, $b) => strcmp($b['date'] ?? '', $a['date'] ?? ''));

            $totalDeductions = $mapelDeduction + $alphaDeduction + $lateDeduction;
            $pointsLeft = max(0, self::BASE_POINTS - $totalDeductions);

            $aspectsSummary = [];
            $aspectScoresList = [];

            foreach (AttitudeAssessment::ASPECTS as $aspectKey => $aspectLabel) {
                $aspDed = $aspectDeductions[$aspectKey] ?? 0;
                $aspLeft = max(0, self::BASE_POINTS - $aspDed);
                [$aspPred, $aspScore] = self::resolvePredicate($aspLeft, $settings['predicate_bands']);
                [$aspSpLevel, $aspSpLabel] = self::resolveSpLevel($aspLeft, $settings['sp_thresholds']);

                $aspectScoresList[] = $aspScore;

                $aspectsSummary[$aspectKey] = [
                    'label'       => $aspectLabel,
                    'deductions'  => $aspDed,
                    'points_left' => $aspLeft,
                    'suggested'   => $aspPred,
                    'score'       => $aspScore,
                    'sp_level'    => $aspSpLevel,
                    'sp_label'    => $aspSpLabel,
                ];
            }

            // Threshold SP dihitung dari total sisa poin akumulasi seluruh aspek
            // (60–70 = SP 1, 40–59 = SP 2, <= 39 = SP 3) agar selaras dengan sisa poin yang tampil.
            [$spLevel, $spLabel] = self::resolveSpLevel($pointsLeft, $settings['sp_thresholds']);

            // Predikat sikap keseluruhan default adalah "Sangat Baik" (score 4)
            // dan akan turun jika ada aspek yang berkurang poinnya (opsi terendah: Cukup)
            $minAspectScore = !empty($aspectScoresList) ? min($aspectScoresList) : 4;
            $suggestedPred = match ($minAspectScore) {
                4 => 'Sangat Baik',
                3 => 'Baik',
                default => 'Cukup',
            };
            $suggestedScore = $minAspectScore;

            // Bawa status SP 2 ke semester baru jika siswa memiliki pelanggaran 1 tahun (>= 30 poin) yang masih aktif
            // dan pada semester sebelumnya di tahun ajaran yang sama sudah pernah mencapai ambang SP 2.
            $hasActiveYearViolation = $sViolations->contains(
                fn ($v) => (int) ($v->violationType?->score ?? 0) >= \App\Models\ViolationType::YEAR_SCORE_THRESHOLD
            );
            if ($hasActiveYearViolation && ($spLevel === null || $spLevel < 2) && $activeSemester && $activeSemester->academic_year_id) {
                $prevSemesterIds = Semester::where('academic_year_id', $activeSemester->academic_year_id)
                    ->where('id', '<', $activeSemester->id)
                    ->pluck('id');

                if ($prevSemesterIds->isNotEmpty()) {
                    $sp2Threshold = (int) ($settings['sp_thresholds'][1] ?? 59);
                    $maxDeductionForSp2 = self::BASE_POINTS - $sp2Threshold;

                    $prevTotalDed = 0;
                    $prevViolations = Violation::where('student_id', $studentId)
                        ->whereNull('attendance_session_id')
                        ->whereIn('semester_id', $prevSemesterIds)
                        ->with('violationType:id,aspect,score')
                        ->get();
                    foreach ($prevViolations as $pv) {
                        $prevTotalDed += max(0, (int) ($pv->violationType?->score ?? 0));
                    }

                    $prevAlphasCount = Attendance::where('student_id', $studentId)
                        ->whereIn('semester_id', $prevSemesterIds)
                        ->where('status', 'alpha')
                        ->get(['id', 'date'])
                        ->unique(fn ($a) => $a->date ? $a->date->format('Y-m-d') : $a->id)
                        ->count();
                    $prevTotalDed += ($prevAlphasCount * $settings['points_alpha']);

                    $prevLates = StudentLateness::where('student_id', $studentId)
                        ->whereIn('semester_id', $prevSemesterIds)
                        ->get(['type']);
                    foreach ($prevLates as $pl) {
                        $prevTotalDed += ($pl->type === 'pagi' ? $settings['points_late_pagi'] : $settings['points_late_istirahat']);
                    }

                    if ($prevTotalDed >= $maxDeductionForSp2) {
                        $spLevel = 2;
                        $spLabel = 'SP 2';
                    }
                }
            }

            $result[$studentId] = [
                'points_left'         => $pointsLeft,
                'total_deductions'    => $totalDeductions,
                'deductions'          => [
                    'mapel' => $mapelDeduction,
                    'alpha' => $alphaDeduction,
                    'late'  => $lateDeduction,
                ],
                'counts'              => [
                    'violations'     => $sViolations->count(),
                    'alpha'          => $uniqueAlphas->count(),
                    'late_pagi'      => $latePagiCount,
                    'late_istirahat' => $lateIstirahatCount,
                    'late_total'     => $latePagiCount + $lateIstirahatCount,
                ],
                'sp_level'            => $spLevel,
                'sp_label'            => $spLabel,
                'suggested_predicate' => $suggestedPred,
                'suggested_score'     => $suggestedScore,
                'aspects'             => $aspectsSummary,
                'reasons'             => $reasons,
            ];
        }

        return $result;
    }

    /**
     * Tentukan status Surat Peringatan (SP) berdasarkan sisa skor perilaku siswa.
     * Kriteria Baru:
     * - Sisa Poin 60 – 70: Pemanggilan Orang Tua & SP I
     * - Sisa Poin 40 – 59: Pemanggilan Orang Tua & SP II
     * - Sisa Poin < 40   : Pemanggilan Orang Tua & SP III
     * - Sisa Poin > 70   : Aman / Bebas SP
     *
     * @param  array<int, int>  $thresholds
     * @return array{0: int|null, 1: string|null}
     */
    public static function resolveSpLevel(int $pointsLeft, array $thresholds): array
    {
        $sp1Max = (int) ($thresholds[0] ?? 70);
        $sp2Max = (int) ($thresholds[1] ?? 59);
        $sp3Max = (int) ($thresholds[2] ?? 39);

        if ($pointsLeft <= $sp3Max) {
            return [3, 'SP 3'];
        }
        if ($pointsLeft <= $sp2Max) {
            return [2, 'SP 2'];
        }
        if ($pointsLeft <= $sp1Max) {
            return [1, 'SP 1'];
        }

        return [null, null];
    }

    /**
     * @param  array<string, int>  $bands
     * @return array{0: string, 1: int}
     */
    public static function resolvePredicate(int $pointsLeft, array $bands): array
    {
        $sb = (int) ($bands['Sangat Baik'] ?? 90);
        $b = (int) ($bands['Baik'] ?? 60);

        if ($pointsLeft >= $sb) {
            return ['Sangat Baik', 4];
        }
        if ($pointsLeft >= $b) {
            return ['Baik', 3];
        }

        return ['Cukup', 2];
    }
}

