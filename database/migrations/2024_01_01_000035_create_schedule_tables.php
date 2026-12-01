<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_id')->constrained()->cascadeOnDelete();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained()->cascadeOnDelete();
            $table->foreignId('teacher_id')->constrained('users')->cascadeOnDelete();
            $table->enum('day', ['senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu']);
            $table->tinyInteger('session_number'); // Sesi ke-1 sampai ke-10
            $table->time('start_time')->nullable(); // contoh: 07:30
            $table->time('end_time')->nullable();   // contoh: 08:00
            $table->timestamps();

            // Mencegah 1 kelas memiliki 2 mapel di hari dan sesi yang sama
            $table->unique(['classroom_id', 'semester_id', 'day', 'session_number'], 'schedule_classroom_session_unique');

            // Mencegah 1 guru mengajar di 2 kelas berbeda di hari dan sesi yang sama
            $table->unique(['teacher_id', 'semester_id', 'day', 'session_number'], 'schedule_teacher_session_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('schedules');
    }
};
