<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Role extends Model
{
    protected $fillable = ['name', 'display_name', 'description', 'type', 'parent_role_id', 'is_system'];

    protected function casts(): array
    {
        return ['is_system' => 'boolean'];
    }

    // === Permissions ===

    /** Daftar key permission (menu) yang dimiliki role ini. */
    public function permissionKeys(): array
    {
        return DB::table('role_permissions')->where('role_id', $this->id)->pluck('permission')->all();
    }

    /** Ganti seluruh permission role dengan daftar baru. */
    public function syncPermissions(array $keys): void
    {
        $keys = array_values(array_unique($keys));

        DB::transaction(function () use ($keys) {
            DB::table('role_permissions')->where('role_id', $this->id)->delete();
            foreach ($keys as $key) {
                DB::table('role_permissions')->insert(['role_id' => $this->id, 'permission' => $key]);
            }
        });
    }

    // === Relationships ===

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class);
    }

    /**
     * Parent role (untuk sub-role).
     * Contoh: wali_kelas → guru, sekretaris → siswa
     */
    public function parent(): BelongsTo
    {
        return $this->belongsTo(Role::class, 'parent_role_id');
    }

    /**
     * Child sub-roles (untuk main role).
     * Contoh: guru → [wali_kelas, guru_mapel, guru_piket]
     */
    public function subRoles(): HasMany
    {
        return $this->hasMany(Role::class, 'parent_role_id');
    }

    // === Scopes ===

    public function scopeMain($query)
    {
        return $query->where('type', 'main');
    }

    public function scopeSub($query)
    {
        return $query->where('type', 'sub');
    }

    // === Helper Methods ===

    public function isMain(): bool
    {
        return $this->type === 'main';
    }

    public function isSub(): bool
    {
        return $this->type === 'sub';
    }
}
