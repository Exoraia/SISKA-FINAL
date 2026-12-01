<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use App\Support\Permissions;

#[Fillable(['name', 'email', 'password', 'nip', 'code', 'phone', 'parent_phone', 'avatar', 'signature', 'is_active', 'role'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, SoftDeletes;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
        ];
    }

    // === Relationships ===

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class);
    }

    public function teacherSubjects(): HasMany
    {
        return $this->hasMany(TeacherSubject::class);
    }

    public function homerooms(): HasMany
    {
        return $this->hasMany(Classroom::class, 'homeroom_teacher_id');
    }

    public function dutyLatenesses(): HasMany
    {
        return $this->hasMany(StudentLateness::class, 'duty_teacher_id');
    }

    public function studentProfile(): HasOne
    {
        return $this->hasOne(Student::class);
    }

    public function recordedGrades(): HasMany
    {
        return $this->hasMany(Grade::class, 'teacher_id');
    }

    public function auditLogs(): HasMany
    {
        return $this->hasMany(AuditLog::class);
    }

    // === Role Helper Methods ===

    /**
     * Cek apakah user punya role tertentu (main atau sub).
     */
    public function hasRole(string $role): bool
    {
        if ($this->role === $role) {
            return true;
        }
        if ($role === 'guru' && in_array($this->role, ['guru', 'guru_mapel', 'wali_kelas', 'guru_piket'], true)) {
            return true;
        }
        if ($role === 'siswa' && in_array($this->role, ['siswa', 'sekretaris'], true)) {
            return true;
        }
        return $this->roles()->where('name', $role)->exists();
    }

    /**
     * Cek apakah user punya salah satu dari beberapa role.
     */
    public function hasAnyRole(array $roles): bool
    {
        return $this->roles()->whereIn('name', $roles)->exists();
    }

    /**
     * Ambil semua nama role user (flat array).
     */
    public function getRoleNames(): array
    {
        return $this->roles->pluck('name')->toArray();
    }

    /**
     * Ambil role utama user (admin, guru, atau siswa).
     * Setiap user hanya boleh punya 1 main role.
     */
    public function getMainRole(): ?Role
    {
        return $this->roles()->where('type', 'main')->first();
    }

    /**
     * Ambil nama role utama (string).
     */
    public function getMainRoleName(): ?string
    {
        return $this->getMainRole()?->name;
    }

    /**
     * Ambil semua sub-role user.
     * Contoh: guru yang punya sub-role [wali_kelas, guru_mapel]
     */
    public function getSubRoles(): \Illuminate\Support\Collection
    {
        return $this->roles()->where('type', 'sub')->get();
    }

    /**
     * Ambil nama sub-role sebagai array.
     * Digunakan frontend untuk menampilkan tombol/menu di navbar.
     */
    public function getSubRoleNames(): array
    {
        return $this->getSubRoles()->pluck('name')->toArray();
    }

    // === Permission Helpers ===

    /**
     * Hak akses (key menu) per role milik user: [role_name => [keys...]].
     */
    public function permissionsByRole(): array
    {
        $rows = DB::table('role_permissions')
            ->join('roles', 'roles.id', '=', 'role_permissions.role_id')
            ->join('role_user', 'role_user.role_id', '=', 'roles.id')
            ->where('role_user.user_id', $this->id)
            ->get(['roles.name as role', 'role_permissions.permission']);

        $map = [];
        foreach ($rows as $row) {
            $map[$row->role][] = $row->permission;
        }

        // Fallback otomatis ke default permissions bila belum pernah dikustomisasi di role_permissions
        foreach ($this->roles as $role) {
            if ($role->type === 'sub' && empty($map[$role->name])) {
                $defaults = \App\Support\Permissions::defaultsFor($role->name);
                if (!empty($defaults)) {
                    $map[$role->name] = $defaults;
                }
            }
        }

        return $map;
    }

    /** Gabungan seluruh hak akses dari semua role user. */
    public function permissionKeys(): array
    {
        return array_values(array_unique(array_merge([], ...array_values($this->permissionsByRole()))));
    }

    /** Administrator otomatis punya semua hak akses. */
    public function hasPermission(string $key): bool
    {
        if ($this->isAdmin()) {
            return true;
        }

        $keys = $this->permissionKeys();
        if (in_array($key, $keys, true)) {
            return true;
        }

        foreach ($keys as $userKey) {
            if ($key === $userKey || str_starts_with($key, $userKey . '.') || str_starts_with($userKey, $key . '.')) {
                return true;
            }
        }

        return false;
    }

    /**
     * Cek apakah user adalah Administrator.
     */
    public function isAdmin(): bool
    {
        return $this->hasRole('admin');
    }

    /**
     * Cek apakah user adalah Guru (role utama).
     */
    public function isGuru(): bool
    {
        return $this->hasRole('guru');
    }

    /**
     * Cek apakah user adalah Siswa (role utama).
     */
    public function isSiswa(): bool
    {
        return $this->hasRole('siswa');
    }

    public function secretaryClassrooms(): HasMany
    {
        return $this->hasMany(Classroom::class, 'secretary_id');
    }

    public function secretaryClassroom(): ?Classroom
    {
        $activeYearId = AcademicYear::active()?->id;

        if ($activeYearId) {
            $byOfficer = ClassOfficer::where('user_id', $this->id)
                ->where('academic_year_id', $activeYearId)
                ->where('position', 'sekretaris')
                ->where('is_active', true)
                ->latest('id')
                ->first();

            if ($byOfficer && $byOfficer->classroom) {
                return $byOfficer->classroom;
            }

            $byClassroom = Classroom::where('secretary_id', $this->id)
                ->where('academic_year_id', $activeYearId)
                ->first();

            if ($byClassroom) {
                return $byClassroom;
            }
        }

        return Classroom::where('secretary_id', $this->id)
            ->orderByDesc('academic_year_id')
            ->first();
    }

    /**
     * Data role terstruktur untuk dikirim ke frontend via Inertia.
     * Format: { main: 'guru', sub: ['wali_kelas', 'guru_mapel'] }
     */
    public function getRoleData(): array
    {
        $roles = $this->roles()->get(['roles.id', 'name', 'display_name', 'type']);
        $this->setRelation('roles', $roles);
        $permissionsByRole = $this->permissionsByRole();
        $items = Permissions::items();

        // Menu yang boleh dibuka per sub-role, diambil dari hak akses yang diatur admin (diurutkan sesuai katalog)
        $order = array_flip(array_keys($items));
        $menus = [];
        foreach ($roles->where('type', 'sub') as $role) {
            $menus[$role->name] = collect($permissionsByRole[$role->name] ?? [])
                ->filter(fn ($key) => isset($items[$key]))
                ->sortBy(fn ($key) => $order[$key] ?? 999)
                ->map(fn ($key) => [
                    'label' => $items[$key]['label'],
                    'href' => $items[$key]['href'],
                    'routeName' => $items[$key]['key'] ?? $key,
                    'icon' => $items[$key]['icon'],
                ])
                ->unique('href')
                ->values()
                ->all();
        }
        $secretaryClassroom = ($this->role === 'sekretaris' || $roles->contains('name', 'sekretaris'))
            ? $this->secretaryClassroom()
            : null;

        return [
            'main' => $roles->firstWhere('type', 'main')?->name,
            'main_display' => $roles->firstWhere('type', 'main')?->display_name,
            'sub' => $roles->where('type', 'sub')->pluck('name')->toArray(),
            'sub_details' => $roles->where('type', 'sub')->map(fn ($r) => [
                'name' => $r->name,
                'display_name' => $r->display_name,
            ])->values()->toArray(),
            'all' => $roles->pluck('name')->toArray(),
            'menus' => (object) $menus,
            'classroom' => $secretaryClassroom ? [
                'id' => $secretaryClassroom->id,
                'name' => $secretaryClassroom->name,
            ] : null,
        ];
    }
}
