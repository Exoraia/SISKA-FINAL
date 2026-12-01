<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $roleId = DB::table('roles')->where('name', 'guru_mapel')->value('id');
        if ($roleId) {
            DB::table('role_permissions')->insertOrIgnore([
                'role_id' => $roleId,
                'permission' => 'guru.mapel.pelanggaran',
            ]);
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        $roleId = DB::table('roles')->where('name', 'guru_mapel')->value('id');
        if ($roleId) {
            DB::table('role_permissions')
                ->where('role_id', $roleId)
                ->where('permission', 'guru.mapel.pelanggaran')
                ->delete();
        }
    }
};

