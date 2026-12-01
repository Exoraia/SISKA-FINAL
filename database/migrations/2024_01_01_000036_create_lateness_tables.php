<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tabel Keterlambatan Siswa (Diinput oleh Guru Piket)
        Schema::create('student_latenesses', function (Blueprint $table) {
            $table->id();
            $table->date('date');
            $table->enum('type', ['pagi', 'istirahat']); // Terlambat Pagi vs Terlambat Istirahat
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('classroom_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('duty_teacher_id')->constrained('users')->cascadeOnDelete(); // Guru piket yang bertugas hari itu
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete(); // Akun yang menginput data
            $table->foreignId('semester_id')->nullable()->constrained()->nullOnDelete();
            $table->integer('late_minutes')->nullable(); // Menit keterlambatan (opsional)
            $table->string('notes', 255)->nullable(); // Keterangan / alasan (macet, bangun kesiangan, dll)
            $table->timestamps();

            $table->index(['date', 'type']);
            $table->index(['student_id', 'date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_latenesses');
    }
};
