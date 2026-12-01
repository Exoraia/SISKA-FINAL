<?php

namespace Database\Seeders;

use App\Support\Permissions;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        // === Pass 1: Main roles (tanpa parent) ===
        $mainRoles = [
            ['name' => 'admin', 'display_name' => 'Administrator', 'description' => 'Pengelola sistem utama, mengatur semua setting dan permission', 'type' => 'main', 'parent_role_id' => null],
            ['name' => 'guru', 'display_name' => 'Guru', 'description' => 'Role utama untuk semua guru (mapel, wali kelas, piket)', 'type' => 'main', 'parent_role_id' => null],
            ['name' => 'siswa', 'display_name' => 'Siswa', 'description' => 'Role utama untuk siswa dengan tugas khusus (sekretaris)', 'type' => 'main', 'parent_role_id' => null],
        ];

        foreach ($mainRoles as $role) {
            DB::table('roles')->updateOrInsert(
                ['name' => $role['name']],
                array_merge($role, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }

        // === Pass 2: Sub-roles (dengan parent) ===
        $guruId = DB::table('roles')->where('name', 'guru')->value('id');
        $siswaId = DB::table('roles')->where('name', 'siswa')->value('id');

        $subRoles = [
            ['name' => 'wali_kelas', 'display_name' => 'Wali Kelas', 'description' => 'Sub-role guru: wali kelas / homeroom teacher', 'type' => 'sub', 'parent_role_id' => $guruId],
            ['name' => 'struktural', 'display_name' => 'Struktural (Kepsek / Waka / BK)', 'description' => 'Sub-role guru struktural: memantau rekap sikap, poin, dan laporan seluruh kelas', 'type' => 'sub', 'parent_role_id' => $guruId],
            ['name' => 'guru_mapel', 'display_name' => 'Guru Mata Pelajaran', 'description' => 'Sub-role guru: mengajar mata pelajaran tertentu', 'type' => 'sub', 'parent_role_id' => $guruId],
            ['name' => 'guru_piket', 'display_name' => 'Guru Piket', 'description' => 'Sub-role guru: mencatat keterlambatan pagi & istirahat', 'type' => 'sub', 'parent_role_id' => $guruId],
            ['name' => 'sekretaris', 'display_name' => 'Sekretaris Kelas', 'description' => 'Sub-role siswa: mencatat kehadiran/absensi harian kelas', 'type' => 'sub', 'parent_role_id' => $siswaId],
        ];

        foreach ($subRoles as $role) {
            DB::table('roles')->updateOrInsert(
                ['name' => $role['name']],
                array_merge($role, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }

        // === Pass 3: tandai role bawaan sebagai sistem & isi hak akses default ===
        DB::table('roles')
            ->whereIn('name', ['admin', 'guru', 'siswa', 'wali_kelas', 'struktural', 'guru_mapel', 'guru_piket', 'sekretaris'])
            ->update(['is_system' => true]);

        foreach (DB::table('roles')->where('type', 'sub')->where('is_system', true)->get() as $role) {
            foreach (Permissions::defaultsFor($role->name) as $key) {
                DB::table('role_permissions')->insertOrIgnore(['role_id' => $role->id, 'permission' => $key]);
            }
        }
    }
}
