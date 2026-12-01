<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class SettingSeeder extends Seeder
{
    public function run(): void
    {
        $settings = [
            // Bobot Nilai
            ['group' => 'grades', 'key' => 'grades.task_weight', 'value' => '30', 'type' => 'integer', 'description' => 'Bobot nilai tugas (%)'],
            ['group' => 'grades', 'key' => 'grades.uh_weight', 'value' => '40', 'type' => 'integer', 'description' => 'Bobot nilai UH (%)'],
            ['group' => 'grades', 'key' => 'grades.block_weight', 'value' => '30', 'type' => 'integer', 'description' => 'Bobot nilai blok (%)'],
            ['group' => 'grades', 'key' => 'grades.kkm_default', 'value' => '75', 'type' => 'integer', 'description' => 'KKM default'],

            // Umum
            ['group' => 'general', 'key' => 'general.school_name', 'value' => 'SMA Kristen Immanuel', 'type' => 'string', 'description' => 'Nama sekolah'],
            ['group' => 'general', 'key' => 'general.school_logo', 'value' => '', 'type' => 'string', 'description' => 'Path logo sekolah'],
        ];

        foreach ($settings as $setting) {
            DB::table('settings')->updateOrInsert(
                ['key' => $setting['key']],
                array_merge($setting, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }
    }
}
