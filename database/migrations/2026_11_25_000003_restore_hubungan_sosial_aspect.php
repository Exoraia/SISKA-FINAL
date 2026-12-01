<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('violation_types') && Schema::hasColumn('violation_types', 'aspect')) {
            DB::table('violation_types')
                ->where('description', 'like', 'Kategori Hubungan Sosial%')
                ->update([
                    'aspect'     => 'hubungan_sosial',
                    'updated_at' => now(),
                ]);
        }
    }

    public function down(): void
    {
        // Tidak membalikkan pemulihan aspek hubungan_sosial.
    }
};
