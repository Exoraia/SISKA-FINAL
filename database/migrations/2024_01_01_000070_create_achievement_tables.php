<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Catatan Prestasi Siswa
        Schema::create('achievements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->enum('category', ['akademik', 'non_akademik', 'ekstrakurikuler']);
            $table->enum('level', ['sekolah', 'kota', 'provinsi', 'nasional', 'internasional']);
            $table->string('rank', 50)->nullable(); // Juara 1, dll
            $table->date('date');
            $table->text('description')->nullable();
            $table->foreignId('semester_id')->constrained()->cascadeOnDelete();
            $table->foreignId('recorded_by')->constrained('users')->cascadeOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('achievements');
    }
};
