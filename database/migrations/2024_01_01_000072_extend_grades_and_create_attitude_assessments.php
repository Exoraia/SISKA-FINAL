<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Jenis nilai diperluas (tugas, uh, pts, pas, blok) -> kolom enum diganti string.
        Schema::table('grades', function (Blueprint $table) {
            $table->string('type', 20)->change();
        });

        // Penilaian Sikap per mapel (skala 1-4)
        Schema::create('attitude_assessments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained()->cascadeOnDelete();
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->string('aspect', 30);
            $table->unsignedTinyInteger('score'); // 1 Kurang, 2 Cukup, 3 Baik, 4 Sangat Baik
            $table->date('date');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['classroom_id', 'subject_id', 'semester_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('attitude_assessments');
    }
};
