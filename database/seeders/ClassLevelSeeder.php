<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class ClassLevelSeeder extends Seeder
{
    public function run(): void
    {
        $levels = [
            ['name' => 'X', 'order' => 1, 'requires_program' => false],
            ['name' => 'XI', 'order' => 2, 'requires_program' => true],
            ['name' => 'XII', 'order' => 3, 'requires_program' => true],
        ];

        $hasRequiresProgram = \Illuminate\Support\Facades\Schema::hasColumn('class_levels', 'requires_program');

        foreach ($levels as $level) {
            $data = $level;
            if (!$hasRequiresProgram) {
                unset($data['requires_program']);
            }
            DB::table('class_levels')->updateOrInsert(
                ['name' => $level['name']],
                array_merge($data, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }

        if (\Illuminate\Support\Facades\Schema::hasTable('class_programs')) {
            $defaultPrograms = [
                ['code' => 'MIPA', 'name' => 'MIPA (Sains & Matematika)', 'description' => 'Peminatan Matematika dan Ilmu Pengetahuan Alam'],
                ['code' => 'IPS', 'name' => 'IPS (Sosial & Ekonomi)', 'description' => 'Peminatan Ilmu Pengetahuan Sosial dan Ekonomi'],
                ['code' => 'BAHASA', 'name' => 'Bahasa & Budaya', 'description' => 'Peminatan Bahasa, Sastra, dan Budaya'],
                ['code' => 'SAINTEK', 'name' => 'Kurikulum Merdeka - Saintek', 'description' => 'Kelompok Mapel Pilihan Sains & Teknologi'],
                ['code' => 'SOSHUM', 'name' => 'Kurikulum Merdeka - Soshum', 'description' => 'Kelompok Mapel Pilihan Sosial & Humaniora'],
            ];

            foreach ($defaultPrograms as $prog) {
                DB::table('class_programs')->updateOrInsert(
                    ['code' => $prog['code']],
                    array_merge($prog, [
                        'is_active' => true,
                        'created_at' => now(),
                        'updated_at' => now(),
                    ])
                );
            }
        }
    }
}
