<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class EnrollmentController extends Controller
{
    /**
     * Daftar anggota kelas dan kandidat siswa yang belum masuk kelas pada tahun ajaran yang sama.
     */
    public function index(Classroom $classroom): JsonResponse
    {
        $members = Enrollment::where('classroom_id', $classroom->id)
            ->where('academic_year_id', $classroom->academic_year_id)
            ->where('current_flag', 1)
            ->with('student:id,nis,nisn,name,gender,status')
            ->get()
            ->map(fn (Enrollment $en) => [
                'enrollment_id' => $en->id,
                'student_id'    => $en->student_id,
                'nis'           => $en->student?->nis ?? '-',
                'nisn'          => $en->student?->nisn ?? '-',
                'name'          => $en->student?->name ?? '-',
                'gender'        => $en->student?->gender ?? '-',
                'status'        => $en->status,
            ])
            ->sortBy('name')
            ->values();

        $enrolledStudentIds = Enrollment::where('academic_year_id', $classroom->academic_year_id)
            ->where('current_flag', 1)
            ->pluck('student_id');

        $availableStudents = Student::where('is_active', true)
            ->whereNotIn('id', $enrolledStudentIds)
            ->orderBy('name')
            ->get(['id', 'nis', 'nisn', 'name', 'gender']);

        return response()->json([
            'classroom' => [
                'id'               => $classroom->id,
                'name'             => $classroom->name,
                'academic_year_id' => $classroom->academic_year_id,
            ],
            'members'            => $members,
            'available_students' => $availableStudents,
        ]);
    }

    /**
     * Tambahkan satu atau banyak siswa ke dalam kelas pada tahun ajaran kelas tersebut.
     * Menolak siswa yang sudah memiliki kelas aktif pada tahun ajaran yang sama.
     */
    public function store(Request $request, Classroom $classroom): RedirectResponse
    {
        $data = $request->validate([
            'student_ids'   => ['required', 'array', 'min:1'],
            'student_ids.*' => ['required', 'integer', Rule::exists('students', 'id')->where('is_active', true)],
        ], [
            'student_ids.*.exists' => 'Siswa yang sudah berhenti/pindah tidak dapat dimasukkan ke dalam kelas.',
        ]);

        $studentIds = array_values(array_unique(array_map('intval', $data['student_ids'])));

        // Cek apakah ada siswa yang sudah aktif di kelas lain pada tahun ajaran yang sama
        $conflicts = Enrollment::where('academic_year_id', $classroom->academic_year_id)
            ->whereIn('student_id', $studentIds)
            ->where('current_flag', 1)
            ->with(['student:id,name,nis', 'classroom:id,name'])
            ->get();

        if ($conflicts->isNotEmpty()) {
            $conflictNames = $conflicts->map(function (Enrollment $en) {
                $sName = $en->student?->name ?? "ID {$en->student_id}";
                $cName = $en->classroom?->name ?? "Kelas ID {$en->classroom_id}";
                return "{$sName} (sudah di Kelas {$cName})";
            })->implode(', ');

            throw ValidationException::withMessages([
                'student_ids' => "Siswa berikut sudah terdaftar aktif di kelas pada tahun ajaran ini: {$conflictNames}.",
            ]);
        }

        $today = now()->toDateString();

        DB::transaction(function () use ($studentIds, $classroom, $today) {
            foreach ($studentIds as $studentId) {
                Enrollment::create([
                    'classroom_id'     => $classroom->id,
                    'student_id'       => $studentId,
                    'academic_year_id' => $classroom->academic_year_id,
                    'status'           => Enrollment::STATUS_AKTIF,
                    'start_date'       => $today,
                    'current_flag'     => 1,
                ]);
            }
        });

        $studentNames = Student::whereIn('id', $studentIds)->pluck('name')->values()->all();

        AuditLog::record('enroll_students_to_classroom', $classroom, null, [
            'classroom_name' => $classroom->name,
            'student_count'  => count($studentIds),
            'student_names'  => $studentNames,
        ]);

        return back()->with('success', count($studentIds) . " siswa berhasil ditambahkan ke Kelas {$classroom->name}.");
    }

    /**
     * Keluarkan siswa dari anggota kelas.
     */
    public function destroy(Enrollment $enrollment): RedirectResponse
    {
        $studentName = $enrollment->student?->name ?? 'Siswa';
        $classroomName = $enrollment->classroom?->name ?? 'Kelas';
        $oldValues = $enrollment->only(['id', 'classroom_id', 'student_id', 'academic_year_id']);

        $enrollment->delete();

        AuditLog::record('remove_student_from_classroom', Enrollment::class, $oldValues, null);

        return back()->with('success', "{$studentName} berhasil dikeluarkan dari Kelas {$classroomName}.");
    }
}

