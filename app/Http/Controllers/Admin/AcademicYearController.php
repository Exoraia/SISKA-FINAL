<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\ClassLevel;
use App\Models\Classroom;
use App\Models\Role;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\TeacherSubject;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AcademicYearController extends Controller
{
    /**
     * Tampilkan seluruh periode akademik yang terdaftar beserta overview dan statistik master datanya.
     */
    public function index(): Response
    {
        $academicYears = AcademicYear::with('semesters')
            ->orderBy('is_active', 'desc')
            ->orderBy('start_date', 'desc')
            ->get()
            ->map(function (AcademicYear $ay) {
                $studentsCount = DB::table('classroom_students')
                    ->where('academic_year_id', $ay->id)
                    ->count();

                $classroomsCount = Classroom::where('academic_year_id', $ay->id)->count();

                $teachersCount = TeacherSubject::whereHas('semester', function ($q) use ($ay) {
                    $q->where('academic_year_id', $ay->id);
                })->distinct('user_id')->count('user_id');

                return [
                    'id'                   => $ay->id,
                    'name'                 => $ay->name,
                    'cohorts'              => $ay->cohorts ?? [],
                    'start_date'           => $ay->start_date?->format('Y-m-d'),
                    'end_date'             => $ay->end_date?->format('Y-m-d'),
                    'start_date_formatted' => $ay->start_date ? Carbon::parse($ay->start_date)->translatedFormat('d M Y') : '-',
                    'end_date_formatted'   => $ay->end_date ? Carbon::parse($ay->end_date)->translatedFormat('d M Y') : '-',
                    'is_active'            => (bool) $ay->is_active,
                    'created_at_formatted' => $ay->created_at ? Carbon::parse($ay->created_at)->translatedFormat('d F Y, H:i') . ' WIB' : '-',
                    'created_at_diff'      => $ay->created_at ? Carbon::parse($ay->created_at)->diffForHumans() : '-',
                    'stats'                => [
                        'students_count'   => $studentsCount,
                        'classrooms_count' => $classroomsCount,
                        'teachers_count'   => $teachersCount,
                        'semesters_count'  => $ay->semesters->count(),
                    ],
                    'semesters'            => $ay->semesters->map(fn ($s) => [
                        'id'                => $s->id,
                        'name'              => $s->name,
                        'semester_number'   => $s->semester_number,
                        'is_active'         => (bool) $s->is_active,
                        'assignments_count' => TeacherSubject::where('semester_id', $s->id)->count(),
                    ]),
                ];
            });

        $activeYear = $academicYears->firstWhere('is_active', true);
        $previousYears = AcademicYear::orderBy('start_date', 'desc')->get(['id', 'name']);

        return Inertia::render('Admin/Periode', [
            'academic_years' => $academicYears,
            'active_year'    => $activeYear,
            'previous_years' => $previousYears,
        ]);
    }

    /**
     * Tentukan periode akademik yang dipilih sebagai periode On-Going (Utama) untuk seluruh sistem.
     */
    public function setActive(AcademicYear $academicYear): RedirectResponse
    {
        DB::transaction(function () use ($academicYear) {
            // Nonaktifkan semua periode akademik
            AcademicYear::query()->update(['is_active' => false]);

            // Aktifkan periode akademik terpilih
            $academicYear->update(['is_active' => true]);

            // Pastikan semester di tahun ajaran lain non-aktif
            Semester::where('academic_year_id', '!=', $academicYear->id)->update(['is_active' => false]);

            // Sinkronisasi semester: pastikan minimal 1 semester pada tahun ajaran ini aktif
            $activeSem = $academicYear->semesters()->where('is_active', true)->first();
            if (!$activeSem) {
                $academicYear->semesters()->orderBy('semester_number')->first()?->update(['is_active' => true]);
            }
        });

        AuditLog::record('set_active_academic_year', $academicYear, null, [
            'academic_year' => $academicYear->name,
            'note'          => "Diatur sebagai Periode Utama (On-Going)",
        ]);

        return back()->with('success', "Periode Akademik {$academicYear->name} berhasil diatur sebagai Periode Utama (On-Going). Seluruh sistem kini menggunakan master data dari periode ini.");
    }

    /**
     * Tentukan semester aktif (Ganjil / Genap) untuk tahun ajaran yang sedang berjalan.
     * Dapat menyalin penugasan guru mapel dari semester sebelumnya jika semester tujuan belum memiliki penugasan.
     */
    public function setActiveSemester(Semester $semester, Request $request): RedirectResponse
    {
        $copiedCount = 0;

        DB::transaction(function () use ($semester, $request, &$copiedCount) {
            $academicYear = $semester->academicYear;

            // Jika tahun ajarannya belum aktif, aktifkan tahun ajaran ini sebagai on-going
            if (!$academicYear->is_active) {
                AcademicYear::query()->update(['is_active' => false]);
                $academicYear->update(['is_active' => true]);
            }

            // Nonaktifkan semua semester di seluruh sistem
            Semester::query()->update(['is_active' => false]);

            // Aktifkan semester terpilih
            $semester->update(['is_active' => true]);

            // Salin penugasan guru mapel jika diminta
            if ($request->boolean('copy_assignments')) {
                $targetAssignmentsCount = TeacherSubject::where('semester_id', $semester->id)->count();

                if ($targetAssignmentsCount === 0) {
                    // Cari semester sumber: prioritaskan semester lain di tahun ajaran yang sama
                    $sourceSemester = Semester::where('academic_year_id', $academicYear->id)
                        ->where('id', '!=', $semester->id)
                        ->whereHas('teacherSubjects')
                        ->first();

                    // Fallback ke semester mana saja yang memiliki penugasan
                    if (!$sourceSemester) {
                        $sourceSemester = Semester::where('id', '!=', $semester->id)
                            ->whereHas('teacherSubjects')
                            ->latest('id')
                            ->first();
                    }

                    if ($sourceSemester) {
                        $sourceAssignments = TeacherSubject::where('semester_id', $sourceSemester->id)->get();
                        foreach ($sourceAssignments as $sa) {
                            TeacherSubject::firstOrCreate([
                                'classroom_id' => $sa->classroom_id,
                                'subject_id'   => $sa->subject_id,
                                'semester_id'  => $semester->id,
                            ], [
                                'user_id'      => $sa->user_id,
                            ]);
                            $copiedCount++;
                        }
                    }
                }
            }
        });

        $message = "Semester {$semester->name} ({$semester->academicYear?->name}) berhasil diaktifkan sebagai Semester On-Going.";
        if ($copiedCount > 0) {
            $message .= " Berhasil menyalin {$copiedCount} penugasan guru mapel dari semester sebelumnya.";
        }

        AuditLog::record('set_active_semester', $semester, null, [
            'semester'      => $semester->name,
            'academic_year' => $semester->academicYear?->name,
            'copied_count'  => $copiedCount,
            'note'          => "Semester aktif On-Going",
        ]);

        return back()->with('success', $message);
    }

    /**
     * Buat periode akademik baru, kelola 3 angkatan, dan proses import master data.
     * Menggunakan proteksi unik firstOrCreate / insertOrIgnore sehingga dijamin bebas pendobelan data.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name'                    => ['required', 'string', 'max:50', 'unique:academic_years,name'],
            'start_date'              => ['required', 'date'],
            'end_date'                => ['required', 'date', 'after:start_date'],
            'cohort_1'                => ['required', 'string', 'max:50'],
            'cohort_2'                => ['required', 'string', 'max:50'],
            'cohort_3'                => ['required', 'string', 'max:50'],
            'import_source'           => ['required', 'string', 'in:none,clone_previous,upload_file'],
            'source_academic_year_id' => ['nullable', 'exists:academic_years,id'],
            'clone_classrooms'        => ['nullable', 'boolean'],
            'clone_teachers'          => ['nullable', 'boolean'],
            'clone_students_mode'     => ['nullable', 'string', 'in:none,same,promote'],
            'new_students_file'       => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'has_new_teachers'        => ['nullable', 'boolean'],
            'new_teachers_file'       => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'file'                    => ['nullable', 'file', 'mimes:csv,txt', 'max:10240'],
            'set_as_active'           => ['nullable', 'boolean'],
        ], [
            'name.unique'             => 'Nama Periode Akademik sudah terdaftar.',
            'end_date.after'          => 'Tanggal selesai harus setelah tanggal mulai periode.',
            'cohort_1.required'       => 'Angkatan pertama harus diisi.',
            'cohort_2.required'       => 'Angkatan kedua harus diisi.',
            'cohort_3.required'       => 'Angkatan ketiga harus diisi.',
        ]);

        DB::transaction(function () use ($validated, $request) {
            $cohorts = array_values(array_filter([
                trim($validated['cohort_1']),
                trim($validated['cohort_2']),
                trim($validated['cohort_3']),
            ]));

            // 1. Buat record Periode Akademik Baru
            $academicYear = AcademicYear::create([
                'name'       => $validated['name'],
                'cohorts'    => $cohorts,
                'start_date' => $validated['start_date'],
                'end_date'   => $validated['end_date'],
                'is_active'  => false,
            ]);

            // 2. Buat otomatis 2 Semester (Ganjil & Genap)
            $startDate = Carbon::parse($validated['start_date']);
            $endDate = Carbon::parse($validated['end_date']);
            $midDate = $startDate->copy()->addMonths(6)->subDay();
            $genapStart = $midDate->copy()->addDay();

            $semester1 = Semester::create([
                'academic_year_id' => $academicYear->id,
                'name'             => 'Ganjil',
                'semester_number'  => 1,
                'start_date'       => $startDate,
                'end_date'         => $midDate,
                'is_active'        => true,
            ]);

            $semester2 = Semester::create([
                'academic_year_id' => $academicYear->id,
                'name'             => 'Genap',
                'semester_number'  => 2,
                'start_date'       => $genapStart,
                'end_date'         => $endDate,
                'is_active'        => false,
            ]);

            $classLevels = ClassLevel::orderBy('order')->get()->keyBy('name');

            // 3. PROSES MASTER DATA
            if ($validated['import_source'] === 'clone_previous' && !empty($validated['source_academic_year_id'])) {
                $sourceYear = AcademicYear::findOrFail($validated['source_academic_year_id']);

                // A. Salin Rombel / Kelas
                $oldToNewClassrooms = [];
                $sourceClassrooms = Classroom::where('academic_year_id', $sourceYear->id)->get();

                foreach ($sourceClassrooms as $srcClass) {
                    $newClass = Classroom::create([
                        'name'                => $srcClass->name,
                        'class_level_id'      => $srcClass->class_level_id,
                        'academic_year_id'    => $academicYear->id,
                        'homeroom_teacher_id' => $srcClass->homeroom_teacher_id,
                        'secretary_id'        => null,
                    ]);
                    $oldToNewClassrooms[$srcClass->id] = $newClass;
                }

                // B. Salin Penugasan Guru Lama (Teacher Subjects) - Menggunakan firstOrCreate (Anti-Duplikasi)
                if ($request->boolean('clone_teachers')) {
                    $sourceTeacherSubjects = TeacherSubject::whereHas('semester', function ($q) use ($sourceYear) {
                        $q->where('academic_year_id', $sourceYear->id);
                    })->with('semester')->get();

                    foreach ($sourceTeacherSubjects as $ts) {
                        $targetSemesterId = ($ts->semester?->semester_number === 2) ? $semester2->id : $semester1->id;
                        $targetClassroom = $oldToNewClassrooms[$ts->classroom_id] ?? null;

                        if ($targetClassroom) {
                            TeacherSubject::firstOrCreate([
                                'user_id'      => $ts->user_id,
                                'subject_id'   => $ts->subject_id,
                                'classroom_id' => $targetClassroom->id,
                                'semester_id'  => $targetSemesterId,
                            ]);
                        }
                    }
                }

                // C. Salin / Promosikan Siswa ke Kelas Baru
                $cloneStudentMode = $validated['clone_students_mode'] ?? 'none';
                if ($cloneStudentMode === 'same') {
                    // Masukkan siswa ke rombel dengan nama kelas yang sama
                    $oldPlacements = DB::table('classroom_students')
                        ->where('academic_year_id', $sourceYear->id)
                        ->get();

                    $newRows = [];
                    $now = now();
                    foreach ($oldPlacements as $op) {
                        $newClass = $oldToNewClassrooms[$op->classroom_id] ?? null;
                        if ($newClass) {
                            $newRows[] = [
                                'classroom_id'     => $newClass->id,
                                'student_id'       => $op->student_id,
                                'academic_year_id' => $academicYear->id,
                                'created_at'       => $now,
                                'updated_at'       => $now,
                            ];
                        }
                    }
                    if (!empty($newRows)) {
                        DB::table('classroom_students')->insertOrIgnore($newRows);
                    }
                } elseif ($cloneStudentMode === 'promote') {
                    // Logika Promosi Angkatan / Kenaikan Kelas:
                    // Siswa kelas X naik ke XI (contoh: X A -> XI A)
                    // Siswa kelas XI naik ke XII (contoh: XI A -> XII A)
                    // Siswa kelas XII lulus (tidak dipindahkan ke rombel baru)
                    $oldPlacements = DB::table('classroom_students')
                        ->join('classrooms', 'classrooms.id', '=', 'classroom_students.classroom_id')
                        ->where('classroom_students.academic_year_id', $sourceYear->id)
                        ->select('classroom_students.student_id', 'classrooms.name as old_class_name')
                        ->get();

                    $newClassroomsByName = collect($oldToNewClassrooms)->keyBy('name');
                    $newRows = [];
                    $now = now();

                    foreach ($oldPlacements as $op) {
                        $oldName = $op->old_class_name;
                        $nextClassName = null;

                        if (str_starts_with($oldName, 'X ')) {
                            $nextClassName = 'XI ' . substr($oldName, 2);
                        } elseif (str_starts_with($oldName, 'XI ')) {
                            $nextClassName = 'XII ' . substr($oldName, 3);
                        }

                        if ($nextClassName && isset($newClassroomsByName[$nextClassName])) {
                            $targetClass = $newClassroomsByName[$nextClassName];
                            $newRows[] = [
                                'classroom_id'     => $targetClass->id,
                                'student_id'       => $op->student_id,
                                'academic_year_id' => $academicYear->id,
                                'created_at'       => $now,
                                'updated_at'       => $now,
                            ];
                        }
                    }

                    if (!empty($newRows)) {
                        DB::table('classroom_students')->insertOrIgnore($newRows);
                    }
                }

                // D. INPUT DATA SISWA BARU (KELAS 10) saat Kenaikan Kelas Otomatis
                // Mendukung format SISKA (tb_siswa.csv & tb_siswa_detail.csv) dan template CSV standar
                if ($request->hasFile('new_students_file')) {
                    $newStudentsFile = $request->file('new_students_file');
                    $handle = fopen($newStudentsFile->getRealPath(), 'r');
                    [$delimiter, $map] = $this->detectCsvDelimiterAndHeader($handle);

                    $allClassesInNewYear = Classroom::where('academic_year_id', $academicYear->id)->get()->keyBy('name');
                    $newStudentPlacements = [];
                    $now = now();

                    while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
                        if (empty($row)) continue;

                        $nis = isset($map['nis']) ? trim($row[$map['nis']] ?? '') : trim($row[0] ?? '');
                        if (empty($nis)) continue;

                        $name = isset($map['nama']) ? trim($row[$map['nama']] ?? '') : (isset($map['name']) ? trim($row[$map['name']] ?? '') : (isset($row[1]) ? trim($row[1]) : 'Siswa Baru ' . $nis));
                        $className = isset($map['kodekelas']) ? trim($row[$map['kodekelas']] ?? '') : (isset($map['kelas']) ? trim($row[$map['kelas']] ?? '') : (isset($row[2]) ? trim($row[2]) : 'X A'));
                        $genderRaw = isset($map['jeniskelamin']) ? trim($row[$map['jeniskelamin']] ?? '') : (isset($map['gender']) ? trim($row[$map['gender']] ?? '') : (isset($row[3]) ? trim($row[3]) : 'L'));
                        $gender = in_array(strtoupper($genderRaw), ['L', 'P']) ? strtoupper($genderRaw) : 'L';

                        // Cegah pendobelan siswa dengan firstOrCreate berdasarkan NIS
                        $student = Student::firstOrCreate(
                            ['nis' => $nis],
                            ['name' => $name, 'gender' => $gender, 'is_active' => true]
                        );

                        // Ambil atau buat rombel kelas X
                        if (!isset($allClassesInNewYear[$className])) {
                            $levelId = $classLevels->get('X')?->id ?? 1;
                            $createdClass = Classroom::firstOrCreate([
                                'name'             => $className,
                                'academic_year_id' => $academicYear->id,
                            ], [
                                'class_level_id'   => $levelId,
                            ]);
                            $allClassesInNewYear[$className] = $createdClass;
                        }

                        $targetClass = $allClassesInNewYear[$className];

                        $newStudentPlacements[] = [
                            'classroom_id'     => $targetClass->id,
                            'student_id'       => $student->id,
                            'academic_year_id' => $academicYear->id,
                            'created_at'       => $now,
                            'updated_at'       => $now,
                        ];
                    }
                    fclose($handle);

                    if (!empty($newStudentPlacements)) {
                        DB::table('classroom_students')->insertOrIgnore($newStudentPlacements);
                    }
                }

                // E. IMPORT TAMBAHAN GURU BARU (Mendukung format SISKA tb_guru.csv & tb_mapel.csv)
                if ($request->boolean('has_new_teachers') && $request->hasFile('new_teachers_file')) {
                    $guruRole = Role::firstOrCreate(['name' => 'guru'], ['display_name' => 'Guru', 'type' => 'main']);
                    $teacherFile = $request->file('new_teachers_file');
                    $handle = fopen($teacherFile->getRealPath(), 'r');
                    [$delimiter, $map] = $this->detectCsvDelimiterAndHeader($handle);

                    $allClassesInNewYear = Classroom::where('academic_year_id', $academicYear->id)->get()->keyBy('name');

                    while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
                        if (empty($row)) continue;

                        $nip = isset($map['nip']) ? trim($row[$map['nip']] ?? '') : (isset($map['kodeguru']) ? trim($row[$map['kodeguru']] ?? '') : trim($row[0] ?? ''));
                        if (empty($nip)) continue;

                        $name = isset($map['nama']) ? trim($row[$map['nama']] ?? '') : (isset($row[1]) ? trim($row[1]) : 'Guru ' . $nip);
                        $email = isset($map['email']) && trim($row[$map['email']] ?? '') !== '' ? trim($row[$map['email']]) : (strtolower($nip) . '@portal-sekolah.test');
                        $code = isset($map['kode']) ? trim($row[$map['kode']] ?? '') : (isset($map['kodeguru']) ? trim($row[$map['kodeguru']] ?? '') : substr(strtoupper(preg_replace('/[^A-Z]/', '', $name)), 0, 4));
                        $subjectName = isset($map['mapel']) ? trim($row[$map['mapel']] ?? '') : (isset($map['namamapel']) ? trim($row[$map['namamapel']] ?? '') : (isset($row[4]) ? trim($row[4]) : null));
                        $className = isset($map['kelas']) ? trim($row[$map['kelas']] ?? '') : (isset($map['kodekelas']) ? trim($row[$map['kodekelas']] ?? '') : (isset($row[5]) ? trim($row[5]) : null));

                        // Anti-duplikasi Guru: cek via NIP, Email, atau Code
                        $teacher = User::where('nip', $nip)->orWhere('email', $email)->orWhere('code', $code)->first();
                        if (!$teacher) {
                            $teacher = User::create([
                                'nip'       => $nip,
                                'name'      => $name,
                                'email'     => $email,
                                'code'      => $code ?: $nip,
                                'role'      => 'guru',
                                'password'  => Hash::make(\App\Models\Setting::defaultPassword()),
                                'is_active' => true,
                            ]);
                            $teacher->roles()->syncWithoutDetaching([$guruRole->id]);
                        }

                        // Jika ada penugasan mapel & kelas
                        if ($subjectName && $className && isset($allClassesInNewYear[$className])) {
                            $subject = Subject::firstOrCreate(
                                ['name' => $subjectName],
                                ['code' => strtoupper(substr(preg_replace('/[^A-Z]/', '', $subjectName), 0, 4)), 'kkm' => 75.00, 'is_active' => true]
                            );

                            TeacherSubject::firstOrCreate([
                                'user_id'      => $teacher->id,
                                'subject_id'   => $subject->id,
                                'classroom_id' => $allClassesInNewYear[$className]->id,
                                'semester_id'  => $semester1->id,
                            ]);

                            TeacherSubject::firstOrCreate([
                                'user_id'      => $teacher->id,
                                'subject_id'   => $subject->id,
                                'classroom_id' => $allClassesInNewYear[$className]->id,
                                'semester_id'  => $semester2->id,
                            ]);
                        }
                    }
                    fclose($handle);
                }
            } elseif ($validated['import_source'] === 'upload_file' && $request->hasFile('file')) {
                // Upload CSV Master Data Lengkap (Mendukung format SISKA dan CSV biasa)
                $file = $request->file('file');
                $handle = fopen($file->getRealPath(), 'r');
                [$delimiter, $map] = $this->detectCsvDelimiterAndHeader($handle);

                $classroomsCache = [];
                $newRows = [];
                $now = now();

                while (($row = fgetcsv($handle, 0, $delimiter)) !== false) {
                    if (empty($row)) continue;

                    $nis = isset($map['nis']) ? trim($row[$map['nis']] ?? '') : trim($row[0] ?? '');
                    if (empty($nis)) continue;

                    $name = isset($map['nama']) ? trim($row[$map['nama']] ?? '') : (isset($map['name']) ? trim($row[$map['name']] ?? '') : (isset($row[1]) ? trim($row[1]) : 'Siswa ' . $nis));
                    $className = isset($map['kodekelas']) ? trim($row[$map['kodekelas']] ?? '') : (isset($map['kelas']) ? trim($row[$map['kelas']] ?? '') : (isset($row[2]) ? trim($row[2]) : 'X A'));
                    $genderRaw = isset($map['jeniskelamin']) ? trim($row[$map['jeniskelamin']] ?? '') : (isset($map['gender']) ? trim($row[$map['gender']] ?? '') : (isset($row[3]) ? trim($row[3]) : 'L'));
                    $gender = in_array(strtoupper($genderRaw), ['L', 'P']) ? strtoupper($genderRaw) : 'L';

                    // Anti-duplikasi Siswa: firstOrCreate
                    $student = Student::firstOrCreate(
                        ['nis' => $nis],
                        ['name' => $name, 'gender' => $gender, 'is_active' => true]
                    );

                    // Cari / buat kelas pada tahun ajaran ini
                    if (!isset($classroomsCache[$className])) {
                        $levelName = str_starts_with($className, 'XII') ? 'XII' : (str_starts_with($className, 'XI') ? 'XI' : 'X');
                        $levelId = $classLevels->get($levelName)?->id ?? 1;

                        $classroomsCache[$className] = Classroom::firstOrCreate([
                            'name'             => $className,
                            'academic_year_id' => $academicYear->id,
                        ], [
                            'class_level_id'   => $levelId,
                        ]);
                    }

                    $classObj = $classroomsCache[$className];

                    $newRows[] = [
                        'classroom_id'     => $classObj->id,
                        'student_id'       => $student->id,
                        'academic_year_id' => $academicYear->id,
                        'created_at'       => $now,
                        'updated_at'       => $now,
                    ];
                }
                fclose($handle);

                if (!empty($newRows)) {
                    DB::table('classroom_students')->insertOrIgnore($newRows);
                }
            } else {
                // Inisialisasi rombel standar 27 kelas (X A-I, XI A-I, XII A-I)
                $letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
                foreach (['X', 'XI', 'XII'] as $lvlName) {
                    $lvlId = $classLevels->get($lvlName)?->id ?? 1;
                    foreach ($letters as $letter) {
                        Classroom::create([
                            'name'             => "{$lvlName} {$letter}",
                            'class_level_id'   => $lvlId,
                            'academic_year_id' => $academicYear->id,
                        ]);
                    }
                }
            }

            // Jika admin memilih untuk langsung menjadikan periode ini aktif (On-Going)
            if ($request->boolean('set_as_active')) {
                AcademicYear::query()->update(['is_active' => false]);
                $academicYear->update(['is_active' => true]);
            }
        });

        return back()->with('success', "Periode Akademik {$validated['name']} berhasil dibuat dan master datanya telah selesai diproses tanpa pendobelan data.");
    }

    /**
     * Hapus periode akademik yang tidak sedang aktif beserta seluruh relasinya.
     */
    public function destroy(AcademicYear $academicYear): RedirectResponse
    {
        if ($academicYear->is_active) {
            return back()->withErrors([
                'error' => "Periode akademik {$academicYear->name} sedang aktif (On-Going) dan tidak dapat dihapus. Silakan tentukan periode lain sebagai periode aktif terlebih dahulu.",
            ]);
        }

        DB::transaction(function () use ($academicYear) {
            // Hapus data penempatan siswa di kelas pada periode ini
            DB::table('classroom_students')->where('academic_year_id', $academicYear->id)->delete();

            // Hapus penugasan guru pada semester di periode ini
            $semesterIds = $academicYear->semesters()->pluck('id');
            TeacherSubject::whereIn('semester_id', $semesterIds)->delete();

            // Hapus kelas rombel pada periode ini
            Classroom::where('academic_year_id', $academicYear->id)->delete();

            // Hapus semester dan tahun ajaran
            $academicYear->semesters()->delete();
            $academicYear->delete();
        });

        return back()->with('success', "Periode akademik {$academicYear->name} dan seluruh master datanya berhasil dihapus.");
    }

    /**
     * Unduh template file CSV master data lengkap.
     */
    public function downloadTemplate(): StreamedResponse
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_import_master_data.csv"',
        ];

        return response()->stream(function () {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['nis', 'nama', 'kelas', 'gender']);
            fputcsv($handle, ['22-0001', 'Ahmad Fadillah', 'X A', 'L']);
            fputcsv($handle, ['22-0002', 'Bunga Citra Lestari', 'X A', 'P']);
            fputcsv($handle, ['22-0003', 'Calvin Pratama', 'X B', 'L']);
            fputcsv($handle, ['22-0004', 'Dinda Ayu Putri', 'X B', 'P']);
            fclose($handle);
        }, 200, $headers);
    }

    /**
     * Unduh template file CSV khusus siswa baru (Kelas 10).
     */
    public function templateSiswaBaru(): StreamedResponse
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_siswa_baru_kelas_10.csv"',
        ];

        return response()->stream(function () {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['nis', 'nama', 'kelas', 'gender']);
            fputcsv($handle, ['22-5001', 'Aditya Pratama', 'X A', 'L']);
            fputcsv($handle, ['22-5002', 'Bella Anggraini', 'X A', 'P']);
            fputcsv($handle, ['22-5003', 'Candra Wijaya', 'X B', 'L']);
            fputcsv($handle, ['22-5004', 'Dwi Lestari', 'X B', 'P']);
            fclose($handle);
        }, 200, $headers);
    }

    /**
     * Unduh template file CSV khusus guru baru.
     */
    public function templateGuruBaru(): StreamedResponse
    {
        $headers = [
            'Content-Type'        => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_guru_baru.csv"',
        ];

        return response()->stream(function () {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['nip', 'nama', 'email', 'kode', 'mapel', 'kelas']);
            fputcsv($handle, ['198501012010011001', 'Drs. Hendra Gunawan', 'hendra@sekolah.id', 'HG', 'Matematika Wajib', 'X A']);
            fputcsv($handle, ['199002022015022002', 'Nurul Hidayati S.Pd', 'nurul@sekolah.id', 'NH', 'Fisika', 'X A']);
            fputcsv($handle, ['199203032018031003', 'Rian Hidayat M.Pd', 'rian@sekolah.id', 'RH', 'Bahasa Indonesia', 'X B']);
            fclose($handle);
        }, 200, $headers);
    }

    /**
     * Deteksi otomatis pemisah (delimiter ';' format SISKA atau ',' format CSV standar) dan pemetaan kolom header.
     */
    private function detectCsvDelimiterAndHeader($handle): array
    {
        $firstLine = fgets($handle);
        $delimiter = str_contains($firstLine, ';') ? ';' : ',';
        rewind($handle);

        $header = fgetcsv($handle, 0, $delimiter);
        $map = [];
        if (is_array($header)) {
            foreach ($header as $idx => $col) {
                $clean = strtolower(trim(preg_replace('/[^a-zA-Z0-9]/', '', (string) $col)));
                $map[$clean] = $idx;
            }
        }
        return [$delimiter, $map];
    }
}
