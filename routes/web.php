<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Sekretaris\AbsensiController as SekretarisAbsensiController;
use Illuminate\Support\Facades\Route;

Route::get('/', [DashboardController::class, 'home']);

Route::get('/dashboard', [DashboardController::class, 'index'])
    ->middleware(['auth', 'verified'])
    ->name('dashboard');

Route::redirect('/theme', '/dashboard');

// Redirect legacy settings URLs ke dashboard agar tidak 404
Route::redirect('/admin/settings', '/dashboard');
Route::redirect('/settings', '/dashboard');

Route::get('/maintenance', [DashboardController::class, 'maintenance'])->name('maintenance');

// Peran Sekretaris Kelas
Route::middleware(['auth', 'verified', 'permission'])
    ->prefix('siswa/sekretaris')
    ->name('siswa.sekretaris.')
    ->group(function () {
        Route::get('absensi', [SekretarisAbsensiController::class, 'index'])->name('absensi');
        Route::post('absensi', [SekretarisAbsensiController::class, 'store'])->name('absensi.store');
    });

// Peran Guru Mapel
Route::middleware(['auth', 'verified', 'permission'])
    ->prefix('guru/mapel')
    ->name('guru.mapel.')
    ->group(function () {
        // Input Nilai (tugas, UH, PTS, PAS)
        Route::get('nilai', [\App\Http\Controllers\Mapel\NilaiController::class, 'index'])->name('nilai');
        Route::post('nilai', [\App\Http\Controllers\Mapel\NilaiController::class, 'store'])->name('nilai.store');
        Route::post('nilai/import', [\App\Http\Controllers\Mapel\NilaiController::class, 'importCsv'])->name('nilai.import');
        Route::delete('nilai', [\App\Http\Controllers\Mapel\NilaiController::class, 'destroy'])->name('nilai.destroy');

        // Prestasi Siswa (lomba, pembimbing)
        Route::get('prestasi', [\App\Http\Controllers\Mapel\PrestasiController::class, 'index'])->name('prestasi');
        Route::get('prestasi/students', [\App\Http\Controllers\Mapel\PrestasiController::class, 'students'])->name('prestasi.students');
        Route::post('prestasi', [\App\Http\Controllers\Mapel\PrestasiController::class, 'store'])->name('prestasi.store');
        Route::put('prestasi/{achievement}', [\App\Http\Controllers\Mapel\PrestasiController::class, 'update'])->name('prestasi.update');
        Route::delete('prestasi/{achievement}', [\App\Http\Controllers\Mapel\PrestasiController::class, 'destroy'])->name('prestasi.destroy');

        // Laporan Siswa Bermasalah (pelanggaran)
        Route::get('pelanggaran', [\App\Http\Controllers\Mapel\PelanggaranController::class, 'index'])->name('pelanggaran');
        Route::get('pelanggaran/students', [\App\Http\Controllers\Mapel\PelanggaranController::class, 'students'])->name('pelanggaran.students');
        Route::post('pelanggaran', [\App\Http\Controllers\Mapel\PelanggaranController::class, 'store'])->name('pelanggaran.store');
        Route::put('pelanggaran/{violation}', [\App\Http\Controllers\Mapel\PelanggaranController::class, 'update'])->name('pelanggaran.update');
        Route::delete('pelanggaran/{violation}', [\App\Http\Controllers\Mapel\PelanggaranController::class, 'destroy'])->name('pelanggaran.destroy');
    });

// Peran Guru Piket
Route::middleware(['auth', 'verified', 'permission'])
    ->prefix('guru/piket')
    ->name('guru.piket.')
    ->group(function () {
        // Catat Keterlambatan
        Route::get('keterlambatan', [\App\Http\Controllers\Piket\KeterlambatanController::class, 'index'])->name('keterlambatan');
        Route::get('keterlambatan/students', [\App\Http\Controllers\Piket\KeterlambatanController::class, 'students'])->name('keterlambatan.students');
        Route::post('keterlambatan', [\App\Http\Controllers\Piket\KeterlambatanController::class, 'store'])->name('keterlambatan.store');
        Route::put('keterlambatan/{lateness}', [\App\Http\Controllers\Piket\KeterlambatanController::class, 'update'])->name('keterlambatan.update');
        Route::delete('keterlambatan/{lateness}', [\App\Http\Controllers\Piket\KeterlambatanController::class, 'destroy'])->name('keterlambatan.destroy');

        // Rekap Terlambat
        Route::get('rekap', [\App\Http\Controllers\Piket\RekapController::class, 'index'])->name('rekap');
    });

// Peran Wali Kelas
Route::middleware(['auth', 'verified', 'permission'])
    ->prefix('guru/wali-kelas')
    ->name('guru.wali-kelas.')
    ->group(function () {
        Route::get('/', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'siswa'])->name('index');
        Route::get('rekap', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'siswa'])->name('rekap');
        Route::get('siswa', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'siswa'])->name('siswa');
        Route::get('kehadiran', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'kehadiran'])->name('kehadiran');
        Route::post('kehadiran', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'storeAttendance'])->name('kehadiran.store');
        Route::get('sikap', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'sikap'])->name('sikap');
        Route::post('sikap-bulk', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'storeAttitudeBulk'])->name('sikap.bulk');
        Route::post('lock-grades', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'toggleLockGrades'])->name('lock-grades');
        Route::get('pelanggaran', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'pelanggaran'])->name('pelanggaran');
        Route::get('keterlambatan', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'keterlambatan'])->name('keterlambatan');
        Route::get('surat-peringatan', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'suratPeringatan'])->name('surat-peringatan');
        Route::get('surat-peringatan/pdf', [\App\Http\Controllers\WaliKelas\ExportController::class, 'pdfSuratPeringatan'])->name('surat-peringatan.pdf');
        Route::get('laporan', [\App\Http\Controllers\WaliKelas\WaliKelasController::class, 'laporan'])->name('laporan');
        Route::get('laporan/pdf', [\App\Http\Controllers\WaliKelas\ExportController::class, 'pdfSikap'])->name('laporan.pdf');
        Route::get('laporan-nilai/pdf', [\App\Http\Controllers\WaliKelas\ExportController::class, 'pdfRaporNilai'])->name('rapor-nilai.pdf');
        Route::get('laporan/excel', [\App\Http\Controllers\WaliKelas\ExportController::class, 'excelSikap'])->name('laporan.excel');
    });

// Peran Struktural (Kepala Sekolah, Waka, BK - Akses Baca Seluruh Kelas)
Route::middleware(['auth', 'verified', 'permission'])
    ->prefix('guru/struktural')
    ->name('guru.struktural.')
    ->group(function () {
        Route::get('rekap', [\App\Http\Controllers\Struktural\RekapController::class, 'index'])->name('rekap');
    });

// Peran Administrator (Super)
Route::middleware(['auth', 'verified', 'role:admin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('users', [\App\Http\Controllers\Admin\UserController::class, 'index'])->name('users');
        Route::post('users', [\App\Http\Controllers\Admin\UserController::class, 'store'])->name('users.store');
        Route::put('users/{user}/roles', [\App\Http\Controllers\Admin\UserController::class, 'updateRoles'])->name('users.updateRoles');
        Route::put('users/{user}/toggle-active', [\App\Http\Controllers\Admin\UserController::class, 'toggleActive'])->name('users.toggleActive');
        Route::put('users/{user}/reset-password', [\App\Http\Controllers\Admin\UserController::class, 'resetPassword'])->name('users.resetPassword');
        Route::delete('users/{user}', [\App\Http\Controllers\Admin\UserController::class, 'destroy'])->name('users.destroy');

        // Kelola Guru (Penugasan Guru Mapel & Guru Piket)
        Route::get('guru', [\App\Http\Controllers\Admin\GuruController::class, 'index'])->name('guru');
        Route::post('guru/mapel', [\App\Http\Controllers\Admin\GuruController::class, 'storeMapel'])->name('guru.mapel.store');
        Route::post('guru/mapel/copy-semester', [\App\Http\Controllers\Admin\GuruController::class, 'copyFromPreviousSemester'])->name('guru.mapel.copy-semester');
        Route::delete('guru/mapel/{id}', [\App\Http\Controllers\Admin\GuruController::class, 'destroyMapel'])->name('guru.mapel.destroy');
        Route::put('guru/piket/toggle/{user}', [\App\Http\Controllers\Admin\GuruController::class, 'togglePiket'])->name('guru.piket.toggle');

        // Periode Akademik (dinonaktifkan sementara / disembunyikan karena masih tahap uji coba)
        Route::redirect('periode', '/dashboard')->name('periode');

        // Data Master
        Route::get('master', [\App\Http\Controllers\Admin\MasterDataController::class, 'index'])->name('master');
        Route::get('master/student-grades/{student}', [\App\Http\Controllers\Admin\MasterDataController::class, 'studentGrades'])->name('master.student-grades');
        Route::post('master/grading-rules', [\App\Http\Controllers\Admin\MasterDataController::class, 'updateGradingRules'])->name('master.grading-rules');
        Route::post('master/subject-standards', [\App\Http\Controllers\Admin\MasterDataController::class, 'updateSubjectStandards'])->name('master.subject-standards');
        Route::post('master/discipline-settings', [\App\Http\Controllers\Admin\MasterDataController::class, 'updateDisciplineSettings'])->name('master.discipline-settings');
        Route::post('master/violation-types', [\App\Http\Controllers\Admin\MasterDataController::class, 'storeViolationType'])->name('master.violation-types.store');
        Route::put('master/violation-types/{violationType}', [\App\Http\Controllers\Admin\MasterDataController::class, 'updateViolationType'])->name('master.violation-types.update');
        Route::put('master/violation-types/{violationType}/toggle', [\App\Http\Controllers\Admin\MasterDataController::class, 'toggleViolationType'])->name('master.violation-types.toggle');

        // Master Kelas, Peminatan, Siswa, dan Anggota Kelas (Fase 1)
        Route::resource('master/kelas', \App\Http\Controllers\Admin\ClassroomController::class)
            ->only(['store', 'update', 'destroy'])
            ->names('master.kelas');
        Route::post('master/peminatan', [\App\Http\Controllers\Admin\ClassroomController::class, 'storeProgram'])
            ->name('master.peminatan.store');
        Route::resource('master/siswa', \App\Http\Controllers\Admin\StudentController::class)
            ->only(['store', 'update'])
            ->names('master.siswa');
        Route::post('master/siswa/{siswa}/archive', [\App\Http\Controllers\Admin\StudentController::class, 'archive'])
            ->name('master.siswa.archive');
        Route::get('master/kelas/{classroom}/anggota', [\App\Http\Controllers\Admin\EnrollmentController::class, 'index'])
            ->name('master.anggota');
        Route::post('master/kelas/{classroom}/anggota', [\App\Http\Controllers\Admin\EnrollmentController::class, 'store'])
            ->name('master.anggota.store');
        Route::delete('master/anggota/{enrollment}', [\App\Http\Controllers\Admin\EnrollmentController::class, 'destroy'])
            ->name('master.anggota.destroy');

        // Riwayat Audit Log Sistem
        Route::get('audit', [\App\Http\Controllers\Admin\AuditLogController::class, 'index'])->name('audit');
        Route::get('audit/export', [\App\Http\Controllers\Admin\AuditLogController::class, 'export'])->name('audit.export');
    });

Route::middleware('auth')->group(function () {
    Route::redirect('/profile', '/dashboard');
});

require __DIR__ . '/auth.php';
