<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $piketRole = DB::table('roles')->where('name', 'guru_piket')->first();
        if ($piketRole) {
            DB::table('role_permissions')->insertOrIgnore([
                ['role_id' => $piketRole->id, 'permission' => 'guru.piket.keterlambatan'],
                ['role_id' => $piketRole->id, 'permission' => 'guru.piket.rekap'],
            ]);
        }
    }

    public function down(): void
    {
        $piketRole = DB::table('roles')->where('name', 'guru_piket')->first();
        if ($piketRole) {
            DB::table('role_permissions')
                ->where('role_id', $piketRole->id)
                ->whereIn('permission', [
                    'guru.piket.keterlambatan',
                    'guru.piket.rekap',
                ])
                ->delete();
        }
    }
};

