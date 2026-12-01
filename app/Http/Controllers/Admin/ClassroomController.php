<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AuditLog;
use App\Models\ClassLevel;
use App\Models\ClassProgram;
use App\Models\Classroom;
use App\Models\Enrollment;
use App\Models\Role;
use App\Models\TeacherSubject;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ClassroomController extends Controller
{
    /**
     * Tambah rombel kelas baru secara dinamis (adaptasi Kurikulum Merdeka: X umum, XI/XII wajib peminatan).
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'academic_year_id'    => ['nullable', 'integer', 'exists:academic_years,id'],
            'class_level_id'      => ['required', 'integer', 'exists:class_levels,id'],
            'class_program_id'    => ['nullable', 'integer', 'exists:class_programs,id'],
            'section'             => ['nullable', 'string', 'max:10'],
            'name'                => ['nullable', 'string', 'max:30'],
            'homeroom_teacher_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $academicYear = !empty($data['academic_year_id'])
            ? AcademicYear::findOrFail((int) $data['academic_year_id'])
            : (AcademicYear::active() ?? AcademicYear::latest('id')->firstOrFail());

        $level = ClassLevel::findOrFail((int) $data['class_level_id']);
        $program = null;

        if ($level->requires_program) {
            if (empty($data['class_program_id'])) {
                throw ValidationException::withMessages([
                    'class_program_id' => "Kelas tingkat {$level->name} wajib memilih program peminatan/jurusan.",
                ]);
            }
            $program = ClassProgram::findOrFail((int) $data['class_program_id']);
        }

        $section = isset($data['section']) ? strtoupper(trim($data['section'])) : null;
        if ($section === '') {
            $section = null;
        }

        $customName = isset($data['name']) ? trim($data['name']) : '';
        if ($customName !== '') {
            $finalName = $customName;
        } else {
            $parts = [$level->name];
            if ($program) {
                $parts[] = $program->code;
            }
            if ($section) {
                $parts[] = $section;
            }
            $finalName = implode(' ', $parts);
        }

        $exists = Classroom::where('academic_year_id', $academicYear->id)
            ->whereRaw('LOWER(name) = ?', [strtolower($finalName)])
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'name' => "Kelas '{$finalName}' sudah terdaftar pada Tahun Ajaran {$academicYear->name}.",
            ]);
        }

        $classroom = Classroom::create([
            'name'                => $finalName,
            'class_level_id'      => $level->id,
            'class_program_id'    => $program?->id,
            'section'             => $section,
            'academic_year_id'    => $academicYear->id,
            'homeroom_teacher_id' => !empty($data['homeroom_teacher_id']) ? (int) $data['homeroom_teacher_id'] : null,
        ]);

        if ($classroom->homeroom_teacher_id) {
            $this->ensureWaliKelasRole($classroom->homeroom_teacher_id);
        }

        AuditLog::record('create_classroom', $classroom, null, [
            'name'             => $classroom->name,
            'class_level'      => $level->name,
            'program'          => $program?->code,
            'section'          => $section,
            'academic_year_id' => $academicYear->id,
        ]);

        return back()->with('success', "Kelas {$classroom->name} berhasil ditambahkan.");
    }

    /**
     * Perbarui data kelas (tingkat, peminatan, rombel, nama, wali kelas).
     */
    public function update(Request $request, Classroom $kela): RedirectResponse
    {
        $classroom = $kela;

        $data = $request->validate([
            'class_level_id'      => ['required', 'integer', 'exists:class_levels,id'],
            'class_program_id'    => ['nullable', 'integer', 'exists:class_programs,id'],
            'section'             => ['nullable', 'string', 'max:10'],
            'name'                => ['nullable', 'string', 'max:30'],
            'homeroom_teacher_id' => ['nullable', 'integer', 'exists:users,id'],
        ]);

        $level = ClassLevel::findOrFail((int) $data['class_level_id']);
        $program = null;

        if ($level->requires_program) {
            if (empty($data['class_program_id'])) {
                throw ValidationException::withMessages([
                    'class_program_id' => "Kelas tingkat {$level->name} wajib memilih program peminatan/jurusan.",
                ]);
            }
            $program = ClassProgram::findOrFail((int) $data['class_program_id']);
        }

        $section = isset($data['section']) ? strtoupper(trim($data['section'])) : null;
        if ($section === '') {
            $section = null;
        }

        $customName = isset($data['name']) ? trim($data['name']) : '';
        if ($customName !== '') {
            $finalName = $customName;
        } else {
            $parts = [$level->name];
            if ($program) {
                $parts[] = $program->code;
            }
            if ($section) {
                $parts[] = $section;
            }
            $finalName = implode(' ', $parts);
        }

        $exists = Classroom::where('academic_year_id', $classroom->academic_year_id)
            ->where('id', '!=', $classroom->id)
            ->whereRaw('LOWER(name) = ?', [strtolower($finalName)])
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages([
                'name' => "Kelas '{$finalName}' sudah ada pada tahun ajaran ini.",
            ]);
        }

        $oldValues = $classroom->only(['name', 'class_level_id', 'class_program_id', 'section', 'homeroom_teacher_id']);

        $classroom->update([
            'name'                => $finalName,
            'class_level_id'      => $level->id,
            'class_program_id'    => $program?->id,
            'section'             => $section,
            'homeroom_teacher_id' => !empty($data['homeroom_teacher_id']) ? (int) $data['homeroom_teacher_id'] : null,
        ]);

        if ($classroom->homeroom_teacher_id) {
            $this->ensureWaliKelasRole($classroom->homeroom_teacher_id);
        }

        AuditLog::record('update_classroom', $classroom, $oldValues, [
            'name'                => $classroom->name,
            'class_level_id'      => $classroom->class_level_id,
            'class_program_id'    => $classroom->class_program_id,
            'section'             => $classroom->section,
            'homeroom_teacher_id' => $classroom->homeroom_teacher_id,
        ]);

        return back()->with('success', "Kelas {$classroom->name} berhasil diperbarui.");
    }

    /**
     * Hapus kelas jika belum memiliki anggota siswa aktif atau penugasan guru mapel.
     */
    public function destroy(Classroom $kela): RedirectResponse
    {
        $classroom = $kela;

        $activeStudentsCount = Enrollment::where('classroom_id', $classroom->id)
            ->where('current_flag', 1)
            ->count();

        if ($activeStudentsCount > 0) {
            throw ValidationException::withMessages([
                'classroom' => "Kelas {$classroom->name} tidak dapat dihapus karena masih memiliki {$activeStudentsCount} anggota siswa.",
            ]);
        }

        $teachingCount = TeacherSubject::where('classroom_id', $classroom->id)->count();
        if ($teachingCount > 0) {
            throw ValidationException::withMessages([
                'classroom' => "Kelas {$classroom->name} tidak dapat dihapus karena masih memiliki {$teachingCount} penugasan guru mata pelajaran.",
            ]);
        }

        $oldValues = $classroom->only(['id', 'name', 'academic_year_id']);
        $name = $classroom->name;
        $classroom->delete();

        AuditLog::record('delete_classroom', Classroom::class, $oldValues, null);

        return back()->with('success', "Kelas {$name} berhasil dihapus.");
    }

    /**
     * Tambah opsi peminatan / jurusan baru untuk kelas XI dan XII.
     */
    public function storeProgram(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'code'        => ['required', 'string', 'max:20', Rule::unique('class_programs', 'code')],
            'name'        => ['required', 'string', 'max:50'],
            'description' => ['nullable', 'string', 'max:255'],
        ]);

        $program = ClassProgram::create([
            'code'        => strtoupper(trim($data['code'])),
            'name'        => trim($data['name']),
            'description' => $data['description'] ?? null,
            'is_active'   => true,
        ]);

        AuditLog::record('create_class_program', $program, null, [
            'code' => $program->code,
            'name' => $program->name,
        ]);

        return back()->with('success', "Program peminatan {$program->name} ({$program->code}) berhasil ditambahkan.");
    }

    private function ensureWaliKelasRole(int $userId): void
    {
        $user = User::find($userId);
        if (!$user) {
            return;
        }
        $waliRole = Role::where('name', 'wali_kelas')->first();
        if ($waliRole) {
            $user->roles()->syncWithoutDetaching([$waliRole->id]);
        }
    }
}

