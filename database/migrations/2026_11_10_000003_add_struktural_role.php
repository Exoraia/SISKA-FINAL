<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        $guruId = DB::table('roles')->where('name', 'guru')->value('id');

        if ($guruId) {
            DB::table('roles')->updateOrInsert(
                ['name' => 'struktural'],
                [
                    'display_name'   => 'Struktural (Kepsek / Waka / BK)',
                    'description'    => 'Sub-role guru struktural: memantau rekap sikap, poin, dan laporan seluruh kelas',
                    'type'           => 'sub',
                    'parent_role_id' => $guruId,
                    'is_system'      => true,
                    'created_at'     => now(),
                    'updated_at'     => now(),
                ]
            );

            $strukturalRole = DB::table('roles')->where('name', 'struktural')->first();
            if ($strukturalRole) {
                DB::table('role_permissions')->insertOrIgnore([
                    ['role_id' => $strukturalRole->id, 'permission' => 'guru.struktural.rekap'],
                ]);
            }
        }

        $waliRole = DB::table('roles')->where('name', 'wali_kelas')->first();
        if ($waliRole) {
            DB::table('role_permissions')->insertOrIgnore([
                ['role_id' => $waliRole->id, 'permission' => 'guru.wali-kelas'],
            ]);
        }
    }

    public function down(): void
    {
        $strukturalRole = DB::table('roles')->where('name', 'struktural')->first();
        if ($strukturalRole) {
            DB::table('role_permissions')->where('role_id', $strukturalRole->id)->delete();
            DB::table('user_roles')->where('role_id', $strukturalRole->id)->delete();
            DB::table('roles')->where('id', $strukturalRole->id)->delete();
        }
    }
};

