<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Role;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\TeacherSubject;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GuruController extends Controller
{
    /**
     * Halaman Kelola Guru: Penugasan Mapel per Kelas, Penetapan Wali Kelas & Guru Piket.
     */
    public function index(Request $request): Response
    {
        $activeSemester = Semester::with('academicYear')->where('is_active', true)->first()
            ?? Semester::with('academicYear')->first();

        // 1. Data Penugasan Guru Mapel (TeacherSubjects khusus semester aktif)
        $assignments = TeacherSubject::with([
            'teacher:id,name,nip,code',
            'subject:id,name,code,kkm',
            'classroom:id,name',
            'semester:id,name',
        ])
        ->when($activeSemester, fn ($q) => $q->where('semester_id', $activeSemester->id))
        ->when($request->query('teacher_id'), fn ($q, $tid) => $q->where('user_id', $tid))
        ->when($request->query('subject_id'), fn ($q, $sid) => $q->where('subject_id', $sid))
        ->when($request->query('classroom_id'), fn ($q, $cid) => $q->where('classroom_id', $cid))
        ->orderBy('user_id')
        ->orderBy('subject_id')
        ->orderBy('classroom_id')
        ->get()
        ->map(fn (TeacherSubject $ts) => [
            'id'             => $ts->id,
            'teacher_id'     => $ts->user_id,
            'teacher_name'   => $ts->teacher?->name ?? '—',
            'teacher_nip'    => $ts->teacher?->nip,
            'teacher_code'   => $ts->teacher?->code,
            'subject_id'     => $ts->subject_id,
            'subject_name'   => $ts->subject?->name ?? '—',
            'subject_code'   => $ts->subject?->code,
            'subject_kkm'    => $ts->subject?->kkm,
            'classroom_id'   => $ts->classroom_id,
            'classroom_name' => $ts->classroom?->name ?? '—',
            'semester_name'  => $ts->semester?->name ?? '—',
        ]);

        // 3. Ringkasan Pengelompokan Guru Mapel: Guru -> Mapel -> Daftar Kelas
        $groupedTeaching = [];
        foreach ($assignments as $a) {
            $key = $a['teacher_id'] . '_' . $a['subject_id'];
            if (!isset($groupedTeaching[$key])) {
                $groupedTeaching[$key] = [
                    'teacher_id'   => $a['teacher_id'],
                    'teacher_name' => $a['teacher_name'],
                    'teacher_nip'  => $a['teacher_nip'],
                    'teacher_code' => $a['teacher_code'],
                    'subject_id'   => $a['subject_id'],
                    'subject_name' => $a['subject_name'],
                    'subject_code' => $a['subject_code'],
                    'subject_kkm'  => $a['subject_kkm'],
                    'classrooms'   => [],
                ];
            }
            $groupedTeaching[$key]['classrooms'][] = [
                'id'           => $a['id'],
                'classroom_id' => $a['classroom_id'],
                'name'         => $a['classroom_name'],
            ];
        }
        $groupedTeaching = array_values($groupedTeaching);

        // 4. Data Master Penunjang
        $teachers = User::where(function ($w) {
            $w->whereIn('role', ['guru', 'wali_kelas', 'guru_piket'])
              ->orWhereHas('roles', fn ($r) => $r->whereIn('name', ['guru', 'wali_kelas', 'guru_piket', 'guru_mapel']));
        })->orderBy('name')->get(['id', 'name', 'nip', 'code', 'role'])->map(function (User $u) {
            return [
                'id'       => $u->id,
                'name'     => $u->name,
                'nip'      => $u->nip,
                'code'     => $u->code,
                'role'     => $u->role ?? 'guru',
                'is_piket' => $u->role === 'guru_piket' || $u->hasRole('guru_piket'),
                'is_wali'  => $u->role === 'wali_kelas' || $u->hasRole('wali_kelas'),
            ];
        });

        $subjects = Subject::where('is_active', true)->orderBy('name')->get(['id', 'name', 'code', 'kkm']);

        // Hanya tampilkan rombel kelas pada tahun ajaran aktif
        $classrooms = Classroom::with('homeroomTeacher:id,name,code,nip')
            ->when($activeSemester?->academic_year_id, fn ($q, $ayId) => $q->where('academic_year_id', $ayId))
            ->orderBy('name')
            ->get()
            ->map(fn ($c) => [
                'id'                    => $c->id,
                'name'                  => $c->name,
                'homeroom_teacher_id'   => $c->homeroom_teacher_id,
                'homeroom_teacher_name' => $c->homeroomTeacher?->name,
                'homeroom_teacher_code' => $c->homeroomTeacher?->code,
            ]);

        return Inertia::render('Admin/Guru', [
            'assignments'     => $assignments,
            'groupedTeaching' => $groupedTeaching,
            'teachers'        => $teachers,
            'subjects'        => $subjects,
            'classrooms'      => $classrooms,
            'activeSemester'  => $activeSemester ? [
                'id'   => $activeSemester->id,
                'name' => $activeSemester->name . ' ' . ($activeSemester->academicYear?->name ?? ''),
            ] : null,
            'filters'         => [
                'teacher_id'   => $request->query('teacher_id', ''),
                'subject_id'   => $request->query('subject_id', ''),
                'classroom_id' => $request->query('classroom_id', ''),
            ],
        ]);
    }

    /**
     * Tambah penugasan guru mapel ke kelas-kelas.
     */
    public function storeMapel(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'user_id'         => ['required', 'exists:users,id'],
            'subject_id'      => ['required', 'exists:subjects,id'],
            'classroom_ids'   => ['required', 'array', 'min:1'],
            'classroom_ids.*' => ['exists:classrooms,id'],
        ], [
            'user_id.required'       => 'Pilih guru pengampu.',
            'subject_id.required'    => 'Pilih mata pelajaran.',
            'classroom_ids.required' => 'Pilih minimal satu kelas.',
            'classroom_ids.min'      => 'Pilih minimal satu kelas.',
        ]);

        $activeSemester = Semester::where('is_active', true)->first() ?? Semester::first();
        if (!$activeSemester) {
            return back()->with('error', 'Semester aktif belum tersedia.');
        }

        $teacher = User::findOrFail($data['user_id']);
        $subject = Subject::findOrFail($data['subject_id']);

        $addedCount = 0;
        foreach ($data['classroom_ids'] as $classId) {
            $record = TeacherSubject::firstOrCreate([
                'user_id'      => $teacher->id,
                'subject_id'   => $subject->id,
                'classroom_id' => $classId,
                'semester_id'  => $activeSemester->id,
            ]);
            if ($record->wasRecentlyCreated) {
                $addedCount++;
            }
        }

        // Pastikan role_user memiliki sub-role guru_mapel
        $mapelRole = Role::where('name', 'guru_mapel')->first();
        if ($mapelRole && !$teacher->hasRole('guru_mapel')) {
            $teacher->roles()->attach($mapelRole->id);
        }

        AuditLog::record('assign_teacher_subject', $teacher, null, [
            'teacher'     => $teacher->name,
            'subject'     => $subject->name,
            'class_count' => $addedCount,
        ]);

        return back()->with('success', "Berhasil menambahkan penugasan {$subject->name} untuk {$teacher->name} pada {$addedCount} kelas.");
    }

    /**
     * Hapus penugasan guru mapel.
     */
    public function destroyMapel(Request $request, $id): RedirectResponse
    {
        $teacherSubject = TeacherSubject::find($id);
        if (!$teacherSubject) {
            return back()->with('success', 'Penugasan mengajar sudah berhasil dihapus.');
        }

        $teacher = $teacherSubject->teacher;
        $guruName = $teacher?->name ?? 'Guru';
        $mapelName = $teacherSubject->subject?->name ?? 'Mapel';
        $className = $teacherSubject->classroom?->name ?? 'Kelas';

        $teacherSubject->delete();

        // Jika guru ini tidak lagi memiliki penugasan mapel di kelas manapun, lepas sub-role guru_mapel jika ada
        if ($teacher && TeacherSubject::where('user_id', $teacher->id)->count() === 0) {
            $mapelRole = Role::where('name', 'guru_mapel')->first();
            if ($mapelRole && $teacher->hasRole('guru_mapel')) {
                $teacher->roles()->detach($mapelRole->id);
            }
        }

        AuditLog::record('remove_teacher_subject', TeacherSubject::class, (int) $id, [
            'teacher'   => $guruName,
            'subject'   => $mapelName,
            'classroom' => $className,
        ]);

        return back()->with('success', "Penugasan {$guruName} untuk mapel {$mapelName} di kelas {$className} berhasil dihapus.");
    }

    /**
     * Toggle status Guru Piket.
     */
    public function togglePiket(User $user): RedirectResponse
    {
        $piketRole = Role::where('name', 'guru_piket')->first();
        $isCurrentlyPiket = $user->hasRole('guru_piket');

        if ($isCurrentlyPiket) {
            if ($piketRole) {
                $user->roles()->detach($piketRole->id);
            }
            if ($user->role === 'guru_piket') {
                $user->update(['role' => 'guru']);
            }

            AuditLog::record('toggle_piket_teacher', $user, null, [
                'teacher' => $user->name,
                'status'  => 'Dinonaktifkan dari Guru Piket',
            ]);

            return back()->with('success', "Status piket untuk {$user->name} dinonaktifkan.");
        } else {
            if ($piketRole) {
                $user->roles()->attach($piketRole->id);
            }

            AuditLog::record('toggle_piket_teacher', $user, null, [
                'teacher' => $user->name,
                'status'  => 'Ditugaskan sebagai Guru Piket',
            ]);

            return back()->with('success', "{$user->name} berhasil ditugaskan sebagai Guru Piket.");
        }
    }

    /**
     * Salin seluruh penugasan guru mapel dari semester sebelumnya ke semester aktif.
     */
    public function copyFromPreviousSemester(): RedirectResponse
    {
        $activeSemester = Semester::where('is_active', true)->first();
        if (!$activeSemester) {
            return back()->with('error', 'Semester aktif belum ditentukan.');
        }

        $previousSemester = Semester::where('id', '<', $activeSemester->id)
            ->orderByDesc('id')
            ->first();

        if (!$previousSemester) {
            return back()->with('error', 'Tidak ada semester sebelumnya untuk disalin.');
        }

        $prevAssignments = TeacherSubject::where('semester_id', $previousSemester->id)->get();
        if ($prevAssignments->isEmpty()) {
            return back()->with('error', "Semester sebelumnya ({$previousSemester->name}) belum memiliki penugasan guru.");
        }

        $copied = 0;
        foreach ($prevAssignments as $item) {
            $record = TeacherSubject::firstOrCreate([
                'user_id'      => $item->user_id,
                'subject_id'   => $item->subject_id,
                'classroom_id' => $item->classroom_id,
                'semester_id'  => $activeSemester->id,
            ]);
            if ($record->wasRecentlyCreated) {
                $copied++;
            }
        }

        AuditLog::record('copy_teacher_assignments', $activeSemester, null, [
            'from_semester_id' => $previousSemester->id,
            'to_semester_id'   => $activeSemester->id,
            'copied_count'     => $copied,
        ]);

        return back()->with('success', "Berhasil menyalin {$copied} penugasan guru mapel dari semester {$previousSemester->name} ke {$activeSemester->name}.");
    }
}
