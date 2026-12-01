<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('settings')) {
            return;
        }

        $existing = DB::table('settings')->where('key', 'discipline.predicate_bands')->first();
        $legacy = json_encode(['Sangat Baik' => 90, 'Baik' => 75, 'Cukup' => 60]);

        if (!$existing || trim((string) $existing->value) === $legacy) {
            DB::table('settings')->updateOrInsert(
                ['key' => 'discipline.predicate_bands'],
                [
                    'group'       => 'discipline',
                    'value'       => json_encode(['Sangat Baik' => 90, 'Baik' => 60, 'Cukup' => 0]),
                    'type'        => 'json',
                    'description' => 'Batas nilai predikat sikap: Sangat Baik (>=90), Baik (>=60), Cukup (<60)',
                    'updated_at'  => now(),
                    'created_at'  => $existing->created_at ?? now(),
                ]
            );
        }
    }

    public function down(): void
    {
        //
    }
};
