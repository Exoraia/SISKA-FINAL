<?php

use App\Support\Permissions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    private const SYSTEM_ROLES = ['admin', 'guru', 'siswa', 'wali_kelas', 'guru_mapel', 'guru_piket', 'sekretaris'];

    public function up(): void
    {
        Schema::table('roles', function (Blueprint $table) {
            $table->boolean('is_system')->default(false)->after('parent_role_id');
        });

        Schema::create('role_permissions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('role_id')->constrained()->cascadeOnDelete();
            $table->string('permission', 100);
            $table->unique(['role_id', 'permission']);
        });

        // Role bawaan ditandai sistem (tidak bisa dihapus) + diberi hak akses default
        // yang sama dengan menu yang selama ini tampil, supaya perilaku lama tidak berubah.
        DB::table('roles')->whereIn('name', self::SYSTEM_ROLES)->update(['is_system' => true]);

        foreach (DB::table('roles')->where('type', 'sub')->get() as $role) {
            foreach (Permissions::defaultsFor($role->name) as $key) {
                DB::table('role_permissions')->insertOrIgnore(['role_id' => $role->id, 'permission' => $key]);
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('role_permissions');

        Schema::table('roles', function (Blueprint $table) {
            $table->dropColumn('is_system');
        });
    }
};
