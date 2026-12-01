<?php

namespace Database\Seeders;

use App\Models\Classroom;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SecretarySeeder extends Seeder
{
    /**
     * Seed akun sekretaris untuk setiap kelas.
     */
    public function run(): void
    {
        $roleSiswa = Role::where('name', 'siswa')->first();
        $roleSekretaris = Role::where('name', 'sekretaris')->first();

        $classrooms = Classroom::orderBy('id')->get();

        if ($classrooms->isEmpty()) {
            $this->command->warn('Tidak ada data kelas ditemukan.');
            return;
        }

        $this->command->info("Membuat akun sekretaris untuk {$classrooms->count()} kelas...");

        $createdAccounts = [];

        foreach ($classrooms as $classroom) {
            $name = trim($classroom->name);

            // Parsing kode kelas (contoh: "X A" -> "10a", "XI E" -> "11e", "XII H" -> "12h")
            if (preg_match('/^(XII|XI|X)\s*([A-Za-z0-9]+)$/i', $name, $matches)) {
                $levelMap = ['X' => '10', 'XI' => '11', 'XII' => '12'];
                $levelNum = $levelMap[strtoupper($matches[1])] ?? strtolower($matches[1]);
                $section = strtolower($matches[2]);
                $code = $levelNum . $section;
            } else {
                $code = Str::slug($name, '');
            }

            $email = "sekretaris.{$code}@portal-sekolah.test";
            $userName = "Sekretaris {$classroom->name}";
            $userCode = 'SEK-' . strtoupper($code);

            $user = User::updateOrCreate(
                ['email' => $email],
                [
                    'name' => $userName,
                    'password' => Hash::make('1234'),
                    'code' => $userCode,
                    'role' => 'sekretaris',
                    'is_active' => true,
                    'email_verified_at' => now(),
                ]
            );

            // Attach roles
            if ($roleSiswa) {
                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $user->id,
                    'role_id' => $roleSiswa->id,
                ]);
            }

            if ($roleSekretaris) {
                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $user->id,
                    'role_id' => $roleSekretaris->id,
                ]);
            }

            // Hubungkan sekretaris ke kelas dan catat di class_officers per Tahun Ajaran (setiap naik kelas)
            $classroom->update(['secretary_id' => $user->id]);

            if (\Illuminate\Support\Facades\Schema::hasTable('class_officers')) {
                \App\Models\ClassOfficer::updateOrCreate(
                    [
                        'classroom_id'     => $classroom->id,
                        'academic_year_id' => $classroom->academic_year_id,
                        'position'         => 'sekretaris',
                    ],
                    [
                        'user_id'   => $user->id,
                        'is_active' => true,
                    ]
                );
            }

            $createdAccounts[] = [
                'kelas' => $classroom->name,
                'email' => $email,
                'password' => '1234',
            ];
        }

        // Pastikan akun default umum 'sekretaris@portal-sekolah.test' juga terhubung ke kelas pertama
        $defaultSecretary = User::where('email', 'sekretaris@portal-sekolah.test')->first();
        if ($defaultSecretary && $classrooms->isNotEmpty()) {
            $defaultSecretary->update(['role' => 'sekretaris']);
            if ($roleSiswa) {
                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $defaultSecretary->id,
                    'role_id' => $roleSiswa->id,
                ]);
            }
            if ($roleSekretaris) {
                DB::table('role_user')->insertOrIgnore([
                    'user_id' => $defaultSecretary->id,
                    'role_id' => $roleSekretaris->id,
                ]);
            }
        }

        $this->command->info("Selesai! {$classrooms->count()} akun sekretaris kelas berhasil dibuat.");
    }
}
