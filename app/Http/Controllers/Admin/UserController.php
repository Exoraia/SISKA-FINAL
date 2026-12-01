<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Role;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Tampilkan daftar seluruh pengguna beserta role dan kelas ampuannya.
     */
    public function index(Request $request): Response
    {
        $query = User::with(['roles', 'homerooms']);

        // Search by name / email / NIP / kode
        if ($q = $request->input('q')) {
            $query->where(function ($w) use ($q) {
                $w->where('name', 'like', "%{$q}%")
                  ->orWhere('email', 'like', "%{$q}%")
                  ->orWhere('nip', 'like', "%{$q}%")
                  ->orWhere('code', 'like', "%{$q}%");
            });
        }

        // Filter by role
        if ($filterRole = $request->input('role')) {
            $query->where(function ($w) use ($filterRole) {
                $w->where('role', $filterRole)
                  ->orWhereHas('roles', fn ($r) => $r->where('name', $filterRole));
            });
        }

        $users = $query->orderBy('name')->get()->map(function (User $user) {
            $mainRole = $user->roles->firstWhere('type', 'main');
            $subRoles = $user->roles->where('type', 'sub')->pluck('name')->toArray();
            $homerooms = $user->homerooms->pluck('name')->toArray();
            $homeroomId = $user->homerooms->first()?->id;

            return [
                'id'                => $user->id,
                'name'              => $user->name,
                'email'             => $user->email,
                'nip'               => $user->nip,
                'code'              => $user->code,
                'phone'             => $user->phone,
                'role'              => $user->role,
                'is_admin'          => $user->isAdmin(),
                'main_role'         => $mainRole?->name ?? ($user->role === 'admin' ? 'admin' : (in_array($user->role, ['siswa', 'sekretaris']) ? 'siswa' : 'guru')),
                'main_role_display' => $mainRole?->display_name ?? ($user->role === 'admin' ? 'Administrator' : (in_array($user->role, ['siswa', 'sekretaris']) ? 'Siswa' : 'Guru')),
                'sub_roles'         => $subRoles,
                'homerooms'         => $homerooms,
                'homeroom_id'       => $homeroomId,
                'created_at'        => $user->created_at?->format('d M Y'),
            ];
        });

        $classrooms = Classroom::with('homeroomTeacher:id,name')->orderBy('name')->get(['id', 'name', 'homeroom_teacher_id'])->map(fn ($c) => [
            'id' => $c->id,
            'name' => $c->name,
            'homeroom_teacher_name' => $c->homeroomTeacher?->name,
        ]);

        $roles = Role::where('is_system', true)
            ->whereIn('type', ['main', 'sub'])
            ->get(['id', 'name', 'display_name', 'type', 'parent_role_id']);

        return Inertia::render('Admin/Users', [
            'users'      => $users,
            'classrooms' => $classrooms,
            'roles'      => $roles,
            'filters'    => [
                'q'    => $request->input('q', ''),
                'role' => $request->input('role', ''),
            ],
        ]);
    }

    /**
     * Buat akun pengguna baru dengan pemilihan role langsung tersimpan dalam satu tabel database.
     */
    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name'         => ['required', 'string', 'max:255'],
            'email'        => ['required', 'email', 'max:255', 'unique:users,email'],
            'password'     => ['nullable', 'string', 'min:4'],
            'nip'          => ['nullable', 'string', 'max:30'],
            'code'         => ['nullable', 'string', 'max:10'],
            'phone'        => ['nullable', 'string', 'max:20'],
            'role'         => ['required', 'string', Rule::in(['admin', 'guru', 'wali_kelas', 'guru_piket', 'struktural', 'siswa', 'sekretaris'])],
            'classroom_id' => ['nullable', 'exists:classrooms,id'],
        ], [
            'name.required'      => 'Nama wajib diisi.',
            'email.required'     => 'Email wajib diisi.',
            'email.unique'       => 'Email sudah digunakan.',
            'password.required'  => 'Password wajib diisi.',
            'password.min'       => 'Password minimal 4 karakter.',
            'role.required'      => 'Role / jabatan wajib dipilih.',
        ]);

        // Simpan data pengguna beserta rolenya sekaligus dalam satu tabel database (users)
        $user = User::create([
            'name'              => $data['name'],
            'email'             => $data['email'],
            'password'          => Hash::make($data['password'] ?? \App\Models\Setting::defaultPassword()),
            'nip'               => $data['nip'] ?? null,
            'code'              => $data['code'] ?? null,
            'phone'             => $data['phone'] ?? null,
            'role'              => $data['role'],
            'is_active'         => true,
            'email_verified_at' => now(),
        ]);

        // Sinkronisasi ke tabel relasi role_user agar hak akses dan menu sistem otomatis aktif
        $roleName = $data['role'];
        if ($roleName === 'admin') {
            $adminRole = Role::where('name', 'admin')->first();
            if ($adminRole) {
                $user->roles()->sync([$adminRole->id]);
            }
        } elseif ($roleName === 'siswa') {
            $siswaRole = Role::where('name', 'siswa')->first();
            if ($siswaRole) {
                $user->roles()->sync([$siswaRole->id]);
            }
        } elseif ($roleName === 'sekretaris') {
            $siswaRole = Role::where('name', 'siswa')->first();
            $sekretarisRole = Role::where('name', 'sekretaris')->first();
            $syncIds = array_filter([$siswaRole?->id, $sekretarisRole?->id]);
            $user->roles()->sync($syncIds);

            if (!empty($data['classroom_id'])) {
                Classroom::where('id', $data['classroom_id'])->update(['secretary_id' => $user->id]);
            }
        } elseif (in_array($roleName, ['guru', 'wali_kelas', 'guru_piket', 'struktural'], true)) {
            $guruRole = Role::where('name', 'guru')->first();
            $mapelRole = Role::where('name', 'guru_mapel')->first();
            $piketRole = Role::where('name', 'guru_piket')->first();
            $subRole = null;

            if ($roleName === 'wali_kelas') {
                $subRole = Role::where('name', 'wali_kelas')->first();
                if (!empty($data['classroom_id'])) {
                    Classroom::where('id', $data['classroom_id'])->update(['homeroom_teacher_id' => $user->id]);
                }
            } elseif ($roleName === 'guru_piket') {
                $subRole = Role::where('name', 'guru_piket')->first();
            } elseif ($roleName === 'struktural') {
                $subRole = Role::where('name', 'struktural')->first();
            }

            $syncIds = array_filter(array_unique([
                $guruRole?->id,
                $mapelRole?->id,
                $piketRole?->id,
                $subRole?->id,
            ]));
            $user->roles()->sync($syncIds);
        }

        $roleLabels = [
            'admin'       => 'Administrator',
            'guru'        => 'Guru Mata Pelajaran',
            'wali_kelas'  => 'Wali Kelas',
            'guru_piket'  => 'Guru Piket',
            'struktural'  => 'Struktural (Kepsek / Waka / BK)',
            'siswa'       => 'Siswa',
            'sekretaris'  => 'Sekretaris Kelas',
        ];
        $roleLabel = $roleLabels[$data['role']] ?? $data['role'];

        AuditLog::record('create_user', $user, null, [
            'name'  => $user->name,
            'email' => $user->email,
            'role'  => $roleLabel,
            'nip'   => $user->nip,
            'code'  => $user->code,
        ]);

        return back()->with('success', "Akun \"{$data['name']}\" berhasil dibuat dengan role {$roleLabel}.");
    }

    /**
     * Ubah jabatan / sub-role bawaan pengguna (tanpa custom role).
     */
    public function updateRoles(Request $request, User $user): RedirectResponse
    {
        if ($user->isAdmin()) {
            return back()->withErrors(['roles' => 'Akun administrator tidak dapat diubah.']);
        }

        $data = $request->validate([
            'main_role'    => ['required', 'string', Rule::in(['guru', 'siswa'])],
            'sub_roles'    => ['nullable', 'array'],
            'sub_roles.*'  => ['string', Rule::in(['guru_mapel', 'wali_kelas', 'guru_piket', 'struktural', 'sekretaris'])],
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
        ]);

        $main = Role::where('name', $data['main_role'])->firstOrFail();

        $subRoles = Role::where('is_system', true)
            ->whereIn('name', $data['sub_roles'] ?? [])
            ->where('parent_role_id', $main->id)
            ->get();

        $user->roles()->sync($subRoles->pluck('id')->prepend($main->id)->all());

        $hasWaliKelas = $subRoles->contains('name', 'wali_kelas');
        $hasSekretaris = $subRoles->contains('name', 'sekretaris');
        $selectedClassId = !empty($data['classroom_id']) ? (int) $data['classroom_id'] : null;

        if ($main->name === 'guru') {
            $primaryRole = $hasWaliKelas
                ? 'wali_kelas'
                : ($subRoles->contains('name', 'struktural')
                    ? 'struktural'
                    : ($subRoles->contains('name', 'guru_piket') ? 'guru_piket' : 'guru'));
            $user->update(['role' => $primaryRole]);

            if ($hasWaliKelas && $selectedClassId) {
                $target = Classroom::find($selectedClassId);
                $oldTeacher = $target?->homeroom_teacher_id ? User::find($target->homeroom_teacher_id) : null;

                Classroom::where('homeroom_teacher_id', $user->id)
                    ->where('id', '!=', $selectedClassId)
                    ->update(['homeroom_teacher_id' => null]);

                if ($target) {
                    $target->update(['homeroom_teacher_id' => $user->id]);
                }

                if ($oldTeacher && $oldTeacher->id !== $user->id) {
                    $waliRole = Role::where('name', 'wali_kelas')->first();
                    if ($waliRole && $oldTeacher->homerooms()->count() === 0) {
                        $oldTeacher->roles()->detach($waliRole->id);
                    }
                }
            } else {
                Classroom::where('homeroom_teacher_id', $user->id)->update(['homeroom_teacher_id' => null]);
            }
        } else {
            $user->update(['role' => $hasSekretaris ? 'sekretaris' : 'siswa']);
            if ($hasSekretaris && $selectedClassId) {
                Classroom::where('secretary_id', $user->id)
                    ->where('id', '!=', $selectedClassId)
                    ->update(['secretary_id' => null]);
                Classroom::where('id', $selectedClassId)->update(['secretary_id' => $user->id]);
            } else {
                Classroom::where('secretary_id', $user->id)->update(['secretary_id' => null]);
            }
        }

        AuditLog::record('update_user_roles', $user, null, [
            'name'      => $user->name,
            'main_role' => $main->name,
            'sub_roles' => $subRoles->pluck('name')->values()->all(),
        ]);

        return back()->with('success', "Role pengguna \"{$user->name}\" berhasil diperbarui.");
    }

    /**
     * Toggle status aktif pengguna.
     */
    public function toggleActive(User $user): RedirectResponse
    {
        if ($user->isAdmin()) {
            return back()->withErrors(['toggle' => 'Akun administrator tidak dapat diubah.']);
        }

        $user->update(['is_active' => !$user->is_active]);
        $status = $user->is_active ? 'diaktifkan' : 'dinonaktifkan';

        AuditLog::record('toggle_user_active', $user, null, [
            'name'      => $user->name,
            'is_active' => $user->is_active,
            'status'    => $status,
        ]);

        return back()->with('success', "Pengguna \"{$user->name}\" {$status}.");
    }

    /**
     * Reset password pengguna ke default.
     */
    public function resetPassword(Request $request, User $user): RedirectResponse
    {
        if ($user->isAdmin()) {
            return back()->withErrors(['reset' => 'Password administrator tidak dapat direset dari sini.']);
        }

        $newPassword = $request->input('new_password') ?: \App\Models\Setting::defaultPassword();

        $user->update([
            'password' => Hash::make($newPassword),
        ]);

        AuditLog::record('reset_user_password', $user, null, [
            'name'  => $user->name,
            'email' => $user->email,
            'note'  => 'Password berhasil direset ke sandi baru / default',
        ]);

        return back()->with('success', "Password \"{$user->name}\" berhasil direset.");
    }

    /**
     * Hapus atau arsipkan (soft-delete) pengguna agar histori akademik tetap utuh.
     */
    public function destroy(User $user): RedirectResponse
    {
        $name = $user->name;

        if ($user->isAdmin()) {
            return back()->withErrors(['delete' => 'Akun administrator tidak dapat dihapus.']);
        }

        // Prevent deleting self
        if ($user->id === auth()->id()) {
            return back()->withErrors(['delete' => 'Tidak dapat menghapus akun sendiri.']);
        }

        $user->update(['is_active' => false]);
        $user->delete(); // SoftDeletes menjaga FK histori nilai dan absensi tetap utuh

        AuditLog::record('delete_user', User::class, $user->id, [
            'name'  => $name,
            'email' => $user->email,
            'role'  => $user->role,
            'note'  => 'Akun pengguna dinonaktifkan dan diarsipkan (soft-delete)',
        ]);

        return back()->with('success', "Pengguna \"{$name}\" berhasil dinonaktifkan dan diarsipkan.");
    }
}
