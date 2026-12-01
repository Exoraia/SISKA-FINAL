<?php

namespace Database\Seeders;

use App\Models\Achievement;
use App\Models\AttitudeAssessment;
use App\Models\Classroom;
use App\Models\Grade;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\TeacherSubject;
use App\Models\User;
use App\Models\Violation;
use App\Models\ViolationType;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Data contoh untuk akun Guru Mapel & Wali Kelas:
 * penugasan mengajar, nilai, penilaian sikap, prestasi, dan pelanggaran.
 * Aman dijalankan berulang (idempoten).
 */
class GuruMapelSeeder extends Seeder
{
    public function run(): void
    {
        $semester = Semester::active();
        if (!$semester) {
            $this->command?->warn('Semester aktif tidak ditemukan, GuruMapelSeeder dilewati.');
            return;
        }

        $plans = [
            'gurumapel@portal-sekolah.test' => [
                'subjects' => ['Matematika', 'Fisika'],
                'classes' => ['X A', 'X B', 'XI A', 'XII A'],
            ],
            'walikelas@portal-sekolah.test' => [
                'subjects' => ['Bahasa Inggris'],
                'classes' => ['X A', 'XI A'],
            ],
        ];

        foreach ($plans as $email => $plan) {
            $user = User::where('email', $email)->first();
            if (!$user) {
                continue;
            }

            $subjects = collect($plan['subjects'])
                ->map(fn ($n) => Subject::where('name', 'like', "%{$n}%")->first())
                ->filter();
            if ($subjects->isEmpty()) {
                $subjects = Subject::orderBy('id')->limit(count($plan['subjects']))->get();
            }

            $classrooms = Classroom::whereIn('name', $plan['classes'])->get();
            if ($classrooms->isEmpty()) {
                $classrooms = Classroom::orderBy('id')->limit(2)->get();
            }

            foreach ($subjects as $subject) {
                foreach ($classrooms as $classroom) {
                    TeacherSubject::firstOrCreate([
                        'user_id' => $user->id,
                        'subject_id' => $subject->id,
                        'classroom_id' => $classroom->id,
                        'semester_id' => $semester->id,
                    ]);
                }
            }

            $this->seedAssessments($user, $semester);
        }

        $this->seedDisciplineAndAchievements(User::where('email', 'gurumapel@portal-sekolah.test')->first(), $semester);
    }

    private function seedAssessments(User $user, Semester $semester): void
    {
        $assignments = TeacherSubject::where('user_id', $user->id)->where('semester_id', $semester->id)->get();

        foreach ($assignments as $ts) {
            if (Grade::where('teacher_id', $user->id)->where('subject_id', $ts->subject_id)->where('classroom_id', $ts->classroom_id)->exists()) {
                continue;
            }

            $studentIds = DB::table('classroom_students')->where('classroom_id', $ts->classroom_id)->pluck('student_id');

            $tests = [
                ['tugas', 'Tugas 1', '2021-08-10'],
                ['uh', 'UH 1', '2021-08-31'],
                ['pts', 'PTS', '2021-10-05'],
            ];

            foreach ($studentIds as $sid) {
                foreach ($tests as $i => [$type, $label, $date]) {
                    // Skor deterministik 55-98 agar sebagian siswa di bawah KKM
                    $score = 55 + (($sid * 7 + $ts->id * 13 + $i * 11) % 44);
                    Grade::create([
                        'student_id' => $sid,
                        'subject_id' => $ts->subject_id,
                        'classroom_id' => $ts->classroom_id,
                        'semester_id' => $semester->id,
                        'teacher_id' => $user->id,
                        'type' => $type,
                        'label' => $label,
                        'score' => $score,
                        'max_score' => 100,
                        'date' => $date,
                    ]);
                }

                AttitudeAssessment::create([
                    'student_id' => $sid,
                    'subject_id' => $ts->subject_id,
                    'classroom_id' => $ts->classroom_id,
                    'semester_id' => $semester->id,
                    'teacher_id' => $user->id,
                    'aspect' => 'disiplin',
                    'score' => 2 + (($sid + $ts->id) % 3),
                    'date' => '2021-09-01',
                ]);
            }
        }
    }

    private function seedDisciplineAndAchievements(?User $user, Semester $semester): void
    {
        if (!$user || Achievement::where('recorded_by', $user->id)->exists()) {
            return;
        }

        $ts = TeacherSubject::where('user_id', $user->id)->where('semester_id', $semester->id)->first();
        if (!$ts) {
            return;
        }

        $studentIds = DB::table('classroom_students')->where('classroom_id', $ts->classroom_id)->limit(6)->pluck('student_id')->values();
        if ($studentIds->count() < 6) {
            return;
        }

        $achievements = [
            ['Olimpiade Sains Nasional - Matematika', 'akademik', 'nasional', 'Juara 2', '2021-09-14'],
            ['Lomba Basket Antar SMA', 'non_akademik', 'kota', 'Juara 1', '2021-10-02'],
            ['Festival Paduan Suara', 'ekstrakurikuler', 'provinsi', 'Finalis', '2021-11-08'],
        ];
        foreach ($achievements as $i => [$title, $cat, $level, $rank, $date]) {
            Achievement::create([
                'student_id' => $studentIds[$i], 'title' => $title, 'category' => $cat, 'level' => $level,
                'rank' => $rank, 'date' => $date, 'semester_id' => $semester->id,
                'recorded_by' => $user->id, 'supervisor_id' => $user->id,
                'description' => 'Data contoh dari seeder.',
            ]);
        }

        $types = ViolationType::where('is_active', true)->orderBy('id')->limit(3)->get();
        foreach ($types as $i => $type) {
            Violation::create([
                'student_id' => $studentIds[3 + $i], 'violation_type_id' => $type->id,
                'semester_id' => $semester->id, 'reported_by' => $user->id,
                'date' => '2021-09-' . sprintf('%02d', 6 + $i * 4),
                'description' => 'Data contoh dari seeder.',
            ]);
        }
    }
}
