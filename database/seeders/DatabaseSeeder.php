<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            RoleSeeder::class,
            SettingSeeder::class,
            ClassLevelSeeder::class,
        ]);

        if (app()->environment(['local', 'testing'])) {
            $this->call([
                AdminSeeder::class,
                CsvDataSeeder::class,
                SecretarySeeder::class,
                ClassroomDataFillerSeeder::class,
                GuruMapelSeeder::class,
            ]);
        }
    }
}
