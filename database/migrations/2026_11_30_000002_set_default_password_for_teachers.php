<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('users')) {
            return;
        }

        DB::table('users')
            ->where('role', 'guru')
            ->where('email', 'like', '%@ski.sch.id')
            ->update([
                'password'   => Hash::make('1234'),
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Tidak membalikkan perubahan password.
    }
};
