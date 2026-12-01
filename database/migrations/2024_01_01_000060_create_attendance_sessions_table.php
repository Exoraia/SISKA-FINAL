<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Absensi harian ala SISKA.
 *
 * - `attendance_sessions` setara `tb_status_presensi` pada SISKA: satu baris
 *   per pengisian absensi oleh sekretaris (kelas + tanggal + guru/mapel),
 *   baik "hadir semua" maupun ada siswa yang tidak hadir.
 * - `attendances` setara `tb_absen`: hanya menyimpan siswa yang TIDAK hadir
 *   (sakit / izin / alpha) beserta keterangannya. Karena SISKA memperbolehkan
 *   absensi per guru mapel dalam sehari, batasan unik (student_id, date)
 *   diganti menjadi (student_id, attendance_session_id).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('attendance_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('teacher_subject_id')->constrained('teacher_subjects')->cascadeOnDelete();
            $table->date('date');
            $table->boolean('all_present')->default(false);
            $table->unsignedSmallInteger('absent_count')->default(0);
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['classroom_id', 'date', 'teacher_subject_id'], 'att_sessions_class_date_ts_unique');
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->foreignId('attendance_session_id')
                ->nullable()
                ->after('classroom_id')
                ->constrained('attendance_sessions')
                ->cascadeOnDelete();

            // Unique baru dibuat lebih dulu agar FK student_id tetap punya index.
            $table->unique(['student_id', 'attendance_session_id'], 'attendances_student_session_unique');
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique('attendances_student_id_date_unique');
            $table->index(['classroom_id', 'date'], 'attendances_classroom_date_index');
        });
    }

    public function down(): void
    {
        Schema::table('attendances', function (Blueprint $table) {
            $table->dropIndex('attendances_classroom_date_index');
            $table->unique(['student_id', 'date'], 'attendances_student_id_date_unique');
        });

        Schema::table('attendances', function (Blueprint $table) {
            $table->dropUnique('attendances_student_session_unique');
            $table->dropConstrainedForeignId('attendance_session_id');
        });

        Schema::dropIfExists('attendance_sessions');
    }
};
