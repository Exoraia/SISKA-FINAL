<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('users')) {
            return;
        }

        $targets = DB::table('users')
            ->whereIn('role', ['admin', 'sekretaris'])
            ->where('email', 'like', '%@portal-sekolah.test')
            ->orderBy('id')
            ->get(['id', 'email']);

        foreach ($targets as $user) {
            $newEmail = preg_replace('/@portal-sekolah\.test$/i', '@ski.sch.id', (string) $user->email);
            if (!$newEmail || $newEmail === $user->email) {
                continue;
            }

            $exists = DB::table('users')
                ->where('email', $newEmail)
                ->where('id', '!=', $user->id)
                ->exists();

            if ($exists) {
                continue;
            }

            DB::table('users')
                ->where('id', $user->id)
                ->update([
                    'email'      => $newEmail,
                    'updated_at' => now(),
                ]);
        }
    }

    public function down(): void
    {
        // Tidak membalikkan email ke domain uji coba lama.
    }
};
