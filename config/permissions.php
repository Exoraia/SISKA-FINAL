<?php

/**
 * Matriks Hak Akses Terpusat (Role-Based & Contextual Access Control).
 *
 * Prinsip:
 * - Administrator memiliki akses penuh ke seluruh pengelolaan data induk dan konfigurasi.
 * - Guru Mapel hanya dapat mengelola penilaian pada pasangan kelas & mapel yang diampunya.
 * - Wali Kelas memantau rekap kehadiran, nilai semester, dan sikap pada kelas binaannya.
 * - Guru Piket memantau dan mengoreksi absensi harian seluruh kelas.
 * - Sekretaris Kelas (Siswa) dibatasi HANYA untuk mengisi absensi harian kelasnya sendiri
 *   pada hari berjalan (tidak memiliki akses ke menu rekap kehadiran lintas waktu).
 */
return [
    'roles' => [
        'admin' => [
            'display_name' => 'Administrator',
            'type' => 'main',
            'permissions' => ['*'],
        ],
        'guru' => [
            'display_name' => 'Guru',
            'type' => 'main',
            'permissions' => [],
        ],
        'siswa' => [
            'display_name' => 'Siswa',
            'type' => 'main',
            'permissions' => [],
        ],
        'wali_kelas' => [
            'display_name' => 'Wali Kelas',
            'type' => 'sub',
            'parent' => 'guru',
            'permissions' => [
                'guru.wali-kelas',
                'guru.wali-kelas.siswa',
                'guru.wali-kelas.kehadiran',
                'guru.wali-kelas.sikap',
                'guru.wali-kelas.laporan',
            ],
        ],
        'guru_mapel' => [
            'display_name' => 'Guru Mata Pelajaran',
            'type' => 'sub',
            'parent' => 'guru',
            'permissions' => [
                'guru.mapel.nilai',
                'guru.mapel.sikap',
            ],
        ],
        'guru_piket' => [
            'display_name' => 'Guru Piket',
            'type' => 'sub',
            'parent' => 'guru',
            'permissions' => [
                'guru.piket.absensi',
            ],
        ],
        'sekretaris' => [
            'display_name' => 'Sekretaris Kelas',
            'type' => 'sub',
            'parent' => 'siswa',
            'permissions' => [
                'siswa.sekretaris.absensi',
            ],
        ],
    ],
];

