<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('attitude_assessments') && Schema::hasColumn('attitude_assessments', 'subject_id')) {
            Schema::table('attitude_assessments', function (Blueprint $table) {
                $table->unsignedBigInteger('subject_id')->nullable()->change();
            });
        }

        if (Schema::hasTable('settings')) {
            $existing = DB::table('settings')->where('key', 'discipline.sp_thresholds')->first();
            $legacyValues = [
                json_encode([75, 50, 25]),
                '[75, 50, 25]',
            ];

            if (!$existing || in_array(trim((string) $existing->value), $legacyValues, true)) {
                DB::table('settings')->updateOrInsert(
                    ['key' => 'discipline.sp_thresholds'],
                    [
                        'group'       => 'discipline',
                        'value'       => json_encode([70, 59, 39]),
                        'type'        => 'json',
                        'description' => 'Batas ambang sisa poin pemicu SP1 (60-70), SP2 (40-59), SP3 (<40)',
                        'updated_at'  => now(),
                        'created_at'  => $existing->created_at ?? now(),
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        // Tidak memaksa kembali ke NOT NULL agar data sikap Wali Kelas tanpa subject_id tetap aman.
    }
};
