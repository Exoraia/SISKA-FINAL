<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\ClassLevel;
use App\Models\Classroom;
use App\Models\Role;
use App\Models\Semester;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use App\Models\ViolationType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CsvDataSeeder extends Seeder
{
    public function run(): void
    {
        $dataPath = database_path('data');
        if (!is_dir($dataPath)) {
            $this->command->error("Directory {$dataPath} not found!");
            return;
        }

        $this->command->info("Starting CSV data import...");

        // === 1. Tahun Ajaran & Semester ===
        $academicYear = AcademicYear::firstOrCreate(
            ['name' => '2021/2022'],
            [
                'start_date' => '2021-07-01',
                'end_date' => '2022-06-30',
                'is_active' => true,
            ]
        );

        $semester1 = Semester::firstOrCreate(
            ['academic_year_id' => $academicYear->id, 'semester_number' => 1],
            [
                'name' => 'Ganjil',
                'start_date' => '2021-07-01',
                'end_date' => '2021-12-31',
                'is_active' => true,
            ]
        );

        $semester2 = Semester::firstOrCreate(
            ['academic_year_id' => $academicYear->id, 'semester_number' => 2],
            [
                'name' => 'Genap',
                'start_date' => '2022-01-01',
                'end_date' => '2022-06-30',
                'is_active' => false,
            ]
        );

        $levels = [
            'X' => ClassLevel::where('name', 'X')->first()?->id ?? 1,
            'XI' => ClassLevel::where('name', 'XI')->first()?->id ?? 2,
            'XII' => ClassLevel::where('name', 'XII')->first()?->id ?? 3,
        ];

        $roleGuru = Role::where('name', 'guru')->first();
        $roleGuruMapel = Role::where('name', 'guru_mapel')->first();
        $roleWaliKelas = Role::where('name', 'wali_kelas')->first();
        $roleGuruPiket = Role::where('name', 'guru_piket')->first();

        // === 2. Import Guru (tb_guru.csv) ===
        $guruFile = $dataPath . '/tb_guru.csv';
        if (file_exists($guruFile)) {
            $lines = file($guruFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $count = 0;

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 2) continue;

                $kodeGuru = trim($cols[0]);
                $nama = trim($cols[1]);
                $email = strtolower($kodeGuru) . '@portal-sekolah.test';

                $user = User::updateOrCreate(
                    ['code' => $kodeGuru],
                    [
                        'name' => $nama,
                        'email' => $email,
                        'nip' => $kodeGuru,
                        'role' => 'guru',
                        'password' => Hash::make('password'),
                        'is_active' => true,
                        'email_verified_at' => now(),
                    ]
                );

                if ($roleGuru) {
                    DB::table('role_user')->insertOrIgnore(['user_id' => $user->id, 'role_id' => $roleGuru->id]);
                }
                if ($roleGuruMapel) {
                    DB::table('role_user')->insertOrIgnore(['user_id' => $user->id, 'role_id' => $roleGuruMapel->id]);
                }
                if ($roleGuruPiket) {
                    DB::table('role_user')->insertOrIgnore(['user_id' => $user->id, 'role_id' => $roleGuruPiket->id]);
                }

                $count++;
            }
            $this->command->info("Imported {$count} teachers from tb_guru.csv");
        }

        // === 3. Import Kelas & Wali Kelas (tb_walikelas.csv) ===
        $walikelasFile = $dataPath . '/tb_walikelas.csv';
        if (file_exists($walikelasFile)) {
            $lines = file($walikelasFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $count = 0;

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 3) continue;

                $kodeGuru = trim($cols[1]);
                $kodeKelas = trim($cols[2]);

                // Tentukan jenjang (X, XI, XII)
                $levelId = $levels['X'];
                if (str_starts_with($kodeKelas, 'XII')) {
                    $levelId = $levels['XII'];
                } elseif (str_starts_with($kodeKelas, 'XI')) {
                    $levelId = $levels['XI'];
                }

                $homeroomTeacher = !empty($kodeGuru) ? User::where('code', $kodeGuru)->first() : null;

                $classroom = Classroom::updateOrCreate(
                    [
                        'name' => $kodeKelas,
                        'academic_year_id' => $academicYear->id,
                    ],
                    [
                        'class_level_id' => $levelId,
                        'homeroom_teacher_id' => $homeroomTeacher?->id,
                    ]
                );

                // Tambahkan role wali_kelas ke guru tersebut
                if ($homeroomTeacher && $roleWaliKelas) {
                    DB::table('role_user')->insertOrIgnore([
                        'user_id' => $homeroomTeacher->id,
                        'role_id' => $roleWaliKelas->id,
                    ]);
                }

                $count++;
            }
            $this->command->info("Imported {$count} classrooms and homeroom teachers from tb_walikelas.csv");
        }

        // === 4. Import Siswa (tb_siswa.csv) ===
        $siswaFile = $dataPath . '/tb_siswa.csv';
        if (file_exists($siswaFile)) {
            $lines = file($siswaFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $count = 0;

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 3) continue;

                $nis = trim($cols[0]);
                $nama = trim($cols[1]);
                $jk = strtoupper(trim($cols[2]));
                $gender = ($jk === 'P') ? 'P' : 'L';

                Student::updateOrCreate(
                    ['nis' => $nis],
                    [
                        'name' => $nama,
                        'gender' => $gender,
                        'is_active' => true,
                    ]
                );
                $count++;
            }
            $this->command->info("Imported {$count} students from tb_siswa.csv");
        }

        // === 5. Import Penempatan Kelas Siswa (tb_siswa_detail.csv) ===
        $detailFile = $dataPath . '/tb_siswa_detail.csv';
        if (file_exists($detailFile)) {
            $lines = file($detailFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $count = 0;

            // Cache classrooms and students for performance
            $allClassrooms = Classroom::where('academic_year_id', $academicYear->id)->pluck('id', 'name')->toArray();
            $allStudents = Student::pluck('id', 'nis')->toArray();

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 2) continue;

                $nis = trim($cols[0]);
                $kodeKelas = trim($cols[1]);

                if (isset($allStudents[$nis]) && isset($allClassrooms[$kodeKelas])) {
                    DB::table('classroom_students')->updateOrInsert(
                        [
                            'student_id' => $allStudents[$nis],
                            'academic_year_id' => $academicYear->id,
                            'current_flag' => 1,
                        ],
                        [
                            'classroom_id' => $allClassrooms[$kodeKelas],
                            'status' => 'aktif',
                            'start_date' => $academicYear->start_date,
                            'end_date' => null,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]
                    );
                    $count++;
                }
            }
            $this->command->info("Assigned {$count} students to their respective classrooms");
        }

        // === 6. Import Mata Pelajaran & Plotting Mengajar (tb_mapel.csv) ===
        $mapelFile = $dataPath . '/tb_mapel.csv';
        if (file_exists($mapelFile)) {
            $lines = file($mapelFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $subjectCount = 0;
            $assignmentCount = 0;

            $allTeachers = User::pluck('id', 'code')->toArray();
            $allClassrooms = Classroom::where('academic_year_id', $academicYear->id)->pluck('id', 'name')->toArray();

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 4) continue;

                $kodeMapelLengkap = trim($cols[0]); // misal: PAK-10D
                $namaMapel = trim($cols[1]);        // misal: Pendidikan Agama dan Budi Pekerti
                $kodeGuru = trim($cols[2]);         // misal: GURU30
                $kodeKelas = trim($cols[3]);        // misal: X D

                // Buat kode mapel bersih dari prefix
                $parts = explode('-', $kodeMapelLengkap);
                $codeSingkat = trim($parts[0]);

                $subject = Subject::firstOrCreate(
                    ['name' => $namaMapel],
                    [
                        'code' => $codeSingkat,
                        'kkm' => 75.00,
                        'is_active' => true,
                    ]
                );
                $subjectCount++;

                // Plotting guru mengajar di kelas (teacher_subjects)
                if (isset($allTeachers[$kodeGuru]) && isset($allClassrooms[$kodeKelas])) {
                    DB::table('teacher_subjects')->updateOrInsert(
                        [
                            'classroom_id' => $allClassrooms[$kodeKelas],
                            'subject_id' => $subject->id,
                            'semester_id' => $semester1->id,
                        ],
                        [
                            'user_id' => $allTeachers[$kodeGuru],
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]
                    );
                    $assignmentCount++;
                }
            }
            $this->command->info("Imported subjects and created {$assignmentCount} teacher-classroom assignments");
        }

        // === 7. Import Tata Tertib & Pelanggaran (tb_pelanggaran.csv) ===
        $pelanggaranFile = $dataPath . '/tb_pelanggaran.csv';
        if (file_exists($pelanggaranFile)) {
            $lines = file($pelanggaranFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
            $header = null;
            $count = 0;

            foreach ($lines as $line) {
                $cols = str_getcsv(trim($line), ';');
                if (!$header) {
                    $header = array_map('trim', $cols);
                    continue;
                }
                if (count($cols) < 4) continue;

                $kode = trim($cols[0]);
                $jenis = trim($cols[1]);
                $nama = trim($cols[2]);
                $skor = (int) trim($cols[3]);
                $masaBerlaku = ViolationType::resolveValidityPeriod($skor);
                $aspek = isset($cols[5]) && trim($cols[5]) !== '' ? trim($cols[5]) : 'disiplin';

                $category = 'ringan';
                if ($skor >= 50) {
                    $category = 'berat';
                } elseif ($skor >= 15) {
                    $category = 'sedang';
                }

                $masaLabel = $masaBerlaku === '1_tahun' ? 'Berlaku 12 Bulan (1 Tahun)' : 'Berlaku 1 Semester';

                ViolationType::updateOrCreate(
                    ['name' => $nama],
                    [
                        'category' => $category,
                        'aspect' => $aspek,
                        'validity_period' => $masaBerlaku,
                        'score' => $skor,
                        'description' => "Kategori {$jenis} ({$kode}) - {$masaLabel}",
                        'is_active' => true,
                    ]
                );
                $count++;
            }
            $this->command->info("Imported {$count} violation types from tb_pelanggaran.csv");
        }

        // === 8. Seed Aturan Bobot Nilai Semester (semester_grading_rules) ===
        if (DB::getSchemaBuilder()->hasTable('assessment_types') && DB::getSchemaBuilder()->hasTable('semester_grading_rules')) {
            $types = DB::table('assessment_types')->get(['id', 'code', 'default_weight']);
            foreach ([$semester1, $semester2] as $sem) {
                foreach ($types as $t) {
                    DB::table('semester_grading_rules')->updateOrInsert(
                        [
                            'semester_id' => $sem->id,
                            'assessment_type_id' => $t->id,
                        ],
                        [
                            'weight' => $t->default_weight,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]
                    );
                }
            }
        }

        $this->command->info("CSV data import completed successfully!");
    }
}
