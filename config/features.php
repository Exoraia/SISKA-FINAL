<?php

/**
 * Konfigurasi Saklar Fitur (Feature Flags) untuk Pengendalian Ruang Lingkup (Scope).
 *
 * Fase 1 (MVP Inti):
 *  - Fokus utama pada Fondasi Data Induk, Absensi Sesi Mengajar, dan Penilaian Akademik/Sikap.
 *
 * Fase 2 (Aktif Selektif):
 *  - Fitur pelanggaran, prestasi, dan keterlambatan gerbang dikendalikan oleh saklar fitur di bawah ini.
 */
return [
    // Modul Inti MVP (Fase 1 - Aktif)
    'attendance' => env('FEATURE_ATTENDANCE', true),
    'grading' => env('FEATURE_GRADING', true),
    'attitude' => false,

    // Modul Lanjutan
    'discipline' => env('FEATURE_DISCIPLINE', true),
    'achievements' => env('FEATURE_ACHIEVEMENTS', false),
    'lateness' => env('FEATURE_LATENESS', true),
];

