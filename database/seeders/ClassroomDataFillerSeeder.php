<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Semester;
use App\Models\Student;
use App\Models\TeacherSubject;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ClassroomDataFillerSeeder extends Seeder
{
    /**
     * Memastikan setiap kelas di portal memiliki daftar siswa dan guru mapel yang lengkap,
     * sehingga semua kelas (termasuk X A, X B, X C, dll.) siap digunakan untuk uji coba absensi.
     */
    public function run(): void
    {
        $academicYear = AcademicYear::first() ?? AcademicYear::create([
            'name' => '2021/2022',
            'start_date' => '2021-07-01',
            'end_date' => '2022-06-30',
            'is_active' => true,
        ]);

        $semester = Semester::where('is_active', true)->first() ?? Semester::first();

        // Template nama siswa khas SMAK Immanuel Pontianak
        $firstNamesL = [
            'Adrian', 'Alexander', 'Alvin', 'Bryan', 'Christian', 'Daniel', 'Darren',
            'David', 'Edward', 'Eric', 'Felix', 'Gabriel', 'Hans', 'Jason', 'Jonathan',
            'Justin', 'Kelvin', 'Kenji', 'Kevin', 'Leonard', 'Lucas', 'Matthew',
            'Michael', 'Nathan', 'Nicholas', 'Patrick', 'Raymond', 'Richard', 'Ryan',
            'Samuel', 'Steven', 'Timothy', 'Victor', 'Vincent', 'William', 'Wilson'
        ];

        $firstNamesP = [
            'Angelina', 'Audrey', 'Brenda', 'Catherine', 'Chelsea', 'Chloe', 'Cindy',
            'Clarissa', 'Cynthia', 'Elaine', 'Emily', 'Evelyn', 'Felicia', 'Fiona',
            'Grace', 'Helena', 'Irene', 'Jacqueline', 'Janice', 'Jessica', 'Karen',
            'Kelly', 'Laura', 'Michelle', 'Natasha', 'Nicole', 'Patricia', 'Rachel',
            'Rebecca', 'Sharon', 'Sherly', 'Stephanie', 'Tiffany', 'Valerie', 'Vanessa', 'Vania'
        ];

        $lastNames = [
            'Chen', 'Chandra', 'Darsono', 'Gunawan', 'Halim', 'Hartono', 'Hidayat',
            'Kurniawan', 'Kusuma', 'Lay', 'Lie', 'Lim', 'Nathanael', 'Ong', 'Pratama',
            'Putra', 'Santoso', 'Saputra', 'Setiawan', 'Siahaan', 'Simanjuntak', 'Siregar',
            'Sitorus', 'Sugiharto', 'Surya', 'Sutanto', 'Tan', 'Tandiono', 'Tanjung',
            'Utomo', 'Widjaja', 'Wijaya', 'Wong', 'Yap'
        ];

        // Referensi template guru mapel dari kelas yang sudah ada di SISKA
        $refTS = [
            'X' => Classroom::where('name', 'X D')->first(),
            'XI' => Classroom::where('name', 'XI E')->first(),
            'XII' => Classroom::where('name', 'XII D')->first(),
        ];

        $classrooms = Classroom::orderBy('id')->get();
        $baseNisNumber = 5000;

        foreach ($classrooms as $classroom) {
            $currentStudentsCount = DB::table('classroom_students')
                ->where('classroom_id', $classroom->id)
                ->count();

            // 1. Lengkapi siswa jika kelas masih kosong atau kurang dari 25 siswa
            if ($currentStudentsCount < 25) {
                $level = 'X';
                if (str_starts_with($classroom->name, 'XII')) {
                    $level = 'XII';
                } elseif (str_starts_with($classroom->name, 'XI')) {
                    $level = 'XI';
                }

                $needed = 34 - $currentStudentsCount;
                $this->command->info("Menambahkan {$needed} siswa ke kelas {$classroom->name}...");

                for ($i = 1; $i <= $needed; $i++) {
                    $isMale = ($i % 2 === 1);
                    $first = $isMale ? $firstNamesL[($i + $classroom->id) % count($firstNamesL)]
                                     : $firstNamesP[($i + $classroom->id) % count($firstNamesP)];
                    $last = $lastNames[($i * 3 + $classroom->id) % count($lastNames)];
                    $fullName = "{$first} {$last}";

                    $nis = sprintf("21-%04d", ++$baseNisNumber);
                    while (Student::where('nis', $nis)->exists()) {
                        $nis = sprintf("21-%04d", ++$baseNisNumber);
                    }

                    $student = Student::create([
                        'nis' => $nis,
                        'name' => $fullName,
                        'gender' => $isMale ? 'L' : 'P',
                        'is_active' => true,
                    ]);

                    DB::table('classroom_students')->insertOrIgnore([
                        'classroom_id' => $classroom->id,
                        'student_id' => $student->id,
                        'academic_year_id' => $academicYear->id,
                        'status' => 'aktif',
                        'start_date' => $academicYear->start_date,
                        'end_date' => null,
                        'current_flag' => 1,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ]);
                }
            }

            // 2. Lengkapi Guru Mapel (teacher_subjects) jika kelas belum memiliki mapel
            $currentTSCount = DB::table('teacher_subjects')
                ->where('classroom_id', $classroom->id)
                ->count();

            if ($currentTSCount === 0 && $semester) {
                $level = 'X';
                if (str_starts_with($classroom->name, 'XII')) {
                    $level = 'XII';
                } elseif (str_starts_with($classroom->name, 'XI')) {
                    $level = 'XI';
                }

                $refClass = $refTS[$level];
                if ($refClass) {
                    $existingAssignments = TeacherSubject::where('classroom_id', $refClass->id)->get();
                    $inserted = 0;
                    foreach ($existingAssignments as $assignment) {
                        TeacherSubject::firstOrCreate([
                            'user_id' => $assignment->user_id,
                            'subject_id' => $assignment->subject_id,
                            'classroom_id' => $classroom->id,
                            'semester_id' => $semester->id,
                        ]);
                        $inserted++;
                    }
                    $this->command->info("Menyalin {$inserted} penugasan guru mapel ke kelas {$classroom->name}.");
                }
            }
        }

        $this->command->info("Data siswa dan guru mapel seluruh kelas berhasil diperbarui!");
    }
}
