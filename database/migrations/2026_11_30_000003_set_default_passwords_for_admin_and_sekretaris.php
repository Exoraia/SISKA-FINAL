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
            ->where('role', 'admin')
            ->update([
                'password'   => Hash::make('123456'),
                'updated_at' => now(),
            ]);

        DB::table('users')
            ->where('role', 'sekretaris')
            ->update([
                'password'   => Hash::make('password'),
                'updated_at' => now(),
            ]);
    }

    public function down(): void
    {
        // Tidak membalikkan perubahan password.
    }
};
