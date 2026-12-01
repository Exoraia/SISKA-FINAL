<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('class_programs')) {
            Schema::create('class_programs', function (Blueprint $table) {
                $table->id();
                $table->string('name', 50);
                $table->string('code', 20)->unique();
                $table->string('description', 255)->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });
        }

        if (!Schema::hasColumn('class_levels', 'requires_program')) {
            Schema::table('class_levels', function (Blueprint $table) {
                $table->boolean('requires_program')->default(false)->after('order');
            });
        }

        if (!Schema::hasColumn('classrooms', 'class_program_id')) {
            Schema::table('classrooms', function (Blueprint $table) {
                $table->foreignId('class_program_id')
                    ->nullable()
                    ->after('class_level_id')
                    ->constrained('class_programs')
                    ->nullOnDelete();
                $table->string('section', 10)->nullable()->after('class_program_id');
            });
        }

        // Set default requires_program untuk XI dan XII (Kurikulum Merdeka / Penjurusan)
        DB::table('class_levels')->where('name', 'X')->update(['requires_program' => false]);
        DB::table('class_levels')->whereIn('name', ['XI', 'XII'])->update(['requires_program' => true]);

        // Seed peminatan default
        $defaultPrograms = [
            ['code' => 'MIPA', 'name' => 'MIPA (Sains & Matematika)', 'description' => 'Peminatan Matematika dan Ilmu Pengetahuan Alam'],
            ['code' => 'IPS', 'name' => 'IPS (Sosial & Ekonomi)', 'description' => 'Peminatan Ilmu Pengetahuan Sosial dan Ekonomi'],
            ['code' => 'BAHASA', 'name' => 'Bahasa & Budaya', 'description' => 'Peminatan Bahasa, Sastra, dan Budaya'],
            ['code' => 'SAINTEK', 'name' => 'Kurikulum Merdeka - Saintek', 'description' => 'Kelompok Mapel Pilihan Sains & Teknologi'],
            ['code' => 'SOSHUM', 'name' => 'Kurikulum Merdeka - Soshum', 'description' => 'Kelompok Mapel Pilihan Sosial & Humaniora'],
        ];

        foreach ($defaultPrograms as $prog) {
            DB::table('class_programs')->updateOrInsert(
                ['code' => $prog['code']],
                array_merge($prog, [
                    'is_active' => true,
                    'created_at' => now(),
                    'updated_at' => now(),
                ])
            );
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('classrooms', 'class_program_id')) {
            Schema::table('classrooms', function (Blueprint $table) {
                $table->dropConstrainedForeignId('class_program_id');
                $table->dropColumn('section');
            });
        }

        if (Schema::hasColumn('class_levels', 'requires_program')) {
            Schema::table('class_levels', function (Blueprint $table) {
                $table->dropColumn('requires_program');
            });
        }

        Schema::dropIfExists('class_programs');
    }
};

