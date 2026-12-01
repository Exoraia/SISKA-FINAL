<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $legacyMap = [
            'kebersihan' => 'peduli',
            'kesehatan'  => 'peduli',
        ];

        foreach ($legacyMap as $old => $new) {
            if (Schema::hasTable('violation_types') && Schema::hasColumn('violation_types', 'aspect')) {
                DB::table('violation_types')->where('aspect', $old)->update(['aspect' => $new]);
            }
            if (Schema::hasTable('attitude_assessments') && Schema::hasColumn('attitude_assessments', 'aspect')) {
                DB::table('attitude_assessments')->where('aspect', $old)->update(['aspect' => $new]);
            }
        }
    }

    public function down(): void
    {
        // Pemetaan ulang tidak dibalikkan untuk menjaga konsistensi data 7 aspek baru.
    }
};
