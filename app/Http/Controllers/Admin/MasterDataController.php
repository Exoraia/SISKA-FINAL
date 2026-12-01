<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AssessmentType;
use App\Models\AttitudeAssessment;
use App\Models\AuditLog;
use App\Models\ClassLevel;
use App\Models\ClassProgram;
use App\Models\Classroom;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\Semester;
use App\Models\SemesterGradingRule;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Subject;
use App\Models\SubjectStandard;
use App\Models\User;
use App\Models\ViolationType;
use App\Services\DisciplineService;
use App\Services\GradingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class MasterDataController extends Controller
{
    /**
     * Tampilkan data master (Guru, Siswa, Staff) yang terhubung ke Tahun Ajaran yang dipilih.
     */
    public function index(Request $request): Response
    {
        // 1. Ambil seluruh opsi Tahun Ajaran
        $academicYears = AcademicYear::orderBy('start_date', 'desc')
            ->orderBy('name', 'desc')
            ->get(['id', 'name', 'is_active']);

        // Default ke Tahun Ajaran aktif atau yang pertama
        $defaultYear = $academicYears->firstWhere('is_active', true) ?? $academicYears->first();
        $selectedYearId = (int) $request->input('academic_year_id', $defaultYear?->id ?? 1);
        $currentYear = $academicYears->firstWhere('id', $selectedYearId) ?? $defaultYear;

        // 2. Filter parameter
        $roleFilter = $request->input('role', 'all'); // 'all' | 'guru' | 'siswa' | 'staff'
        $classroomId = $request->input('classroom_id');
        $search = trim($request->input('search', ''));
        $perPage = max(5, min(100, (int) $request->input('per_page', 10)));
        $page = max(1, (int) $request->input('page', 1));

        // 3. Query Siswa untuk Tahun Ajaran terpilih (ambil penempatan kelas terbaru / aktif)
        $isSqlite = DB::connection()->getDriverName() === 'sqlite';
        $groupConcatSql = $isSqlite
            ? "group_concat(sub.name, ', ')"
            : "GROUP_CONCAT(DISTINCT sub.name ORDER BY sub.name SEPARATOR ', ')";
        $concatSiswaId = $isSqlite ? "('siswa_' || s.id)" : "CONCAT('siswa_', s.id)";
        $concatGuruId = $isSqlite ? "('guru_' || u.id)" : "CONCAT('guru_', u.id)";
        $concatStaffId = $isSqlite ? "('staff_' || u.id)" : "CONCAT('staff_', u.id)";

        $latestEnrollmentSub = DB::table('classroom_students')
            ->where('academic_year_id', $selectedYearId)
            ->where('current_flag', 1)
            ->select('student_id', DB::raw('MAX(id) as max_id'))
            ->groupBy('student_id');

        $studentsQuery = DB::table('students as s')
            ->whereNull('s.deleted_at')
            ->leftJoinSub($latestEnrollmentSub, 'le', fn ($join) => $join->on('le.student_id', '=', 's.id'))
            ->leftJoin('classroom_students as cs', 'cs.id', '=', 'le.max_id')
            ->leftJoin('classrooms as c', 'c.id', '=', 'cs.classroom_id')
            ->select([
                DB::raw("{$concatSiswaId} as id"),
                's.id as raw_id',
                DB::raw("'siswa' as role"),
                DB::raw("'Siswa' as role_label"),
                's.name as name',
                DB::raw("COALESCE(NULLIF(s.nis, ''), '-') as code"),
                DB::raw("COALESCE(NULLIF(s.nisn, ''), NULLIF(s.nis, ''), '-') as identity_number"),
                DB::raw("COALESCE(c.name, 'Belum Masuk Kelas') as detail"),
                'cs.status as enrollment_status',
                'cs.classroom_id as classroom_id',
                's.gender as gender',
                's.nis as nis',
                's.nisn as nisn',
                's.is_active as student_is_active',
                's.status as student_status',
                's.created_at',
            ]);

        if ($classroomId === 'unassigned') {
            $studentsQuery->whereNull('cs.classroom_id');
        } elseif (!empty($classroomId)) {
            $studentsQuery->where('cs.classroom_id', (int) $classroomId);
        }

        // 4. Query Guru untuk Tahun Ajaran terpilih (dengan mata pelajaran yang diajar)
        $guruQuery = DB::table('users as u')
            ->whereNull('u.deleted_at')
            ->whereIn('u.role', ['guru', 'guru_mapel', 'wali_kelas', 'guru_piket'])
            ->select([
                DB::raw("{$concatGuruId} as id"),
                'u.id as raw_id',
                DB::raw("'guru' as role"),
                DB::raw("'Guru' as role_label"),
                'u.name as name',
                DB::raw("COALESCE(NULLIF(u.code, ''), '-') as code"),
                DB::raw("COALESCE(NULLIF(u.nip, ''), '-') as identity_number"),
                DB::raw("COALESCE((
                    SELECT {$groupConcatSql}
                    FROM teacher_subjects ts
                    JOIN subjects sub ON sub.id = ts.subject_id
                    JOIN semesters sem ON sem.id = ts.semester_id
                    WHERE ts.user_id = u.id AND sem.academic_year_id = {$selectedYearId}
                ), 'Belum Ada Mapel') as detail"),
                DB::raw("NULL as enrollment_status"),
                DB::raw("NULL as classroom_id"),
                DB::raw("NULL as gender"),
                DB::raw("NULL as nis"),
                DB::raw("NULL as nisn"),
                DB::raw("NULL as student_is_active"),
                DB::raw("NULL as student_status"),
                'u.created_at',
            ]);

        // 5. Query Staff untuk Tahun Ajaran terpilih
        $staffQuery = DB::table('users as u')
            ->whereNull('u.deleted_at')
            ->where(function ($q) {
                $q->where('u.role', 'admin')
                  ->orWhereNotIn('u.role', ['guru', 'guru_mapel', 'wali_kelas', 'guru_piket', 'siswa', 'sekretaris']);
            })
            ->select([
                DB::raw("{$concatStaffId} as id"),
                'u.id as raw_id',
                DB::raw("'staff' as role"),
                DB::raw("'Staff' as role_label"),
                'u.name as name',
                DB::raw("COALESCE(NULLIF(u.code, ''), 'STF') as code"),
                DB::raw("COALESCE(NULLIF(u.nip, ''), '-') as identity_number"),
                DB::raw("CASE 
                    WHEN u.role = 'admin' THEN 'Administrator Sistem'
                    ELSE 'Staf Administrasi'
                END as detail"),
                DB::raw("NULL as enrollment_status"),
                DB::raw("NULL as classroom_id"),
                DB::raw("NULL as gender"),
                DB::raw("NULL as nis"),
                DB::raw("NULL as nisn"),
                DB::raw("NULL as student_is_active"),
                DB::raw("NULL as student_status"),
                'u.created_at',
            ]);

        // 6. Hitung jumlah tiap role untuk tab/pills
        $siswaCount = (clone $studentsQuery)->count();
        $guruCount = (clone $guruQuery)->count();
        $staffCount = (clone $staffQuery)->count();
        $allCount = $siswaCount + $guruCount + $staffCount;

        $counts = [
            'all'   => $allCount,
            'guru'  => $guruCount,
            'siswa' => $siswaCount,
            'staff' => $staffCount,
        ];

        // 7. Pilih query berdasarkan role filter
        if ($roleFilter === 'guru') {
            $baseQuery = DB::query()->fromSub($guruQuery, 'master_data');
        } elseif ($roleFilter === 'siswa') {
            $baseQuery = DB::query()->fromSub($studentsQuery, 'master_data');
        } elseif ($roleFilter === 'staff') {
            $baseQuery = DB::query()->fromSub($staffQuery, 'master_data');
        } else {
            $unionQuery = $guruQuery->unionAll($staffQuery)->unionAll($studentsQuery);
            $baseQuery = DB::query()->fromSub($unionQuery, 'master_data');
        }

        // 8. Terapkan pencarian (Search across name, code, identity_number, detail)
        if ($search !== '') {
            $baseQuery->where(function ($w) use ($search) {
                $w->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('identity_number', 'like', "%{$search}%")
                  ->orWhere('detail', 'like', "%{$search}%");
            });
        }

        // 9. Pagination
        $paginated = $baseQuery
            ->orderBy('role')
            ->orderBy('name')
            ->paginate($perPage, ['*'], 'page', $page);

        // 10. Transform data agar frontend mudah membedakan list mapel vs kelas
        $yearName = $currentYear?->name ?? 'Semua';
        $transformedData = collect($paginated->items())->map(function ($item) use ($yearName) {
            $detail = $item->detail ?? '-';
            $subjects = [];
            $classroom = null;
            $position = null;

            if ($item->role === 'guru') {
                if ($detail !== 'Belum Ada Mapel' && !empty($detail)) {
                    $subjects = array_map('trim', explode(',', $detail));
                }
            } elseif ($item->role === 'siswa') {
                $classroom = $detail;
            } else {
                $position = $detail;
            }

            return [
                'id'                => $item->id,
                'raw_id'            => $item->raw_id,
                'role'              => $item->role,
                'role_label'        => $item->role_label,
                'name'              => $item->name,
                'code'              => $item->code,
                'identity_number'   => $item->identity_number,
                'academic_year'     => $yearName,
                'detail'            => $detail,
                'subjects'          => $subjects,
                'classroom'         => $classroom,
                'classroom_id'      => $item->classroom_id ? (int) $item->classroom_id : null,
                'enrollment_status' => $item->enrollment_status ?? ($item->role === 'siswa' ? 'aktif' : null),
                'gender'            => $item->gender ?? null,
                'nis'               => $item->nis ?? null,
                'nisn'              => $item->nisn ?? null,
                'student_is_active' => $item->role === 'siswa' ? (bool) ($item->student_is_active ?? true) : null,
                'student_status'    => $item->role === 'siswa' ? ($item->student_status ?? 'aktif') : null,
                'position'          => $position,
            ];
        });

        $paginationResult = [
            'data'         => $transformedData,
            'current_page' => $paginated->currentPage(),
            'last_page'    => $paginated->lastPage(),
            'per_page'     => $paginated->perPage(),
            'total'        => $paginated->total(),
            'from'         => $paginated->firstItem() ?? 0,
            'to'           => $paginated->lastItem() ?? 0,
        ];

        $classroomsModels = Classroom::where('academic_year_id', $selectedYearId)
            ->with(['classLevel:id,name,requires_program', 'program:id,code,name', 'homeroomTeacher:id,name,code,nip'])
            ->withCount([
                'enrollments as active_students_count' => fn ($q) => $q->where('current_flag', 1),
                'teacherSubjects as teaching_count',
            ])
            ->orderBy('class_level_id')
            ->orderBy('name')
            ->get();

        $classrooms = $classroomsModels->map(fn (Classroom $c) => [
            'id'                    => $c->id,
            'name'                  => $c->name,
            'class_level_id'        => $c->class_level_id,
            'class_level_name'      => $c->classLevel?->name ?? '-',
            'class_program_id'      => $c->class_program_id,
            'program_code'          => $c->program?->code,
            'program_name'          => $c->program?->name,
            'section'               => $c->section,
            'homeroom_teacher_id'   => $c->homeroom_teacher_id,
            'homeroom_teacher_name' => $c->homeroomTeacher?->name,
            'homeroom_teacher_code' => $c->homeroomTeacher?->code,
            'active_students_count' => (int) $c->active_students_count,
            'teaching_count'        => (int) $c->teaching_count,
        ])->values();

        // 11. Data Konfigurasi Bobot Penilaian Semester & KKM Tingkat (M2)
        $activeSemester = Semester::active() ?? Semester::where('academic_year_id', $selectedYearId)->first();
        $weightsMap = GradingService::weightsForSemester($activeSemester?->id);
        $gradingRules = AssessmentType::where('is_active', true)
            ->orderBy('id')
            ->get()
            ->map(fn (AssessmentType $at) => [
                'id'     => $at->id,
                'code'   => $at->code,
                'name'   => $at->name,
                'weight' => (float) ($weightsMap[$at->code] ?? $at->default_weight),
            ])
            ->values();

        $classLevels = ClassLevel::orderBy('order')->get(['id', 'name', 'order', 'requires_program']);
        $classPrograms = ClassProgram::where('is_active', true)->orderBy('id')->get(['id', 'code', 'name', 'description']);
        $teachers = User::whereIn('role', ['guru', 'guru_mapel', 'wali_kelas', 'guru_piket'])
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'code', 'nip']);

        $standardsRows = SubjectStandard::where('academic_year_id', $selectedYearId)->get();
        $standardsBySubjLevel = [];
        foreach ($standardsRows as $sr) {
            $standardsBySubjLevel[$sr->subject_id][$sr->class_level_id] = (float) $sr->kkm;
        }

        $subjectStandards = Subject::where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'code', 'name', 'kkm'])
            ->map(function (Subject $sub) use ($classLevels, $standardsBySubjLevel) {
                $levelKkms = [];
                foreach ($classLevels as $cl) {
                    $levelKkms[$cl->id] = $standardsBySubjLevel[$sub->id][$cl->id] ?? (float) $sub->kkm;
                }
                return [
                    'id'          => $sub->id,
                    'code'        => $sub->code,
                    'name'        => $sub->name,
                    'default_kkm' => (float) $sub->kkm,
                    'level_kkms'  => $levelKkms,
                ];
            })
            ->values();

        $violationTypes = ViolationType::orderByDesc('is_active')
            ->orderByRaw("CASE validity_period WHEN 'semester' THEN 1 ELSE 2 END")
            ->orderBy('aspect')
            ->orderBy('score')
            ->get(['id', 'name', 'category', 'aspect', 'validity_period', 'score', 'description', 'is_active'])
            ->values();

        return Inertia::render('Admin/Master', [
            'items'                  => $paginationResult,
            'academic_years'         => $academicYears,
            'selected_academic_year' => $currentYear,
            'classrooms'             => $classrooms,
            'class_programs'         => $classPrograms,
            'teachers'               => $teachers,
            'counts'                 => $counts,
            'grading_rules'          => $gradingRules,
            'class_levels'           => $classLevels,
            'subject_standards'      => $subjectStandards,
            'violation_types'        => $violationTypes,
            'discipline_settings'    => DisciplineService::getSettings(),
            'attitude_aspects'       => AttitudeAssessment::ASPECTS,
            'filters'                => [
                'academic_year_id' => $selectedYearId,
                'role'             => $roleFilter,
                'classroom_id'     => $classroomId === 'unassigned' ? 'unassigned' : (!empty($classroomId) ? (int) $classroomId : null),
                'search'           => $search,
                'per_page'         => $perPage,
                'page'             => $page,
            ],
        ]);
    }

    /**
     * Simpan pengaturan bobot komponen penilaian semester aktif (Tugas, UH, PTS, PAS).
     */
    public function updateGradingRules(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'rules'          => ['required', 'array', 'min:1'],
            'rules.*.code'   => ['required', 'string', 'exists:assessment_types,code'],
            'rules.*.weight' => ['required', 'numeric', 'min:0', 'max:100'],
        ]);

        $semester = Semester::active() ?? Semester::latest('id')->first();
        if (!$semester) {
            return back()->withErrors(['semester' => 'Semester aktif belum diatur.']);
        }

        foreach ($data['rules'] as $rule) {
            $at = AssessmentType::where('code', $rule['code'])->first();
            if ($at) {
                $at->update(['default_weight' => (float) $rule['weight']]);
                SemesterGradingRule::updateOrCreate(
                    [
                        'semester_id'        => $semester->id,
                        'assessment_type_id' => $at->id,
                    ],
                    [
                        'weight' => (float) $rule['weight'],
                    ]
                );
            }
        }

        AuditLog::record('update_semester_grading_rules', $semester, null, [
            'semester_id' => $semester->id,
            'rules'       => $data['rules'],
        ]);

        return back()->with('success', 'Bobot komponen penilaian semester berhasil disimpan.');
    }

    /**
     * Simpan pengaturan KKM mata pelajaran dan KKM per tingkat kelas (X, XI, XII).
     */
    public function updateSubjectStandards(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'academic_year_id'            => ['required', 'integer', 'exists:academic_years,id'],
            'subjects'                    => ['required', 'array', 'min:1'],
            'subjects.*.id'               => ['required', 'integer', 'exists:subjects,id'],
            'subjects.*.default_kkm'      => ['required', 'numeric', 'min:0', 'max:100'],
            'subjects.*.level_kkms'       => ['nullable', 'array'],
        ]);

        $academicYearId = (int) $data['academic_year_id'];

        foreach ($data['subjects'] as $item) {
            $subject = Subject::find($item['id']);
            if (!$subject) {
                continue;
            }
            $subject->update(['kkm' => (float) $item['default_kkm']]);

            if (!empty($item['level_kkms']) && is_array($item['level_kkms'])) {
                foreach ($item['level_kkms'] as $classLevelId => $kkmValue) {
                    SubjectStandard::updateOrCreate(
                        [
                            'subject_id'       => $subject->id,
                            'class_level_id'   => (int) $classLevelId,
                            'academic_year_id' => $academicYearId,
                        ],
                        [
                            'kkm' => (float) $kkmValue,
                        ]
                    );
                }
            }
        }

        AuditLog::record('update_subject_kkm_standards', SubjectStandard::class, null, [
            'academic_year_id' => $academicYearId,
            'subjects_count'   => count($data['subjects']),
        ]);

        return back()->with('success', 'Standar KKM mata pelajaran dan tingkat kelas berhasil diperbarui.');
    }

    /**
     * Ambil seluruh riwayat nilai siswa khusus sepanjang Tahun Ajaran terpilih.
     */
    public function studentGrades(Request $request, Student $student): JsonResponse
    {
        $academicYearId = (int) $request->input('academic_year_id');
        $academicYear = AcademicYear::find($academicYearId) ?? AcademicYear::active() ?? AcademicYear::first();

        if (!$academicYear) {
            return response()->json(['error' => 'Tahun Ajaran tidak ditemukan.'], 404);
        }

        // Ambil kelas siswa pada tahun ajaran ini
        $classroom = $student->classrooms()
            ->wherePivot('academic_year_id', $academicYear->id)
            ->first();

        // Ambil daftar semester pada tahun ajaran ini
        $semesters = Semester::where('academic_year_id', $academicYear->id)
            ->orderBy('semester_number')
            ->get(['id', 'name', 'semester_number']);

        // Ambil seluruh nilai siswa yang berada dalam semester tahun ajaran ini saja
        $grades = Grade::where('student_id', $student->id)
            ->whereHas('semester', function ($q) use ($academicYear) {
                $q->where('academic_year_id', $academicYear->id);
            })
            ->with([
                'subject:id,name,code,kkm',
                'semester:id,name,semester_number',
                'teacher:id,name',
            ])
            ->orderBy('semester_id')
            ->orderBy('subject_id')
            ->orderBy('date')
            ->get();

        // Hitung statistik nilai
        $totalScores = $grades->count();
        $avgScore = $totalScores > 0 ? round($grades->avg('score'), 1) : 0;
        $maxScore = $totalScores > 0 ? (float) $grades->max('score') : 0;
        $minScore = $totalScores > 0 ? (float) $grades->min('score') : 0;
        $underKkmCount = $grades->filter(fn ($g) => $g->isUnderKkm())->count();

        // Kelompokkan nilai per mata pelajaran (menggunakan rata-rata tertimbang dan normalisasi max_score)
        $gradesBySubject = $grades->groupBy('subject_id')->map(function ($items, $subjectId) use ($classroom) {
            $subject = $items->first()->subject;
            $semesterId = $items->first()->semester_id;
            $avg = GradingService::computeWeightedAverage($items, $semesterId) ?? round($items->avg('score'), 1);
            $kkm = $subject
                ? GradingService::effectiveKkm($subject, $classroom?->class_level_id, $classroom?->academic_year_id, (float) $subject->kkm)
                : 75.0;

            return [
                'subject_id'   => $subjectId,
                'subject_name' => $subject?->name ?? 'Mapel Tidak Diketahui',
                'subject_code' => $subject?->code ?? '-',
                'kkm'          => $kkm,
                'average'      => $avg,
                'is_passed'    => $avg >= $kkm,
                'grades_count' => $items->count(),
                'grades'       => $items->map(function ($g) use ($kkm) {
                    return [
                        'id'            => $g->id,
                        'type'          => $g->type,
                        'label'         => $g->label,
                        'score'         => (float) $g->score,
                        'max_score'     => (float) $g->max_score,
                        'is_under_kkm'  => (float) $g->score < $kkm,
                        'date'          => $g->date ? $g->date->format('d M Y') : null,
                        'notes'         => $g->notes,
                        'semester_id'   => $g->semester_id,
                        'semester_name' => $g->semester?->name,
                        'teacher_name'  => $g->teacher?->name,
                    ];
                })->values(),
            ];
        })->values();

        return response()->json([
            'student' => [
                'id'        => $student->id,
                'name'      => $student->name,
                'nis'       => $student->nis,
                'nisn'      => $student->nisn,
                'gender'    => $student->gender,
                'classroom' => $classroom?->name ?? 'Belum Terdaftar Kelas',
            ],
            'academic_year' => [
                'id'   => $academicYear->id,
                'name' => $academicYear->name,
            ],
            'semesters' => $semesters,
            'summary'   => [
                'total_grades'    => $totalScores,
                'average'         => $avgScore,
                'highest'         => $maxScore,
                'lowest'          => $minScore,
                'under_kkm_count' => $underKkmCount,
                'subjects_count'  => $gradesBySubject->count(),
            ],
            'by_subject' => $gradesBySubject,
            'all_grades' => $grades->map(function ($g) {
                $kkm = (float) ($g->subject?->kkm ?? 75);
                return [
                    'id'            => $g->id,
                    'subject_name'  => $g->subject?->name,
                    'subject_code'  => $g->subject?->code,
                    'kkm'           => $kkm,
                    'type'          => $g->type,
                    'label'         => $g->label,
                    'score'         => (float) $g->score,
                    'max_score'     => (float) $g->max_score,
                    'is_under_kkm'  => (float) $g->score < $kkm,
                    'date'          => $g->date ? $g->date->format('d M Y') : null,
                    'notes'         => $g->notes,
                    'semester_id'   => $g->semester_id,
                    'semester_name' => $g->semester?->name,
                    'teacher_name'  => $g->teacher?->name,
                ];
            })->values(),
        ]);
    }

    /**
     * Simpan pengaturan aturan poin kedisiplinan (Alpa, Terlambat, Ambang SP, dan Rentang Predikat).
     */
    public function updateDisciplineSettings(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'points_alpha'          => ['required', 'integer', 'min:0', 'max:100'],
            'points_late_pagi'      => ['required', 'integer', 'min:0', 'max:100'],
            'points_late_istirahat' => ['required', 'integer', 'min:0', 'max:100'],
            'sp1_max'               => ['required', 'integer', 'min:1', 'max:100'],
            'sp2_max'               => ['required', 'integer', 'min:1', 'max:100'],
            'sp3_max'               => ['required', 'integer', 'min:0', 'max:100'],
            'pred_sangat_baik'      => ['required', 'integer', 'min:1', 'max:100'],
            'pred_baik'             => ['required', 'integer', 'min:1', 'max:100'],
            'pred_cukup'            => ['required', 'integer', 'min:0', 'max:100'],
        ]);

        if (!($data['sp1_max'] > $data['sp2_max'] && $data['sp2_max'] > $data['sp3_max'])) {
            return back()->withErrors(['sp1_max' => 'Ambang SP harus menurun: SP 1 > SP 2 > SP 3.']);
        }
        if (!($data['pred_sangat_baik'] > $data['pred_baik'] && $data['pred_baik'] > $data['pred_cukup'])) {
            return back()->withErrors(['pred_sangat_baik' => 'Rentang predikat harus menurun: Sangat Baik > Baik > Cukup.']);
        }

        Setting::set('discipline.points_alpha', (int) $data['points_alpha'], 'integer', 'Potongan poin per hari Alpa');
        Setting::set('discipline.points_late_pagi', (int) $data['points_late_pagi'], 'integer', 'Potongan poin terlambat pagi');
        Setting::set('discipline.points_late_istirahat', (int) $data['points_late_istirahat'], 'integer', 'Potongan poin terlambat istirahat');
        Setting::set('discipline.sp_thresholds', [(int) $data['sp1_max'], (int) $data['sp2_max'], (int) $data['sp3_max']], 'json', 'Ambang batas SP 1, SP 2, SP 3 per aspek');
        Setting::set('discipline.predicate_bands', [
            'Sangat Baik' => (int) $data['pred_sangat_baik'],
            'Baik'        => (int) $data['pred_baik'],
            'Cukup'       => (int) $data['pred_cukup'],
        ], 'json', 'Rentang skor minimum predikat sikap');

        AuditLog::record('update_discipline_settings', null, null, $data);

        return back()->with('success', 'Pengaturan poin kedisiplinan & ambang SP berhasil disimpan.');
    }

    /**
     * Tambah jenis pelanggaran baru ke katalog tata tertib.
     */
    public function storeViolationType(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name'        => ['required', 'string', 'max:255', 'unique:violation_types,name'],
            'aspect'      => ['required', Rule::in(array_keys(AttitudeAssessment::ASPECTS))],
            'score'       => ['required', 'integer', 'min:1', 'max:100'],
            'category'    => ['required', Rule::in(['ringan', 'sedang', 'berat'])],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $vt = ViolationType::create([
            'name'        => trim($data['name']),
            'aspect'      => $data['aspect'],
            'score'       => (int) $data['score'],
            'category'    => $data['category'],
            'description' => trim((string) ($data['description'] ?? '')) ?: null,
            'is_active'   => true,
        ]);

        AuditLog::record('create_violation_type', $vt, null, $vt->toArray());

        return back()->with('success', "Jenis pelanggaran \"{$vt->name}\" berhasil ditambahkan.");
    }

    /**
     * Perbarui jenis pelanggaran yang ada di katalog.
     */
    public function updateViolationType(Request $request, ViolationType $violationType): RedirectResponse
    {
        $data = $request->validate([
            'name'        => ['required', 'string', 'max:255', Rule::unique('violation_types', 'name')->ignore($violationType->id)],
            'aspect'      => ['required', Rule::in(array_keys(AttitudeAssessment::ASPECTS))],
            'score'       => ['required', 'integer', 'min:1', 'max:100'],
            'category'    => ['required', Rule::in(['ringan', 'sedang', 'berat'])],
            'description' => ['nullable', 'string', 'max:500'],
        ]);

        $before = $violationType->toArray();
        $violationType->update([
            'name'        => trim($data['name']),
            'aspect'      => $data['aspect'],
            'score'       => (int) $data['score'],
            'category'    => $data['category'],
            'description' => trim((string) ($data['description'] ?? '')) ?: null,
        ]);

        AuditLog::record('update_violation_type', $violationType, $before, $violationType->fresh()->toArray());

        return back()->with('success', "Jenis pelanggaran \"{$violationType->name}\" berhasil diperbarui.");
    }

    /**
     * Aktifkan atau nonaktifkan jenis pelanggaran di katalog.
     */
    public function toggleViolationType(ViolationType $violationType): RedirectResponse
    {
        $violationType->update(['is_active' => !$violationType->is_active]);
        AuditLog::record('toggle_violation_type', $violationType, null, ['is_active' => $violationType->is_active]);
        $statusLabel = $violationType->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return back()->with('success', "Jenis pelanggaran \"{$violationType->name}\" berhasil {$statusLabel}.");
    }
}
