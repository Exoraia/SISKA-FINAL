<?php

namespace App\Http\Controllers\Struktural;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AttitudeAssessment;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Semester;
use App\Models\Student;
use App\Services\DisciplineService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Panel pantau Sikap, Saldo 100 Poin, SP, dan Rincian Alasan untuk jajaran Struktural
 * (Kepala Sekolah, Wakil Kepala Sekolah, BK) - Akses Baca Seluruh Kelas.
 */
class RekapController extends Controller
{
    public function index(Request $request, DisciplineService $disciplineService): Response
    {
        $semester = Semester::active() ?? Semester::latest('id')->first();
        $activeYear = AcademicYear::active() ?? AcademicYear::latest('id')->first();

        $classrooms = Classroom::when($activeYear, fn ($q) => $q->where('academic_year_id', $activeYear->id))
            ->with('homeroomTeacher:id,name')
            ->orderBy('class_level_id')
            ->orderBy('name')
            ->get();

        $selectedClassroomId = $request->integer('classroom_id') ?: ($classrooms->first()?->id);
        $classroom = $selectedClassroomId ? $classrooms->firstWhere('id', $selectedClassroomId) : null;

        $students = [];
        $summaryStats = [
            'total_students' => 0,
            'sp1_count'      => 0,
            'sp2_count'      => 0,
            'sp3_count'      => 0,
            'avg_points'     => 100,
        ];

        if ($classroom) {
            $rawStudents = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
                ->where('is_active', true)
                ->orderBy('name')
                ->get();

            $studentIds = $rawStudents->pluck('id');
            $disciplineMap = $disciplineService->summarize($studentIds, $semester);

            $spPrintLogs = AuditLog::where('action', 'print_warning_letter')
                ->where('auditable_type', Classroom::class)
                ->where('auditable_id', $classroom->id)
                ->orderByDesc('id')
                ->get();

            $spPrintStatusByStudent = [];
            foreach ($spPrintLogs as $log) {
                $sid = (int) ($log->new_values['student_id'] ?? 0);
                if ($sid <= 0) {
                    continue;
                }
                if (!isset($spPrintStatusByStudent[$sid])) {
                    $spPrintStatusByStudent[$sid] = [
                        'count'       => 1,
                        'sp_level'    => $log->new_values['sp_level'] ?? null,
                        'nomor_surat' => $log->new_values['nomor_surat'] ?? null,
                        'printed_at'  => $log->created_at?->locale('id')->translatedFormat('d M Y H:i'),
                    ];
                } else {
                    $spPrintStatusByStudent[$sid]['count']++;
                }
            }

            $attitudeRows = AttitudeAssessment::whereIn('student_id', $studentIds)
                ->where('classroom_id', $classroom->id)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->get();

            $attitudeByStudent = [];
            foreach ($attitudeRows as $att) {
                $attitudeByStudent[$att->student_id]['aspects'][$att->aspect][] = $att->score;
                $attitudeByStudent[$att->student_id]['all_scores'][] = $att->score;
            }

            $pointsSum = 0;
            $sp1 = 0;
            $sp2 = 0;
            $sp3 = 0;

            foreach ($rawStudents as $s) {
                $d = $disciplineMap[$s->id] ?? [
                    'points_left'         => 100,
                    'total_deductions'    => 0,
                    'deductions'          => ['mapel' => 0, 'alpha' => 0, 'late' => 0],
                    'counts'              => ['violations' => 0, 'alpha' => 0, 'late_pagi' => 0, 'late_istirahat' => 0, 'late_total' => 0],
                    'sp_level'            => null,
                    'sp_label'            => null,
                    'suggested_predicate' => 'Sangat Baik',
                    'suggested_score'     => 4,
                    'aspects'             => [],
                    'reasons'             => [],
                ];

                $pointsSum += (int) $d['points_left'];
                if ($d['sp_level'] === 1) {
                    $sp1++;
                } elseif ($d['sp_level'] === 2) {
                    $sp2++;
                } elseif ($d['sp_level'] === 3) {
                    $sp3++;
                }

                $sAtt = $attitudeByStudent[$s->id] ?? [];
                $aspectScores = [];
                $finalScoresList = [];

                foreach (array_keys(AttitudeAssessment::ASPECTS) as $aspectKey) {
                    $list = $sAtt['aspects'][$aspectKey] ?? [];
                    if (!empty($list)) {
                        $aspScore = (int) round(array_sum($list) / count($list));
                    } else {
                        $aspScore = (int) ($d['aspects'][$aspectKey]['score'] ?? 4);
                    }
                    $aspectScores[$aspectKey] = $aspScore;
                    $finalScoresList[] = $aspScore;
                }

                $avgScore = !empty($finalScoresList) ? round(array_sum($finalScoresList) / count($finalScoresList), 1) : 4.0;
                $minFinalScore = !empty($finalScoresList) ? min($finalScoresList) : 4;
                $finalPred = match ($minFinalScore) {
                    4 => 'Sangat Baik',
                    3 => 'Baik',
                    default => 'Cukup',
                };

                $students[] = [
                    'id'                  => $s->id,
                    'nis'                 => $s->nis,
                    'nisn'                => $s->nisn,
                    'name'                => $s->name,
                    'gender'              => $s->gender,
                    'final_predicate'     => $finalPred,
                    'final_average'       => $avgScore,
                    'final_aspects'       => $aspectScores,
                    'discipline'          => $d,
                    'sp_print_status'     => $spPrintStatusByStudent[$s->id] ?? null,
                ];
            }

            $totalCount = count($students);
            $summaryStats = [
                'total_students' => $totalCount,
                'sp1_count'      => $sp1,
                'sp2_count'      => $sp2,
                'sp3_count'      => $sp3,
                'avg_points'     => $totalCount > 0 ? round($pointsSum / $totalCount, 1) : 100,
            ];
        }

        return Inertia::render('Struktural/Rekap', [
            'classroom' => $classroom ? [
                'id'                    => $classroom->id,
                'name'                  => $classroom->name,
                'homeroom_teacher_name' => $classroom->homeroomTeacher?->name ?? '-',
            ] : null,
            'classrooms' => $classrooms->map(fn (Classroom $c) => [
                'id'                    => $c->id,
                'name'                  => $c->name,
                'homeroom_teacher_name' => $c->homeroomTeacher?->name ?? '-',
            ])->values(),
            'students'           => $students,
            'summaryStats'       => $summaryStats,
            'aspects'            => AttitudeAssessment::ASPECTS,
            'disciplineSettings' => DisciplineService::getSettings(),
            'period'             => [
                'year'     => $activeYear?->name ?? '-',
                'semester' => $semester?->name ?? '-',
            ],
        ]);
    }
}

