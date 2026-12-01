<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Master Jenis Pelanggaran
        Schema::create('violation_types', function (Blueprint $table) {
            $table->id();
            $table->string('name', 255);
            $table->enum('category', ['ringan', 'sedang', 'berat']);
            $table->integer('score'); // Bobot poin
            $table->text('description')->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        // Catatan Pelanggaran Siswa
        Schema::create('violations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('violation_type_id')->constrained()->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('reported_by')->constrained('users')->cascadeOnDelete();
            $table->date('date');
            $table->text('description')->nullable();
            $table->string('evidence_path')->nullable();
            $table->timestamps();

            $table->index(['student_id', 'semester_id']);
        });

        // Kehadiran Harian Siswa
        Schema::create('attendances', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->enum('status', ['hadir', 'sakit', 'izin', 'alpha', 'terlambat']);
            $table->integer('late_minutes')->nullable();
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete();
            $table->foreignId('approved_by_homeroom')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by_principal')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('homeroom_approved_at')->nullable();
            $table->timestamp('principal_approved_at')->nullable();
            $table->text('notes')->nullable();
            $table->string('evidence_path')->nullable();
            $table->unique(['student_id', 'date']);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attendances');
        Schema::dropIfExists('violations');
        Schema::dropIfExists('violation_types');
    }
};
