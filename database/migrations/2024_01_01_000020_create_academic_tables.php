<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tahun Ajaran
        Schema::create('academic_years', function (Blueprint $table) {
            $table->id();
            $table->string('name', 20); // "2026/2027"
            $table->date('start_date');
            $table->date('end_date');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
        });

        // Semester
        Schema::create('semesters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->string('name', 20); // "Ganjil" / "Genap"
            $table->tinyInteger('semester_number'); // 1 atau 2
            $table->date('start_date');
            $table->date('end_date');
            $table->boolean('is_active')->default(false);
            $table->timestamps();
        });

        // Jenjang Kelas
        Schema::create('class_levels', function (Blueprint $table) {
            $table->id();
            $table->string('name', 10); // "X", "XI", "XII"
            $table->integer('order')->default(0);
            $table->timestamps();
        });

        // Kelas / Rombel
        Schema::create('classrooms', function (Blueprint $table) {
            $table->id();
            $table->string('name', 20); // "XII H"
            $table->foreignId('class_level_id')->constrained()->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained()->cascadeOnDelete();
            $table->foreignId('homeroom_teacher_id')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('secretary_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Mata Pelajaran
        Schema::create('subjects', function (Blueprint $table) {
            $table->id();
            $table->string('name', 100);
            $table->string('code', 10)->unique();
            $table->decimal('kkm', 5, 2)->nullable(); // KKM khusus mapel
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('subjects');
        Schema::dropIfExists('classrooms');
        Schema::dropIfExists('class_levels');
        Schema::dropIfExists('semesters');
        Schema::dropIfExists('academic_years');
    }
};
