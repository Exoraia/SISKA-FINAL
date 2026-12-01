<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('violation_types') && Schema::hasColumn('violation_types', 'validity_period')) {
            // Pengurangan poin >= 30 berlaku selama 1 tahun (12 bulan sejak kasus tercatat)
            DB::table('violation_types')
                ->where('score', '>=', 30)
                ->update([
                    'validity_period' => '1_tahun',
                    'updated_at'      => now(),
                ]);

            // Pengurangan poin < 30 berlaku selama 1 semester berjalan
            DB::table('violation_types')
                ->where('score', '<', 30)
                ->update([
                    'validity_period' => 'semester',
                    'updated_at'      => now(),
                ]);
        }

        if (Schema::hasTable('settings')) {
            DB::table('settings')->updateOrInsert(
                ['key' => 'discipline.period_scope'],
                [
                    'group'       => 'discipline',
                    'value'       => 'semester',
                    'type'        => 'string',
                    'description' => 'Cakupan dasar akumulasi poin (< 30 poin berlaku 1 semester berjalan; >= 30 poin berlaku 12 bulan sejak tercatat)',
                    'updated_at'  => now(),
                ]
            );
        }
    }

    public function down(): void
    {
        // Tidak ada rollback destruktif agar aturan durasi tetap konsisten.
    }
};

