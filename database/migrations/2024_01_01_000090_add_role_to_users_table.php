<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'role')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('role', 50)->default('guru')->after('phone');
            });
        }

        // Backfill data role untuk seluruh user yang sudah ada
        try {
            $users = \App\Models\User::with('roles')->get();
            foreach ($users as $user) {
                $subRole = $user->roles->where('type', 'sub')->first();
                $mainRole = $user->roles->where('type', 'main')->first();
                $roleName = $subRole?->name ?? $mainRole?->name ?? 'guru';
                \Illuminate\Support\Facades\DB::table('users')
                    ->where('id', $user->id)
                    ->update(['role' => $roleName]);
            }
        } catch (\Throwable $e) {
            // Ignore if seeding hasn't occurred yet
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasColumn('users', 'role')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('role');
            });
        }
    }
};
