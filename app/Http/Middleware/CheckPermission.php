<?php

namespace App\Http\Middleware;

use App\Support\Permissions;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Membuka route sesuai hak akses (permission) yang diatur admin lewat Kelola Role.
 * Key permission dicocokkan dengan nama route (lihat App\Support\Permissions).
 * Administrator selalu lolos.
 */
class CheckPermission
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (!$user) {
            return redirect()->route('login');
        }

        $routeName = (string) ($request->route()?->getName() ?? '');

        // Blokir akses URL langsung ke modul Fase 2 yang sedang dibekukan (scope freeze)
        if ($routeName === 'siswa.sekretaris.rekap') {
            abort(403, 'Akses Rekap Kehadiran khusus untuk Wali Kelas dan Guru Piket.');
        }
        if ((str_starts_with($routeName, 'guru.mapel.pelanggaran') || $routeName === 'guru.wali-kelas.pelanggaran') && !config('features.discipline', false)) {
            abort(404);
        }
        if (str_starts_with($routeName, 'guru.mapel.prestasi') && !config('features.achievements', false)) {
            abort(404);
        }
        if ((str_starts_with($routeName, 'guru.piket.keterlambatan') || str_starts_with($routeName, 'guru.piket.rekap')) && !config('features.lateness', false)) {
            abort(404);
        }

        // Semua guru dapat mengakses Rekap / List Siswa Terlambat serta mengubah/menghapus catatan keterlambatan langsung
        if (in_array($routeName, ['guru.piket.rekap', 'guru.piket.keterlambatan.update', 'guru.piket.keterlambatan.destroy'], true) && $user->isGuru()) {
            return $next($request);
        }

        if (in_array($routeName, ['guru.wali-kelas.laporan.pdf', 'guru.wali-kelas.rapor-nilai.pdf', 'guru.wali-kelas.laporan.excel', 'guru.wali-kelas.surat-peringatan.pdf'], true)) {
            if ($user->hasPermission('guru.wali-kelas') || $user->hasPermission('guru.struktural.rekap')) {
                return $next($request);
            }
            abort(403, 'Anda tidak memiliki akses ke halaman ini.');
        }

        $key = Permissions::keyForRoute($routeName);

        if ($key !== null && !$user->hasPermission($key)) {
            abort(403, 'Anda tidak memiliki akses ke halaman ini.');
        }

        return $next($request);
    }
}
