<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Riwayat perubahan absensi.
 *
 * Sekretaris boleh mengisi ulang form absensi guru mapel yang sama pada hari yang sama
 * (mis. ada kabar baru). Data utama (`attendance_sessions` + `attendances`) selalu
 * menyimpan kondisi TERBARU, sedangkan setiap simpan/perubahan didokumentasikan di
 * `attendance_session_logs` lengkap dengan timestamp dan snapshot isinya.
 *
 * Pelanggaran Alpa yang dibuat otomatis ditautkan ke sesi, sehingga saat absensi
 * diperbarui pelanggaran lama dapat dibersihkan dan dibuat ulang tanpa duplikat.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_session_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('attendance_session_id')->constrained('attendance_sessions')->cascadeOnDelete();
            $table->enum('action', ['created', 'updated']);
            $table->boolean('all_present')->default(false);
            $table->unsignedSmallInteger('absent_count')->default(0);
            $table->json('snapshot')->nullable();
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['attendance_session_id', 'created_at'], 'att_logs_session_time_index');
        });

        Schema::table('violations', function (Blueprint $table) {
            $table->foreignId('attendance_session_id')
                ->nullable()
                ->after('reported_by')
                ->constrained('attendance_sessions')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('violations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('attendance_session_id');
        });

        Schema::dropIfExists('attendance_session_logs');
    }
};
