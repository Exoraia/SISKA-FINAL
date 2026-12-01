<?php

namespace App\Support;

/**
 * Katalog hak akses (permission) berbasis menu.
 *
 * Satu permission = satu menu. Key permission sama dengan nama route menu
 * (contoh: guru.piket.keterlambatan), sehingga seluruh sub-route-nya
 * (…keterlambatan.store, …keterlambatan.update, dst) ikut dilindungi.
 */
class Permissions
{
    /**
     * @return array<int, array{group:string,label:string,icon:string,items:array<int,array{key:string,label:string,href:string,icon:string}>}>
     */
    public static function catalog(): array
    {
        $mapelItems = [];
        if (config('features.grading', true)) {
            $mapelItems[] = ['key' => 'guru.mapel.nilai', 'label' => 'Input Nilai', 'href' => '/guru/mapel/nilai', 'icon' => '✏️'];
        }
        if (config('features.discipline', true)) {
            $mapelItems[] = ['key' => 'guru.mapel.pelanggaran', 'label' => 'Catat Pelanggaran', 'href' => '/guru/mapel/pelanggaran', 'icon' => '⚠️'];
        }
        if (config('features.achievements', false)) {
            $mapelItems[] = ['key' => 'guru.mapel.prestasi', 'label' => 'Prestasi Siswa', 'href' => '/guru/mapel/prestasi', 'icon' => '🏆'];
        }

        $piketItems = [];
        if (config('features.lateness', false)) {
            $piketItems[] = ['key' => 'guru.piket.keterlambatan', 'label' => 'Catat Keterlambatan', 'href' => '/guru/piket/keterlambatan', 'icon' => '🕐'];
            $piketItems[] = ['key' => 'guru.piket.rekap', 'label' => 'Rekap Terlambat', 'href' => '/guru/piket/rekap', 'icon' => '📊'];
        }

        return [
            [
                'group' => 'wali_kelas',
                'label' => 'Wali Kelas',
                'icon' => '🏫',
                'items' => [
                    ['key' => 'guru.wali-kelas', 'label' => 'Rekap Kelas', 'href' => '/guru/wali-kelas/siswa', 'icon' => '📋'],
                ],
            ],
            [
                'group' => 'struktural',
                'label' => 'Struktural (Kepsek / Waka / BK)',
                'icon' => '🏛️',
                'items' => [
                    ['key' => 'guru.struktural.rekap', 'label' => 'Pantau Sikap & Poin', 'href' => '/guru/struktural/rekap', 'icon' => '📊'],
                ],
            ],
            [
                'group' => 'guru_mapel',
                'label' => 'Guru Mata Pelajaran',
                'icon' => '📚',
                'items' => $mapelItems,
            ],
            [
                'group' => 'guru_piket',
                'label' => 'Guru Piket',
                'icon' => '⏰',
                'items' => $piketItems,
            ],
            [
                'group' => 'sekretaris',
                'label' => 'Sekretaris Kelas',
                'icon' => '📝',
                'items' => [
                    ['key' => 'siswa.sekretaris.absensi', 'label' => 'Input Absensi', 'href' => '/siswa/sekretaris/absensi', 'icon' => '✅'],
                ],
            ],
        ];
    }

    /** Semua item menu (flat), key => item. */
    public static function items(): array
    {
        $flat = [];
        foreach (self::catalog() as $group) {
            foreach ($group['items'] as $item) {
                $flat[$item['key']] = $item + ['group' => $group['group']];
            }
        }

        // Alias kompatibilitas jika masih ada referensi sub-route wali kelas
        if (isset($flat['guru.wali-kelas'])) {
            $base = $flat['guru.wali-kelas'];
            $flat['guru.wali-kelas.siswa'] = $base;
            $flat['guru.wali-kelas.kehadiran'] = $base;
            $flat['guru.wali-kelas.sikap'] = $base;
            $flat['guru.wali-kelas.pelanggaran'] = $base;
            $flat['guru.wali-kelas.keterlambatan'] = $base;
            $flat['guru.wali-kelas.surat-peringatan'] = $base;
            $flat['guru.wali-kelas.surat-peringatan.pdf'] = $base;
            $flat['guru.wali-kelas.laporan'] = $base;
            $flat['guru.wali-kelas.rekap'] = $base;
        }

        return $flat;
    }

    /** Semua key permission yang valid. */
    public static function keys(): array
    {
        return array_keys(self::items());
    }

    /**
     * Cari key permission yang melindungi sebuah nama route.
     * Contoh: guru.piket.keterlambatan.store → guru.piket.keterlambatan
     */
    public static function keyForRoute(?string $routeName): ?string
    {
        if (!$routeName) {
            return null;
        }

        if ($routeName === 'guru.wali-kelas' || str_starts_with($routeName, 'guru.wali-kelas.')) {
            return 'guru.wali-kelas';
        }

        foreach (self::keys() as $key) {
            if ($routeName === $key || str_starts_with($routeName, $key . '.')) {
                return $key;
            }
        }

        return null;
    }

    /** Default permission untuk role bawaan: seluruh menu pada grup-nya. */
    public static function defaultsFor(string $roleName): array
    {
        foreach (self::catalog() as $group) {
            if ($group['group'] === $roleName) {
                return array_column($group['items'], 'key');
            }
        }

        return [];
    }
}
