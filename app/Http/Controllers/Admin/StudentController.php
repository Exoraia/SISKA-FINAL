<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Enrollment;
use App\Models\Student;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    /**
     * Tambah data master siswa baru (opsional langsung ditempatkan ke kelas).
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'nis'          => ['required', 'string', 'max:30', Rule::unique('students', 'nis')],
            'nisn'         => ['nullable', 'string', 'max:30'],
            'name'         => ['required', 'string', 'max:120'],
            'gender'       => ['required', Rule::in(['L', 'P'])],
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
        ]);

        $student = DB::transaction(function () use ($data) {
            $created = Student::create([
                'nis'       => trim($data['nis']),
                'nisn'      => !empty($data['nisn']) ? trim($data['nisn']) : null,
                'name'      => trim($data['name']),
                'gender'    => $data['gender'],
                'status'    => 'aktif',
                'is_active' => true,
            ]);

            if (!empty($data['classroom_id'])) {
                $classroom = Classroom::find((int) $data['classroom_id']);
                if ($classroom) {
                    Enrollment::create([
                        'classroom_id'     => $classroom->id,
                        'student_id'       => $created->id,
                        'academic_year_id' => $classroom->academic_year_id,
                        'status'           => Enrollment::STATUS_AKTIF,
                        'start_date'       => now()->toDateString(),
                        'current_flag'     => 1,
                    ]);
                }
            }

            return $created;
        });

        AuditLog::record('create_student', $student, null, [
            'nis'          => $student->nis,
            'name'         => $student->name,
            'gender'       => $student->gender,
            'classroom_id' => $data['classroom_id'] ?? null,
        ]);

        return back()->with('success', "Siswa {$student->name} ({$student->nis}) berhasil ditambahkan.");
    }

    /**
     * Perbarui data pokok siswa.
     */
    public function update(Request $request, Student $siswa): RedirectResponse
    {
        $data = $request->validate([
            'nis'       => ['required', 'string', 'max:30', Rule::unique('students', 'nis')->ignore($siswa->id)],
            'nisn'      => ['nullable', 'string', 'max:30'],
            'name'      => ['required', 'string', 'max:120'],
            'gender'    => ['required', Rule::in(['L', 'P'])],
            'status'    => ['nullable', Rule::in(Enrollment::STATUSES)],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $oldValues = $siswa->only(['nis', 'nisn', 'name', 'gender', 'status', 'is_active']);

        $siswa->update([
            'nis'       => trim($data['nis']),
            'nisn'      => !empty($data['nisn']) ? trim($data['nisn']) : null,
            'name'      => trim($data['name']),
            'gender'    => $data['gender'],
            'status'    => $data['status'] ?? $siswa->status,
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $siswa->is_active,
        ]);

        AuditLog::record('update_student', $siswa, $oldValues, [
            'nis'       => $siswa->nis,
            'name'      => $siswa->name,
            'gender'    => $siswa->gender,
            'status'    => $siswa->status,
            'is_active' => $siswa->is_active,
        ]);

        return back()->with('success', "Data siswa {$siswa->name} berhasil diperbarui.");
    }

    /**
     * Arsipkan permanen siswa yang tidak memiliki kelas aktif sebagai berhenti/pindah.
     * Siswa tetap tersimpan di Master Data sebagai riwayat, namun tidak dapat masuk kelas lagi.
     */
    public function archive(Request $request, Student $siswa): RedirectResponse
    {
        $data = $request->validate([
            'status' => ['required', Rule::in([Enrollment::STATUS_KELUAR, Enrollment::STATUS_PINDAH_SEKOLAH])],
            'reason' => ['nullable', 'string', 'max:500'],
        ], [
            'status.required' => 'Pilih status berhenti atau pindah sekolah.',
            'status.in'       => 'Status arsip harus Berhenti/Keluar atau Pindah Sekolah.',
        ]);

        if (!$siswa->is_active) {
            return back()->withErrors([
                'student' => "Siswa {$siswa->name} sudah berstatus nonaktif / arsip.",
            ]);
        }

        $hasActiveClassroom = Enrollment::where('student_id', $siswa->id)
            ->where('current_flag', 1)
            ->exists();

        if ($hasActiveClassroom) {
            return back()->withErrors([
                'student' => "Siswa {$siswa->name} masih terdaftar di kelas aktif. Keluarkan dari kelas terlebih dahulu.",
            ]);
        }

        $oldValues = $siswa->only(['nis', 'name', 'status', 'is_active']);
        $reason = trim((string) ($data['reason'] ?? '')) ?: null;

        DB::transaction(function () use ($siswa, $data) {
            $siswa->update([
                'status'    => $data['status'],
                'is_active' => false,
            ]);

            if ($siswa->user_id) {
                User::where('id', $siswa->user_id)->update(['is_active' => false]);
            }
        });

        $statusLabel = $data['status'] === Enrollment::STATUS_PINDAH_SEKOLAH ? 'Pindah Sekolah' : 'Berhenti / Keluar';

        AuditLog::record(
            'archive_student',
            Student::class,
            $siswa->id,
            $oldValues,
            [
                'nis'          => $siswa->nis,
                'student_name' => $siswa->name,
                'status'       => $statusLabel,
                'is_active'    => false,
            ],
            $reason
        );

        return back()->with('success', "Siswa {$siswa->name} berhasil ditandai {$statusLabel} (tetap tercatat di Master Data sebagai arsip).");
    }
}

