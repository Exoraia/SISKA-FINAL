<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Akun Administrator
        $adminId = DB::table('users')->insertGetId([
            'name' => 'Administrator',
            'email' => 'admin@portal-sekolah.test',
            'password' => Hash::make('password'),
            'nip' => 'ADM001',
            'code' => 'ADM',
            'role' => 'admin',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($adminId, ['admin']);

        // 2. Akun Guru (Wali Kelas + Guru Mapel)
        $waliKelasId = DB::table('users')->insertGetId([
            'name' => 'Wali Kelas',
            'email' => 'walikelas@portal-sekolah.test',
            'password' => Hash::make('password'),
            'nip' => 'GRU001',
            'code' => 'WK',
            'role' => 'wali_kelas',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($waliKelasId, ['guru', 'guru_mapel', 'wali_kelas']);

        // 3. Akun Guru Mapel
        $guruMapelId = DB::table('users')->insertGetId([
            'name' => 'Guru Mapel',
            'email' => 'gurumapel@portal-sekolah.test',
            'password' => Hash::make('password'),
            'nip' => 'GRU002',
            'code' => 'GM',
            'role' => 'guru',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($guruMapelId, ['guru', 'guru_mapel']);

        // 4. Akun Guru Piket (Password: 123456)
        $piketId = DB::table('users')->insertGetId([
            'name' => 'Guru Piket',
            'email' => 'piket@portal-sekolah.test',
            'password' => Hash::make('123456'),
            'nip' => 'PKT001',
            'code' => 'PKT',
            'role' => 'guru_piket',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($piketId, ['guru', 'guru_piket']);

        // 5. Akun Sekretaris Siswa (Password: 1234)
        $sekretarisId = DB::table('users')->insertGetId([
            'name' => 'Sekretaris Kelas',
            'email' => 'sekretaris@portal-sekolah.test',
            'password' => Hash::make('1234'),
            'nip' => null,
            'code' => null,
            'role' => 'sekretaris',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($sekretarisId, ['siswa', 'sekretaris']);

        // 6. Akun Siswa Biasa
        $siswaId = DB::table('users')->insertGetId([
            'name' => 'Siswa',
            'email' => 'siswa@portal-sekolah.test',
            'password' => Hash::make('password'),
            'nip' => null,
            'code' => null,
            'role' => 'siswa',
            'is_active' => true,
            'email_verified_at' => now(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        $this->assignRoles($siswaId, ['siswa']);
    }

    /**
     * Assign multiple roles to a user by role names.
     */
    private function assignRoles(int $userId, array $roleNames): void
    {
        foreach ($roleNames as $roleName) {
            $role = DB::table('roles')->where('name', $roleName)->first();
            if ($role) {
                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $userId,
                    'role_id' => $role->id,
                ]);
            }
        }
    }
}
