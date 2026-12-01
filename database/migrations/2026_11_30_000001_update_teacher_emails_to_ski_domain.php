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

        $teachers = DB::table('users')
            ->where('role', 'guru')
            ->where('email', 'like', 'guru%@portal-sekolah.test')
            ->where('email', '!=', 'gurumapel@portal-sekolah.test')
            ->orderBy('id')
            ->get(['id', 'name', 'email']);

        foreach ($teachers as $teacher) {
            $localPart = strtolower(trim((string) $teacher->name));
            $localPart = preg_replace('/[^a-z0-9\s]+/', '', $localPart) ?? $localPart;
            $localPart = preg_replace('/\s+/', '.', trim($localPart)) ?? $localPart;

            if ($localPart === '') {
                continue;
            }

            $baseEmail = "{$localPart}@ski.sch.id";
            $finalEmail = $baseEmail;
            $suffix = 2;

            while (
                DB::table('users')
                    ->where('email', $finalEmail)
                    ->where('id', '!=', $teacher->id)
                    ->exists()
            ) {
                $finalEmail = "{$localPart}{$suffix}@ski.sch.id";
                $suffix++;
            }

            DB::table('users')
                ->where('id', $teacher->id)
                ->update([
                    'email'      => $finalEmail,
                    'updated_at' => now(),
                ]);
        }
    }

    public function down(): void
    {
        // Tidak membalikkan email guru ke domain uji coba lama.
    }
};
