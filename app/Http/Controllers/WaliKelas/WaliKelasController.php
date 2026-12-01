<?php

namespace App\Http\Controllers\WaliKelas;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttitudeAssessment;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Enrollment;
use App\Models\FinalGrade;
use App\Models\Grade;
use App\Models\Role;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentLateness;
use App\Models\TeacherSubject;
use App\Models\User;
use App\Models\Violation;
use App\Models\ViolationType;
use App\Services\DisciplineService;
use App\Services\GradingService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class WaliKelasController extends Controller
{
    private function resolveHomeroom(Request $request): ?Classroom
    {
        $user = $request->user();
        $classId = $request->query('classroom_id');

        if ($user->isAdmin()) {
            if ($classId) {
                return Classroom::find($classId);
            }
            return Classroom::whereNotNull('homeroom_teacher_id')->first() ?? Classroom::first();
        }

        if ($classId) {
            $target = Classroom::find((int) $classId);
            if (!$target || (int) $target->homeroom_teacher_id !== (int) $user->id) {
                abort(403, 'Anda hanya dapat mengakses data kelas binaan Anda sendiri.');
            }
            return $target;
        }

        return Classroom::where('homeroom_teacher_id', $user->id)->first();
    }

    public function siswa(Request $request): Response
    {
        return $this->renderView($request, 'siswa');
    }

    public function kehadiran(Request $request): Response
    {
        return $this->renderView($request, 'kehadiran');
    }

    public function sikap(Request $request): Response
    {
        return $this->renderView($request, 'sikap');
    }

    public function pelanggaran(Request $request): Response
    {
        return $this->renderView($request, 'pelanggaran');
    }

    public function keterlambatan(Request $request): Response
    {
        return $this->renderView($request, 'keterlambatan');
    }

    public function suratPeringatan(Request $request): Response
    {
        return $this->renderView($request, 'sp');
    }

    public function laporan(Request $request): Response
    {
        return $this->renderView($request, 'laporan');
    }

    private function renderView(Request $request, string $activeTab): Response
    {
        $classroom = $this->resolveHomeroom($request);
        $semester = Semester::active();
        $user = $request->user();

        $students = [];
        $attendanceStats = [
            'total_students' => 0,
            'male_count' => 0,
            'female_count' => 0,
            'sakit' => 0,
            'izin' => 0,
            'alpa' => 0,
        ];
        $sikapStats = [
            'total_assessed' => 0,
            'avg_score' => 0,
            'predicate' => 'Belum Ada Penilaian',
        ];
        $laporanStats = [
            'avg_class' => 0,
            'highest' => 0,
            'lowest' => 0,
            'tuntas_count' => 0,
            'total_students' => 0,
        ];
        $allClassrooms = [];

        if ($user->isAdmin()) {
            $allClassrooms = Classroom::orderBy('name')->get(['id', 'name'])->toArray();
        } else {
            $ownClassrooms = Classroom::where('homeroom_teacher_id', $user->id)->orderBy('name')->get(['id', 'name'])->toArray();
            if (count($ownClassrooms) > 1) {
                $allClassrooms = $ownClassrooms;
            }
        }

        if ($classroom) {
            $rawStudents = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
                ->where('is_active', true)
                ->orderBy('name')
                ->get();

            $studentIds = $rawStudents->pluck('id')->toArray();
            $studentLookup = $rawStudents->keyBy('id');

            // 1. Data Kehadiran (dihitung per tanggal unik per siswa agar konsisten dengan DisciplineService)
            $attendances = Attendance::whereIn('student_id', $studentIds)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get();

            $attByStudentDate = [];
            $attDetailsByStudent = [];
            $dailyAbsences = [];
            foreach ($attendances as $att) {
                $dateKey = $att->date ? $att->date->format('Y-m-d') : (string) $att->id;
                $status = strtolower($att->status);
                if ($status === 'alpa') {
                    $status = 'alpha';
                }

                if (!isset($attByStudentDate[$att->student_id][$dateKey])) {
                    $attByStudentDate[$att->student_id][$dateKey] = $status;
                    if (in_array($status, ['sakit', 'izin', 'alpha'], true)) {
                        $attDetailsByStudent[$att->student_id][$dateKey] = [
                            'date'           => $dateKey,
                            'date_formatted' => $att->date ? $att->date->locale('id')->translatedFormat('d M Y') : '-',
                            'status'         => $status,
                            'notes'          => $att->notes,
                        ];
                    }
                    $stObj = $studentLookup->get($att->student_id);
                    $dailyAbsences[] = [
                        'id'             => $att->id,
                        'student_id'     => $att->student_id,
                        'student_name'   => $stObj?->name ?? '-',
                        'student_nis'    => $stObj?->nis ?? '-',
                        'date'           => $dateKey,
                        'date_formatted' => $att->date ? $att->date->locale('id')->translatedFormat('d M Y') : '-',
                        'status'         => $status,
                        'notes'          => $att->notes,
                    ];
                } elseif ($status === 'alpha') {
                    $attByStudentDate[$att->student_id][$dateKey] = 'alpha';
                    $attDetailsByStudent[$att->student_id][$dateKey] = [
                        'date'           => $dateKey,
                        'date_formatted' => $att->date ? $att->date->locale('id')->translatedFormat('d M Y') : '-',
                        'status'         => 'alpha',
                        'notes'          => $att->notes ?? ($attDetailsByStudent[$att->student_id][$dateKey]['notes'] ?? null),
                    ];
                }
            }

            $attByStudent = [];
            foreach ($attByStudentDate as $sid => $datesMap) {
                foreach ($datesMap as $stStatus) {
                    $attByStudent[$sid][$stStatus] = ($attByStudent[$sid][$stStatus] ?? 0) + 1;
                }
            }

            // 2. Data Penilaian Sikap
            $attitudeRows = AttitudeAssessment::whereIn('student_id', $studentIds)
                ->where('classroom_id', $classroom->id)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->get();

            $attitudeByStudent = [];
            foreach ($attitudeRows as $att) {
                $attitudeByStudent[$att->student_id]['aspects'][$att->aspect][] = $att->score;
                $attitudeByStudent[$att->student_id]['all_scores'][] = $att->score;
            }

            // 3. Data Nilai Akademik
            $gradeRows = Grade::whereIn('student_id', $studentIds)
                ->where('classroom_id', $classroom->id)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->with('subject:id,name,code,kkm')
                ->get();

            $gradesByStudent = [];
            foreach ($gradeRows as $g) {
                $gradesByStudent[$g->student_id][] = $g;
            }

            // 4 & 5b. Data Pelanggaran Siswa Binaan (ambil sekali untuk aktif + histori lengkap)
            $allViolations = Violation::whereIn('student_id', $studentIds)
                ->whereNull('attendance_session_id')
                ->with([
                    'violationType:id,name,category,aspect,validity_period,score',
                    'subject:id,name,code',
                    'reporter:id,name',
                    'semester.academicYear:id,name',
                ])
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get();

            $oneYearCutoff = Carbon::today()->subMonths(12)->startOfDay();
            $discSettings = DisciplineService::getSettings();
            $violationsByStudent = [];
            $violationRows = collect();
            $allHistoryByStudent = [];

            foreach ($allViolations as $v) {
                $pts = max(0, (int) ($v->violationType?->score ?? 0));
                $rawAspect = $v->violationType?->aspect ?? 'disiplin';
                $aspectKey = array_key_exists($rawAspect, AttitudeAssessment::ASPECTS) ? $rawAspect : 'disiplin';
                $isYearRule = $pts >= \App\Models\ViolationType::YEAR_SCORE_THRESHOLD;
                // Sama dengan Violation::scopeActiveRecord (termasuk batas tanggal <= hari ini)
                $isActive = $isYearRule
                    ? ($v->date && $v->date->gte($oneYearCutoff) && $v->date->lte(Carbon::today()->endOfDay()))
                    : ($semester && (int) $v->semester_id === (int) $semester->id);

                if ($isActive) {
                    $violationRows->push($v);
                    $violationsByStudent[$v->student_id][] = $v;
                }

                $semName = $v->semester ? ($v->semester->name . ' ' . ($v->semester->academicYear?->name ?? '')) : '-';
                $vSemEnd = $v->semester?->end_date ?? $semester?->end_date;
                $vCleanDate = $isYearRule
                    ? ($v->date ? 'Bersih otomatis: ' . $v->date->copy()->addMonths(12)->locale('id')->translatedFormat('d M Y') : 'Bersih otomatis setelah 12 bulan')
                    : ($vSemEnd ? 'Bersih otomatis: ' . $vSemEnd->copy()->locale('id')->translatedFormat('d M Y') . ' (Akhir Semester)' : 'Bersih otomatis di akhir semester');

                $allHistoryByStudent[$v->student_id][] = [
                    'id'               => 'hv_' . $v->id,
                    'date'             => $v->date?->format('Y-m-d') ?? '',
                    'date_formatted'   => $v->date?->locale('id')->translatedFormat('d M Y') ?? '-',
                    'source'           => $v->source ?? 'mapel',
                    'source_label'     => $v->subject ? "Mapel {$v->subject->name}" : ($v->source === 'wali_kelas' ? 'Wali Kelas' : 'Tata Tertib'),
                    'aspect_label'     => AttitudeAssessment::ASPECTS[$aspectKey] ?? 'Disiplin',
                    'label'            => $v->violationType?->name ?? 'Pelanggaran',
                    'notes'            => $v->description,
                    'by'               => $v->reporter?->name ?? '-',
                    'points'           => $pts,
                    'is_active'        => $isActive,
                    'validity_label'   => $isYearRule ? 'Berlaku 1 Tahun (12 Bulan)' : 'Berlaku 1 Semester',
                    'clean_date_label' => $vCleanDate,
                    'period_label'     => trim($semName),
                ];
            }

            // 5. Mesin Poin 100 Terpusat (Pelanggaran Mapel + Alpa + Keterlambatan)
            $disciplineService = app(DisciplineService::class);
            $disciplineMap = $disciplineService->summarize($studentIds, $semester);

            // 5c. Status penerbitan/cetak Surat Peringatan (SP) dari AuditLog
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

            $allAlphas = Attendance::whereIn('student_id', $studentIds)
                ->where('status', 'alpha')
                ->with(['recorder:id,name', 'semester.academicYear:id,name'])
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get()
                ->unique(fn ($a) => $a->student_id . '_' . ($a->date?->format('Y-m-d') ?? $a->id));

            foreach ($allAlphas as $a) {
                $isActive = $semester && (int) $a->semester_id === (int) $semester->id;
                $semName = $a->semester ? ($a->semester->name . ' ' . ($a->semester->academicYear?->name ?? '')) : '-';
                $aSemEnd = $a->semester?->end_date ?? $semester?->end_date;
                $aCleanDate = $aSemEnd
                    ? 'Bersih otomatis: ' . $aSemEnd->copy()->locale('id')->translatedFormat('d M Y') . ' (Akhir Semester)'
                    : 'Bersih otomatis di akhir semester';

                $allHistoryByStudent[$a->student_id][] = [
                    'id'               => 'ha_' . $a->id,
                    'date'             => $a->date?->format('Y-m-d') ?? '',
                    'date_formatted'   => $a->date?->locale('id')->translatedFormat('d M Y') ?? '-',
                    'source'           => 'alpha',
                    'source_label'     => 'Absensi Harian',
                    'aspect_label'     => AttitudeAssessment::ASPECTS['disiplin'] ?? 'Disiplin',
                    'label'            => 'Alpa (Tanpa Keterangan)',
                    'notes'            => $a->notes,
                    'by'               => $a->recorder?->name ?? '-',
                    'points'           => (int) $discSettings['points_alpha'],
                    'is_active'        => $isActive,
                    'validity_label'   => 'Berlaku 1 Semester',
                    'clean_date_label' => $aCleanDate,
                    'period_label'     => trim($semName),
                ];
            }

            $allLates = StudentLateness::whereIn('student_id', $studentIds)
                ->with(['dutyTeacher:id,name', 'recordedBy:id,name', 'semester.academicYear:id,name'])
                ->orderByDesc('date')
                ->orderByDesc('id')
                ->get();

            foreach ($allLates as $l) {
                $isPagi = $l->type === 'pagi';
                $pts = $isPagi ? (int) $discSettings['points_late_pagi'] : (int) $discSettings['points_late_istirahat'];
                $isActive = $semester && (int) $l->semester_id === (int) $semester->id;
                $semName = $l->semester ? ($l->semester->name . ' ' . ($l->semester->academicYear?->name ?? '')) : '-';
                $lSemEnd = $l->semester?->end_date ?? $semester?->end_date;
                $lCleanDate = $lSemEnd
                    ? 'Bersih otomatis: ' . $lSemEnd->copy()->locale('id')->translatedFormat('d M Y') . ' (Akhir Semester)'
                    : 'Bersih otomatis di akhir semester';
                $typeLabel = $isPagi ? 'Terlambat Pagi' : 'Terlambat Siang / Istirahat';
                if ($l->arrival_time) {
                    $typeLabel .= ' (Jam ' . str_replace(':', '.', $l->arrival_time) . ')';
                } elseif ($l->late_minutes) {
                    $typeLabel .= " ({$l->late_minutes} mnt)";
                }

                $allHistoryByStudent[$l->student_id][] = [
                    'id'               => 'hl_' . $l->id,
                    'date'             => $l->date?->format('Y-m-d') ?? '',
                    'date_formatted'   => $l->date?->locale('id')->translatedFormat('d M Y') ?? '-',
                    'source'           => 'piket',
                    'source_label'     => 'Guru Piket',
                    'aspect_label'     => AttitudeAssessment::ASPECTS['disiplin'] ?? 'Disiplin',
                    'label'            => $typeLabel,
                    'notes'            => $l->notes,
                    'by'               => $l->dutyTeacher?->name ?? $l->recordedBy?->name ?? '-',
                    'points'           => $pts,
                    'is_active'        => $isActive,
                    'validity_label'   => 'Berlaku 1 Semester',
                    'clean_date_label' => $lCleanDate,
                    'period_label'     => trim($semName),
                ];
            }

            foreach ($allHistoryByStudent as $sid => &$histItems) {
                usort($histItems, fn ($x, $y) => strcmp($y['date'] ?? '', $x['date'] ?? ''));
            }
            unset($histItems);

            // 6. Data Keterlambatan Siswa Binaan (POV Wali Kelas - filter dari $allLates agar tidak query ulang)
            $latenessTypeFilter = $request->query('lateness_type');
            $latenessDateFrom = $request->query('date_from');
            $latenessDateTo = $request->query('date_to');

            $latenessRows = $allLates->filter(function (StudentLateness $l) use ($semester, $latenessTypeFilter, $latenessDateFrom, $latenessDateTo) {
                if ($semester && (int) $l->semester_id !== (int) $semester->id) {
                    return false;
                }
                if (in_array($latenessTypeFilter, ['pagi', 'istirahat'], true) && $l->type !== $latenessTypeFilter) {
                    return false;
                }
                $dateStr = $l->date?->toDateString();
                if ($latenessDateFrom && (!$dateStr || $dateStr < $latenessDateFrom)) {
                    return false;
                }
                if ($latenessDateTo && (!$dateStr || $dateStr > $latenessDateTo)) {
                    return false;
                }
                return true;
            })->values();

            $weights = GradingService::weightsForSemester($semester?->id);
            $totalSakit = 0;
            $totalIzin = 0;
            $totalAlpa = 0;
            $maleCount = 0;
            $femaleCount = 0;
            $classScores = [];
            $classAttitudeScores = [];
            $tuntasCount = 0;

            foreach ($rawStudents as $s) {
                $isMale = strtoupper($s->gender) === 'L';
                if ($isMale) {
                    $maleCount++;
                } else {
                    $femaleCount++;
                }

                // Absensi
                $sAtt = $attByStudent[$s->id] ?? [];
                $sakit = $sAtt['sakit'] ?? 0;
                $izin = $sAtt['izin'] ?? 0;
                $alpa = $sAtt['alpha'] ?? ($sAtt['alpa'] ?? 0);
                $totalAbsen = $sakit + $izin + $alpa;
                $totalSakit += $sakit;
                $totalIzin += $izin;
                $totalAlpa += $alpa;

                // Pelanggaran & Saldo 100 Poin Terpusat (ambil terlebih dahulu agar dipakai juga oleh perhitungan sikap otomatis)
                $sViolations = $violationsByStudent[$s->id] ?? [];
                $sViolationCount = count($sViolations);
                $dSummary = $disciplineMap[$s->id] ?? [
                    'points_left' => 100,
                    'total_deductions' => 0,
                    'deductions' => ['mapel' => 0, 'alpha' => 0, 'late' => 0],
                    'counts' => ['violations' => 0, 'alpha' => 0, 'late_pagi' => 0, 'late_istirahat' => 0, 'late_total' => 0],
                    'sp_level' => null,
                    'sp_label' => null,
                    'suggested_predicate' => 'Sangat Baik',
                    'suggested_score' => 4,
                    'aspects' => [],
                    'reasons' => [],
                ];
                $sViolationPoints = (int) $dSummary['total_deductions'];

                // Sikap (Otomatis: default Sangat Baik dan turun sesuai pelanggaran per aspek)
                // Jika wali kelas telah mengedit manual di AttitudeAssessment, nilai manual diutamakan
                $sAttitude = $attitudeByStudent[$s->id] ?? [];
                $aspectScores = [];
                $manualAspects = [];
                $finalScoresList = [];

                foreach (array_keys(AttitudeAssessment::ASPECTS) as $aspectKey) {
                    $manualList = $sAttitude['aspects'][$aspectKey] ?? [];
                    $isManual = !empty($manualList);
                    $manualAspects[$aspectKey] = $isManual;
                    if ($isManual) {
                        $aspScore = (int) round(array_sum($manualList) / count($manualList));
                    } else {
                        // Nilai otomatis dari DisciplineService (default Sangat Baik = 4, turun jika ada poin pelanggaran di aspek ini)
                        $aspScore = (int) ($dSummary['aspects'][$aspectKey]['score'] ?? 4);
                    }
                    $aspectScores[$aspectKey] = $aspScore;
                    $finalScoresList[] = $aspScore;
                }

                $avgAttScore = !empty($finalScoresList) ? round(array_sum($finalScoresList) / count($finalScoresList), 1) : 4.0;
                $classAttitudeScores[] = $avgAttScore;

                $minFinalScore = !empty($finalScoresList) ? min($finalScoresList) : 4;
                $predicate = match ($minFinalScore) {
                    4 => 'Sangat Baik',
                    3 => 'Baik',
                    default => 'Cukup',
                };

                // Akademik / Nilai (Rata-rata Tertimbang + Normalisasi max_score via GradingService)
                $sGrades = $gradesByStudent[$s->id] ?? [];
                $bySubject = collect($sGrades)->groupBy('subject_id')->map(function ($items) use ($classroom, $semester, $weights) {
                    $subj = $items->first()->subject;
                    $avg = GradingService::computeWeightedAverage($items, $semester?->id, $weights) ?? 0.0;
                    $kkm = $subj
                        ? GradingService::effectiveKkm($subj, $classroom->class_level_id, $classroom->academic_year_id, (float) $subj->kkm)
                        : 75.0;
                    return [
                        'subject_id' => $subj?->id,
                        'subject_name' => $subj?->name ?? 'Mapel',
                        'subject_code' => $subj?->code ?? '-',
                        'kkm' => $kkm,
                        'average' => $avg,
                        'is_under_kkm' => $avg < $kkm,
                        'count' => $items->count(),
                    ];
                })->values()->toArray();

                $totalGradedSubjects = count($bySubject);
                $avgStudentGrade = $totalGradedSubjects > 0 ? round(collect($bySubject)->avg('average'), 1) : null;
                $underKkmCount = collect($bySubject)->filter(fn ($sub) => $sub['is_under_kkm'])->count();
                $isTuntas = $totalGradedSubjects > 0 && $underKkmCount === 0;
                if ($isTuntas) {
                    $tuntasCount++;
                }
                if ($avgStudentGrade !== null) {
                    $classScores[] = $avgStudentGrade;
                }

                $students[] = [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'nisn' => $s->nisn,
                    'name' => $s->name,
                    'gender' => $s->gender,
                    'phone' => $s->phone,
                    'attendances' => [
                        'sakit' => $sakit,
                        'izin' => $izin,
                        'alpa' => $alpa,
                        'total_absen' => $totalAbsen,
                        'details' => array_values($attDetailsByStudent[$s->id] ?? []),
                    ],
                    'attitude' => [
                        'average' => $avgAttScore,
                        'predicate' => $predicate,
                        'suggested_predicate' => $dSummary['suggested_predicate'],
                        'suggested_score' => $dSummary['suggested_score'],
                        'aspects' => $aspectScores,
                        'manual_aspects' => $manualAspects,
                        'suggested_aspects' => $dSummary['aspects'],
                        'evaluated_count' => count($finalScoresList),
                    ],
                    'academics' => [
                        'average' => $avgStudentGrade,
                        'graded_subjects_count' => $totalGradedSubjects,
                        'under_kkm_count' => $underKkmCount,
                        'is_tuntas' => $isTuntas,
                        'subjects' => $bySubject,
                    ],
                    'violations' => [
                        'count' => count($dSummary['reasons'] ?? []),
                        'violation_only_count' => $sViolationCount,
                        'total_points' => $sViolationPoints,
                        'points_left' => $dSummary['points_left'],
                        'sp_level' => $dSummary['sp_level'],
                        'sp_label' => $dSummary['sp_label'],
                    ],
                    'discipline' => $dSummary,
                    'all_history' => $allHistoryByStudent[$s->id] ?? [],
                    'sp_print_status' => $spPrintStatusByStudent[$s->id] ?? null,
                ];
            }

            $attendanceStats = [
                'total_students' => count($students),
                'male_count' => $maleCount,
                'female_count' => $femaleCount,
                'sakit' => $totalSakit,
                'izin' => $totalIzin,
                'alpa' => $totalAlpa,
            ];

            $avgAttitudeClass = !empty($classAttitudeScores) ? round(array_sum($classAttitudeScores) / count($classAttitudeScores), 1) : 0;
            $classPredicate = 'Belum Ada Penilaian';
            if ($avgAttitudeClass >= 3.5) $classPredicate = 'Sangat Baik';
            elseif ($avgAttitudeClass >= 2.5) $classPredicate = 'Baik';
            elseif ($avgAttitudeClass >= 1.5) $classPredicate = 'Cukup';
            elseif ($avgAttitudeClass > 0) $classPredicate = 'Cukup';

            $sikapStats = [
                'total_assessed' => count($classAttitudeScores),
                'avg_score' => $avgAttitudeClass,
                'predicate' => $classPredicate,
            ];

            $laporanStats = [
                'avg_class' => !empty($classScores) ? round(array_sum($classScores) / count($classScores), 1) : 0,
                'highest' => !empty($classScores) ? max($classScores) : 0,
                'lowest' => !empty($classScores) ? min($classScores) : 0,
                'tuntas_count' => $tuntasCount,
                'total_students' => count($students),
            ];

            $pRingan = $violationRows->filter(fn ($v) => $v->violationType?->category === 'ringan')->count();
            $pSedang = $violationRows->filter(fn ($v) => $v->violationType?->category === 'sedang')->count();
            $pBerat = $violationRows->filter(fn ($v) => $v->violationType?->category === 'berat')->count();
            $pTotalPoints = $violationRows->sum(fn ($v) => (int) ($v->violationType?->score ?? 0));

            $pelanggaranStats = [
                'total_laporan' => $violationRows->count(),
                'ringan' => $pRingan,
                'sedang' => $pSedang,
                'berat' => $pBerat,
                'total_points' => $pTotalPoints,
                'total_students_with_violations' => count($violationsByStudent),
            ];

            // Siswa dengan poin pelanggaran tertinggi di kelas ini
            $topPelanggaranStudents = collect($rawStudents)->map(function ($s) use ($violationsByStudent, $classroom) {
                $sList = $violationsByStudent[$s->id] ?? [];
                $score = collect($sList)->sum(fn ($v) => (int) ($v->violationType?->score ?? 0));
                return [
                    'student_id' => $s->id,
                    'name' => $s->name,
                    'nis' => $s->nis,
                    'classroom' => $classroom->name,
                    'score' => $score,
                    'count' => count($sList),
                ];
            })
            ->filter(fn ($item) => $item['score'] > 0 || $item['count'] > 0)
            ->sortByDesc('score')
            ->take(3)
            ->values()
            ->toArray();

            $pelanggaranRecords = $violationRows->map(function (Violation $v) use ($studentLookup, $classroom) {
                $st = $studentLookup->get($v->student_id);
                return [
                    'id' => $v->id,
                    'student_id' => $v->student_id,
                    'nis' => $st?->nis ?? '-',
                    'name' => $st?->name ?? '-',
                'classroom' => $classroom->name,
                'violation_type_id' => $v->violation_type_id,
                'type' => $v->violationType?->name ?? '-',
                'category' => $v->violationType?->category,
                'aspect' => $v->violationType?->aspect ?? 'disiplin',
                'validity_period' => $v->effectiveValidityPeriod(),
                'validity_label' => $v->validityLabel(),
                'score' => $v->violationType?->score ?? 0,
                'subject_name' => $v->subject?->name,
                'date' => $v->date?->toDateString(),
                'date_label' => $v->date?->locale('id')->translatedFormat('j F Y'),
                'description' => $v->description,
                'evidence_url' => $v->evidence_path ? asset('storage/' . ltrim($v->evidence_path, '/')) : null,
                'by' => $v->reporter?->name ?? '-',
                ];
            })->values()->toArray();

            $keterlambatanRecords = $latenessRows->map(function (StudentLateness $l) use ($studentLookup, $classroom) {
                $st = $studentLookup->get($l->student_id);
                return [
                    'id' => $l->id,
                    'student_id' => $l->student_id,
                    'nis' => $st?->nis ?? '-',
                    'name' => $st?->name ?? '-',
                'classroom' => $classroom->name,
                'type' => $l->type,
                'type_label' => $l->type === 'pagi' ? 'Terlambat Pagi' : 'Terlambat Siang',
                'late_minutes' => $l->late_minutes,
                'arrival_time' => $l->arrival_time,
                'date' => $l->date?->toDateString(),
                'date_label' => $l->date?->locale('id')->translatedFormat('j F Y'),
                'notes' => $l->notes,
                'duty_teacher_name' => $l->dutyTeacher?->name ?? $l->recordedBy?->name ?? '-',
                ];
            })->values()->toArray();

            $keterlambatanStats = [
                'total_records' => $latenessRows->count(),
                'pagi_count' => $latenessRows->where('type', 'pagi')->count(),
                'istirahat_count' => $latenessRows->where('type', 'istirahat')->count(),
                'students_count' => $latenessRows->pluck('student_id')->unique()->count(),
            ];
        }

        $isGradesLocked = false;
        if ($classroom && $semester) {
            $tsIds = TeacherSubject::where('classroom_id', $classroom->id)
                ->where('semester_id', $semester->id)
                ->pluck('id');
            if ($tsIds->isNotEmpty()) {
                $isGradesLocked = FinalGrade::whereIn('teacher_subject_id', $tsIds)
                    ->whereNotNull('finalized_at')
                    ->exists();
            }
        }

        return Inertia::render('WaliKelas/Index', [
            'activeTab' => $activeTab,
            'classroom' => $classroom ? [
                'id' => $classroom->id,
                'name' => $classroom->name,
                'homeroom_teacher_name' => $classroom->homeroomTeacher?->name,
                'is_grades_locked' => $isGradesLocked,
            ] : null,
            'students' => $students,
            'attendanceStats' => $attendanceStats,
            'sikapStats' => $sikapStats,
            'laporanStats' => $laporanStats,
            'pelanggaranStats' => $pelanggaranStats ?? [
                'total_laporan' => 0,
                'ringan' => 0,
                'sedang' => 0,
                'berat' => 0,
                'total_points' => 0,
                'total_students_with_violations' => 0,
            ],
            'topPelanggaranStudents' => $topPelanggaranStudents ?? [],
            'pelanggaranRecords' => $pelanggaranRecords ?? [],
            'keterlambatanRecords' => $keterlambatanRecords ?? [],
            'keterlambatanStats' => $keterlambatanStats ?? [
                'total_records' => 0,
                'pagi_count' => 0,
                'istirahat_count' => 0,
                'students_count' => 0,
            ],
            'dailyAbsences' => $dailyAbsences ?? [],
            'disciplineSettings' => DisciplineService::getSettings(),
            'aspects' => AttitudeAssessment::ASPECTS,
            'allClassrooms' => $allClassrooms,
        ]);
    }

    /**
     * Kunci atau buka kunci nilai akhir rapor kelas pada semester aktif.
     */
    public function toggleLockGrades(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'lock'         => ['required', 'boolean'],
        ]);

        $classroom = Classroom::findOrFail($data['classroom_id']);
        $user = $request->user();
        if (!$user->isAdmin() && (int) $classroom->homeroom_teacher_id !== (int) $user->id) {
            abort(403, 'Anda bukan Wali Kelas untuk kelas ini.');
        }

        $semester = Semester::active();
        if (!$semester) {
            return back()->withErrors(['semester' => 'Semester aktif belum diatur.']);
        }

        $teacherSubjects = TeacherSubject::with('subject')
            ->where('classroom_id', $classroom->id)
            ->where('semester_id', $semester->id)
            ->get();

        foreach ($teacherSubjects as $ts) {
            GradingService::recalculateFinalGrades($ts);
        }

        FinalGrade::whereIn('teacher_subject_id', $teacherSubjects->pluck('id'))
            ->update([
                'finalized_at' => $data['lock'] ? now() : null,
            ]);

        AuditLog::record($data['lock'] ? 'lock_final_grades' : 'unlock_final_grades', $classroom, null, [
            'classroom_id' => $classroom->id,
            'semester_id'  => $semester->id,
            'is_locked'    => (bool) $data['lock'],
        ]);

        $statusText = $data['lock'] ? 'dikunci' : 'dibuka kembali';
        return back()->with('success', "Rekap nilai rapor Kelas {$classroom->name} berhasil {$statusText}.");
    }

    /**
     * Set cepat nilai sikap siswa kelas binaan (manual per siswa/kelas atau mengikuti saran sistem).
     */
    public function storeAttitudeBulk(Request $request, DisciplineService $disciplineService): RedirectResponse
    {
        $data = $request->validate([
            'classroom_id'    => ['required', 'integer', 'exists:classrooms,id'],
            'aspect'          => ['nullable', 'string', 'max:50'],
            'score'           => ['nullable', 'integer', 'min:1', 'max:4'],
            'scores'          => ['nullable', 'array'],
            'scores.*'        => ['integer', 'min:1', 'max:4'],
            'student_id'      => ['nullable', 'integer', 'exists:students,id'],
            'only_empty'      => ['nullable', 'boolean'],
            'use_suggested'   => ['nullable', 'boolean'],
            'override_reason' => ['nullable', 'string', 'max:500'],
            'point_deduction' => ['nullable', 'integer', 'min:0', 'max:100'],
        ]);

        $classroom = Classroom::findOrFail($data['classroom_id']);
        $user = $request->user();
        if (!$user->isAdmin() && (int) $classroom->homeroom_teacher_id !== (int) $user->id) {
            abort(403, 'Anda bukan Wali Kelas untuk kelas ini.');
        }

        $semester = Semester::active();
        if (!$semester) {
            return back()->withErrors(['semester' => 'Semester aktif belum diatur.']);
        }

        $studentsQuery = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
            ->where('is_active', true);

        if (!empty($data['student_id'])) {
            $studentsQuery->where('students.id', (int) $data['student_id']);
        }

        $students = $studentsQuery->get();
        if ($students->isEmpty()) {
            return back()->withErrors(['student_id' => 'Siswa tidak ditemukan atau bukan anggota aktif kelas ini.']);
        }

        $studentIds = $students->pluck('id');
        $useSuggested = (bool) ($data['use_suggested'] ?? false);
        $validAspects = array_keys(AttitudeAssessment::ASPECTS);
        $targetAspect = $data['aspect'] ?? null;

        if ($useSuggested) {
            $deleteQuery = AttitudeAssessment::whereIn('student_id', $studentIds)
                ->where('classroom_id', $classroom->id)
                ->where('semester_id', $semester->id);

            if ($targetAspect && $targetAspect !== 'all') {
                $deleteQuery->where('aspect', $targetAspect);
            }

            $deletedCount = $deleteQuery->delete();

            AuditLog::record('reset_homeroom_attitude_auto', $classroom, null, [
                'classroom_id'  => $classroom->id,
                'student_id'    => $data['student_id'] ?? null,
                'aspect'        => $targetAspect ?? 'all',
                'deleted_count' => $deletedCount,
            ]);

            $targetLabel = !empty($data['student_id']) ? ($students->first()?->name ?? 'siswa') : "{$students->count()} siswa";
            return back()->with('success', "Predikat sikap untuk {$targetLabel} berhasil dikembalikan ke perhitungan otomatis.");
        }

        $scoresMap = [];
        if (!empty($data['scores']) && is_array($data['scores'])) {
            foreach ($data['scores'] as $aspKey => $aspVal) {
                if (in_array($aspKey, $validAspects, true)) {
                    $scoresMap[$aspKey] = (int) $aspVal;
                }
            }
        } elseif ($targetAspect && in_array($targetAspect, $validAspects, true)) {
            $scoresMap[$targetAspect] = (int) ($data['score'] ?? 3);
        }

        if (empty($scoresMap)) {
            return back()->withErrors(['aspect' => 'Aspek penilaian sikap tidak valid.']);
        }

        $disciplineMap = $disciplineService->summarize($studentIds, $semester);

        $subjectId = TeacherSubject::where('classroom_id', $classroom->id)
            ->where('user_id', $user->id)
            ->value('subject_id')
            ?? TeacherSubject::where('classroom_id', $classroom->id)->value('subject_id')
            ?? \App\Models\Subject::value('id');

        $today = Carbon::today()->toDateString();
        $onlyEmpty = (bool) ($data['only_empty'] ?? false);
        $updatedCount = 0;

        foreach ($students as $st) {
            $studentUpdated = false;
            foreach ($scoresMap as $aspKey => $finalScore) {
                if ($onlyEmpty) {
                    $exists = AttitudeAssessment::where('student_id', $st->id)
                        ->where('classroom_id', $classroom->id)
                        ->where('semester_id', $semester->id)
                        ->where('aspect', $aspKey)
                        ->exists();
                    if ($exists) {
                        continue;
                    }
                }

                // Hapus catatan lama pada aspek & semester ini agar penyesuaian Wali Kelas bersifat pasti
                AttitudeAssessment::where('student_id', $st->id)
                    ->where('classroom_id', $classroom->id)
                    ->where('semester_id', $semester->id)
                    ->where('aspect', $aspKey)
                    ->delete();

                $overrideReason = isset($data['override_reason']) && trim((string) $data['override_reason']) !== ''
                    ? trim((string) $data['override_reason'])
                    : null;
                $pointDeduction = max(0, (int) ($data['point_deduction'] ?? 0));
                $autoScore = (int) ($disciplineMap[$st->id]['aspects'][$aspKey]['score'] ?? 4);

                if ($finalScore !== $autoScore || $overrideReason !== null || $pointDeduction > 0) {
                    AttitudeAssessment::create([
                        'student_id'      => $st->id,
                        'classroom_id'    => $classroom->id,
                        'semester_id'     => $semester->id,
                        'subject_id'      => $subjectId,
                        'aspect'          => $aspKey,
                        'date'            => $today,
                        'teacher_id'      => $user->id,
                        'score'           => $finalScore,
                        'notes'           => 'Penilaian sikap manual oleh Wali Kelas',
                        'override_reason' => $overrideReason,
                    ]);
                }

                if ($pointDeduction > 0) {
                    $aspectLabel = AttitudeAssessment::ASPECTS[$aspKey] ?? ucfirst($aspKey);
                    $category = $pointDeduction >= 30 ? 'berat' : ($pointDeduction >= 15 ? 'sedang' : 'ringan');
                    $validityPeriod = ViolationType::resolveValidityPeriod($pointDeduction);

                    $vType = ViolationType::firstOrCreate(
                        [
                            'name'   => "Penyesuaian Sikap Wali Kelas ({$aspectLabel} -{$pointDeduction} Poin)",
                            'aspect' => $aspKey,
                            'score'  => $pointDeduction,
                        ],
                        [
                            'category'        => $category,
                            'validity_period' => $validityPeriod,
                            'description'     => 'Otomatis tercatat dari penyesuaian evaluasi sikap oleh Wali Kelas.',
                            'is_active'       => false,
                        ]
                    );

                    Violation::create([
                        'student_id'        => $st->id,
                        'violation_type_id' => $vType->id,
                        'subject_id'        => null,
                        'source'            => 'wali_kelas',
                        'semester_id'       => $semester->id,
                        'reported_by'       => $user->id,
                        'date'              => $today,
                        'description'       => $overrideReason ?? 'Penyesuaian evaluasi sikap oleh Wali Kelas',
                    ]);
                }

                $studentUpdated = true;
            }
            if ($studentUpdated) {
                $updatedCount++;
            }
        }

        AuditLog::record('bulk_homeroom_attitude', $classroom, null, [
            'classroom_id'    => $classroom->id,
            'student_id'      => $data['student_id'] ?? null,
            'aspect'          => $targetAspect,
            'scores'          => $scoresMap,
            'override_reason' => $data['override_reason'] ?? null,
            'updated_count'   => $updatedCount,
        ]);

        if (!empty($data['student_id'])) {
            $studentName = $students->first()?->name ?? 'siswa';
            return back()->with('success', "Predikat sikap untuk {$studentName} berhasil diperbarui.");
        }

        $aspectLabel = AttitudeAssessment::ASPECTS[$targetAspect] ?? $targetAspect;
        return back()->with('success', "Penilaian sikap aspek \"{$aspectLabel}\" berhasil disimpan untuk {$updatedCount} siswa.");
    }

    /**
     * Catat atau ubah status kehadiran harian siswa kelas binaan oleh Wali Kelas
     * (misal mengubah Alpa -> Sakit/Izin/Hadir setelah mendapat konfirmasi orang tua).
     */
    public function storeAttendance(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'student_id'   => ['required', 'integer', 'exists:students,id'],
            'date'         => ['required', 'date', 'before_or_equal:today'],
            'status'       => ['required', Rule::in(['hadir', 'sakit', 'izin', 'alpha'])],
            'notes'        => ['nullable', 'string', 'max:100'],
        ], [
            'date.before_or_equal' => 'Tanggal absensi tidak boleh melebihi hari ini.',
        ]);

        $classroom = Classroom::findOrFail($data['classroom_id']);
        $user = $request->user();
        if (!$user->isAdmin() && (int) $classroom->homeroom_teacher_id !== (int) $user->id) {
            abort(403, 'Anda bukan Wali Kelas untuk kelas ini.');
        }

        $semester = Semester::active();
        if (!$semester) {
            return back()->withErrors(['semester' => 'Semester aktif belum diatur.']);
        }

        $student = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
            ->where('is_active', true)
            ->find($data['student_id']);

        if (!$student) {
            return back()->withErrors(['student_id' => 'Siswa tidak ditemukan sebagai anggota aktif kelas ini.']);
        }

        $dateStr = Carbon::parse($data['date'])->toDateString();
        $newStatus = $data['status'];
        $notes = trim((string) ($data['notes'] ?? ''));
        $notesVal = $notes !== '' ? $notes : 'Diperbarui oleh Wali Kelas';

        DB::transaction(function () use ($student, $classroom, $semester, $dateStr, $newStatus, $notesVal, $user) {
            $existingRows = Attendance::where('student_id', $student->id)
                ->where('semester_id', $semester->id)
                ->whereDate('date', $dateStr)
                ->get();

            $sessionIds = $existingRows->pluck('attendance_session_id')->filter()->unique()->values();

            Attendance::where('student_id', $student->id)
                ->where('semester_id', $semester->id)
                ->whereDate('date', $dateStr)
                ->delete();

            if ($newStatus !== 'hadir') {
                $session = \App\Models\AttendanceSession::where('classroom_id', $classroom->id)
                    ->whereDate('date', $dateStr)
                    ->latest('id')
                    ->first();

                if (!$session) {
                    $tsId = TeacherSubject::where('classroom_id', $classroom->id)
                        ->where('semester_id', $semester->id)
                        ->value('id');
                    if ($tsId) {
                        $session = \App\Models\AttendanceSession::create([
                            'classroom_id'       => $classroom->id,
                            'semester_id'        => $semester->id,
                            'teacher_subject_id' => $tsId,
                            'date'               => $dateStr,
                            'all_present'        => false,
                            'absent_count'       => 1,
                            'recorded_by'        => $user->id,
                        ]);
                    }
                }

                Attendance::create([
                    'student_id'            => $student->id,
                    'classroom_id'          => $classroom->id,
                    'attendance_session_id' => $session?->id,
                    'semester_id'           => $semester->id,
                    'date'                  => $dateStr,
                    'status'                => $newStatus,
                    'recorded_by'           => $user->id,
                    'notes'                 => $notesVal,
                ]);

                if ($session) {
                    $sessionIds->push($session->id);
                }
            }

            foreach ($sessionIds->unique() as $sid) {
                $sess = \App\Models\AttendanceSession::find($sid);
                if ($sess) {
                    $count = Attendance::where('attendance_session_id', $sess->id)->count();
                    $sess->update([
                        'absent_count' => $count,
                        'all_present'  => $count === 0,
                    ]);
                }
            }
        });

        AuditLog::record('wali_kelas_update_attendance', $classroom, null, [
            'classroom_id' => $classroom->id,
            'student_id'   => $student->id,
            'student_name' => $student->name,
            'date'         => $dateStr,
            'status'       => $newStatus,
            'notes'        => $notesVal,
        ]);

        $statusLabel = match ($newStatus) {
            'hadir' => 'Hadir (Catatan ketidakhadiran dihapus)',
            'sakit' => 'Sakit',
            'izin'  => 'Izin',
            default => 'Alpa',
        };

        return back()->with('success', "Status kehadiran {$student->name} tanggal {$dateStr} berhasil diubah menjadi {$statusLabel}.");
    }
}
