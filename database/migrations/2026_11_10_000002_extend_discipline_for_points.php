<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('violations', 'subject_id')) {
            Schema::table('violations', function (Blueprint $table) {
                $table->foreignId('subject_id')
                    ->nullable()
                    ->after('violation_type_id')
                    ->constrained('subjects')
                    ->nullOnDelete();
                $table->string('source', 20)->default('mapel')->after('subject_id');
            });
        }

        if (!Schema::hasColumn('violation_types', 'aspect')) {
            Schema::table('violation_types', function (Blueprint $table) {
                $table->string('aspect', 30)->default('disiplin')->after('category');
            });
        }

        // Seed pengaturan default poin sikap (Saldo 100 Poin)
        $defaultSettings = [
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_alpha',
                'value'       => '5',
                'type'        => 'integer',
                'description' => 'Potongan poin per hari Alpa (tanpa keterangan)',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_late_pagi',
                'value'       => '2',
                'type'        => 'integer',
                'description' => 'Potongan poin per keterlambatan pagi',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.points_late_istirahat',
                'value'       => '2',
                'type'        => 'integer',
                'description' => 'Potongan poin per keterlambatan siang/istirahat',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.sp_thresholds',
                'value'       => json_encode([75, 50, 25]),
                'type'        => 'json',
                'description' => 'Batas ambang sisa poin pemicu SP1, SP2, SP3',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.predicate_bands',
                'value'       => json_encode([
                    'Sangat Baik' => 90,
                    'Baik'        => 75,
                    'Cukup'       => 60,
                ]),
                'type'        => 'json',
                'description' => 'Batas minimum sisa poin untuk saran predikat sikap',
            ],
            [
                'group'       => 'discipline',
                'key'         => 'discipline.period_scope',
                'value'       => 'semester',
                'type'        => 'string',
                'description' => 'Cakupan perhitungan poin: semester atau tahun',
            ],
        ];

        foreach ($defaultSettings as $s) {
            DB::table('settings')->updateOrInsert(
                ['key' => $s['key']],
                array_merge($s, [
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('violations', 'subject_id')) {
            Schema::table('violations', function (Blueprint $table) {
                $table->dropConstrainedForeignId('subject_id');
                $table->dropColumn('source');
            });
        }

        if (Schema::hasColumn('violation_types', 'aspect')) {
            Schema::table('violation_types', function (Blueprint $table) {
                $table->dropColumn('aspect');
            });
        }
    }
};

