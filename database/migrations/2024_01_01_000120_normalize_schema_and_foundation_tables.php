<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Migrasi Normalisasi Skema (3NF), Penanganan Riwayat Enrollment Siswa,
 * dan Tabel Fondasi Penilaian Terstruktur & Audit.
 */
return new class extends Migration
{
    public function up(): void
    {
        // 1. Soft Deletes & Indeks Unik pada Users
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'deleted_at')) {
                $table->softDeletes();
            }
            $table->index('code', 'users_code_index');
            $table->index('nip', 'users_nip_index');
        });

        // 2. Relasi Akun Siswa, Status Spesifik, dan Soft Deletes pada Students
        Schema::table('students', function (Blueprint $table) {
            if (!Schema::hasColumn('students', 'user_id')) {
                $table->foreignId('user_id')
                    ->nullable()
                    ->after('id')
                    ->constrained('users')
                    ->nullOnDelete();
            }
            if (!Schema::hasColumn('students', 'status')) {
                // Status riwayat siswa: aktif, pindah_kelas, pindah_sekolah, lulus, keluar
                $table->string('status', 30)->default('aktif')->after('is_active');
            }
            if (!Schema::hasColumn('students', 'deleted_at')) {
                $table->softDeletes();
            }
            $table->index(['is_active', 'status'], 'students_active_status_idx');
            $table->index('name', 'students_name_prefix_idx');
        });

        // 3. Riwayat Penempatan Kelas Siswa (Temporal Enrollment) pada classroom_students
        Schema::table('classroom_students', function (Blueprint $table) {
            if (!Schema::hasColumn('classroom_students', 'status')) {
                $table->string('status', 30)->default('aktif')->after('academic_year_id');
            }
            if (!Schema::hasColumn('classroom_students', 'start_date')) {
                $table->date('start_date')->nullable()->after('status');
            }
            if (!Schema::hasColumn('classroom_students', 'end_date')) {
                $table->date('end_date')->nullable()->after('start_date');
            }
            if (!Schema::hasColumn('classroom_students', 'current_flag')) {
                // Bernilai 1 jika enrollment sedang aktif, NULL jika sudah berakhir (pindah kelas/lulus)
                $table->unsignedTinyInteger('current_flag')->nullable()->default(1)->after('end_date');
            }
            if (!Schema::hasColumn('classroom_students', 'notes')) {
                $table->string('notes', 255)->nullable()->after('current_flag');
            }
            // Buat indeks pada student_id agar FK tetap valid saat unique lama diganti
            $table->index('student_id', 'cs_student_id_idx');
            $table->dropUnique('classroom_students_student_id_academic_year_id_unique');
            $table->unique(['student_id', 'academic_year_id', 'current_flag'], 'cs_student_year_current_unique');
            $table->index(['classroom_id', 'status', 'current_flag'], 'cs_classroom_active_idx');
        });

        // 4. Tabel Pengurus Kelas per Tahun Ajaran (Class Officers - Sekretaris / Ketua Kelas setiap naik kelas)
        if (!Schema::hasTable('class_officers')) {
            Schema::create('class_officers', function (Blueprint $table) {
                $table->id();
                $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
                $table->foreignId('academic_year_id')->constrained('academic_years')->cascadeOnDelete();
                $table->foreignId('student_id')->nullable()->constrained('students')->nullOnDelete();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('position', 30)->default('sekretaris'); // sekretaris, ketua_kelas
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->index(['classroom_id', 'academic_year_id', 'position', 'is_active'], 'class_officers_active_idx');
            });
        } elseif (!Schema::hasColumn('class_officers', 'academic_year_id')) {
            Schema::table('class_officers', function (Blueprint $table) {
                $table->foreignId('academic_year_id')
                    ->nullable()
                    ->after('classroom_id')
                    ->constrained('academic_years')
                    ->cascadeOnDelete();
            });
        }

        // 5. Rentang Jam Pelajaran Atomik (1NF) pada attendance_sessions
        Schema::table('attendance_sessions', function (Blueprint $table) {
            if (!Schema::hasColumn('attendance_sessions', 'period_start')) {
                $table->unsignedTinyInteger('period_start')->default(1)->after('date');
            }
            if (!Schema::hasColumn('attendance_sessions', 'period_end')) {
                $table->unsignedTinyInteger('period_end')->nullable()->after('period_start');
            }
        });

        // 6. Master Jenis Komponen Penilaian (3NF: assessment_types)
        if (!Schema::hasTable('assessment_types')) {
            Schema::create('assessment_types', function (Blueprint $table) {
                $table->id();
                $table->string('code', 20)->unique(); // tugas, uh, pts, pas, blok
                $table->string('name', 100);
                $table->decimal('default_weight', 5, 2)->default(0);
                $table->boolean('is_active')->default(true);
                $table->timestamps();
            });

            DB::table('assessment_types')->insert([
                ['code' => 'tugas', 'name' => 'Tugas Harian', 'default_weight' => 30.00, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
                ['code' => 'uh', 'name' => 'Ulangan Harian', 'default_weight' => 40.00, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
                ['code' => 'pts', 'name' => 'Penilaian Tengah Semester (PTS)', 'default_weight' => 15.00, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
                ['code' => 'pas', 'name' => 'Penilaian Akhir Semester (PAS)', 'default_weight' => 15.00, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
                ['code' => 'blok', 'name' => 'Ujian Blok', 'default_weight' => 30.00, 'is_active' => true, 'created_at' => now(), 'updated_at' => now()],
            ]);
        }

        // 7. Aturan Bobot Penilaian per Semester (3NF: semester_grading_rules)
        if (!Schema::hasTable('semester_grading_rules')) {
            Schema::create('semester_grading_rules', function (Blueprint $table) {
                $table->id();
                $table->foreignId('semester_id')->constrained('semesters')->cascadeOnDelete();
                $table->foreignId('assessment_type_id')->constrained('assessment_types')->cascadeOnDelete();
                $table->decimal('weight', 5, 2);
                $table->timestamps();

                $table->unique(['semester_id', 'assessment_type_id'], 'sem_grading_rule_unique');
            });
        }

        // 8. Standar KKM per Mata Pelajaran, Tingkat Kelas, dan Tahun Ajaran (3NF: subject_standards)
        if (!Schema::hasTable('subject_standards')) {
            Schema::create('subject_standards', function (Blueprint $table) {
                $table->id();
                $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
                $table->foreignId('class_level_id')->nullable()->constrained('class_levels')->nullOnDelete();
                $table->foreignId('academic_year_id')->nullable()->constrained('academic_years')->nullOnDelete();
                $table->decimal('kkm', 5, 2)->default(75.00);
                $table->timestamps();

                $table->unique(['subject_id', 'class_level_id', 'academic_year_id'], 'subject_standard_unique');
            });
        }

        // 9. Tabel Batch Impor CSV (Sinkronisasi Kerja Manual & Impor CSV: import_batches)
        if (!Schema::hasTable('import_batches')) {
            Schema::create('import_batches', function (Blueprint $table) {
                $table->id();
                $table->foreignId('uploaded_by')->nullable()->constrained('users')->nullOnDelete();
                $table->string('module', 40); // grades, students, teachers
                $table->string('filename', 255);
                $table->string('status', 20)->default('completed'); // staging, completed, failed
                $table->unsignedInteger('total_rows')->default(0);
                $table->unsignedInteger('valid_rows')->default(0);
                $table->unsignedInteger('error_rows')->default(0);
                $table->json('summary')->nullable();
                $table->timestamps();
            });
        }

        // 10. Entitas Kegiatan Penilaian (2NF/3NF: assessments)
        if (!Schema::hasTable('assessments')) {
            Schema::create('assessments', function (Blueprint $table) {
                $table->id();
                $table->foreignId('teacher_subject_id')->constrained('teacher_subjects')->cascadeOnDelete();
                $table->foreignId('assessment_type_id')->constrained('assessment_types')->restrictOnDelete();
                $table->string('title', 100); // contoh: "UH 1", "Tugas 1"
                $table->decimal('max_score', 5, 2)->default(100.00);
                $table->date('date')->nullable();
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->unique(['teacher_subject_id', 'assessment_type_id', 'title'], 'assessments_ts_type_title_unique');
            });
        }

        // 11. Entitas Skor Siswa per Penilaian (2NF/3NF: scores)
        if (!Schema::hasTable('scores')) {
            Schema::create('scores', function (Blueprint $table) {
                $table->id();
                $table->foreignId('assessment_id')->constrained('assessments')->cascadeOnDelete();
                $table->foreignId('enrollment_id')->nullable()->constrained('classroom_students')->nullOnDelete();
                $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $table->decimal('score', 5, 2);
                $table->string('source', 20)->default('manual'); // manual, import
                $table->foreignId('import_batch_id')->nullable()->constrained('import_batches')->nullOnDelete();
                $table->timestamps();

                $table->unique(['assessment_id', 'student_id'], 'scores_assessment_student_unique');
            });
        }

        // 12. Snapshot Nilai Akhir Semester (final_grades)
        if (!Schema::hasTable('final_grades')) {
            Schema::create('final_grades', function (Blueprint $table) {
                $table->id();
                $table->foreignId('teacher_subject_id')->constrained('teacher_subjects')->cascadeOnDelete();
                $table->foreignId('enrollment_id')->nullable()->constrained('classroom_students')->nullOnDelete();
                $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
                $table->decimal('final_score', 5, 2);
                $table->decimal('kkm_used', 5, 2)->default(75.00);
                $table->boolean('is_passed')->default(true);
                $table->timestamp('finalized_at')->nullable();
                $table->timestamps();

                $table->unique(['teacher_subject_id', 'student_id'], 'final_grades_ts_student_unique');
            });
        }

        // 13. Tabel Audit Log Sistem (audit_logs)
        if (!Schema::hasTable('audit_logs')) {
            Schema::create('audit_logs', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('action', 60); // created, updated, deleted, imported, corrected
                $table->string('auditable_type', 100);
                $table->unsignedBigInteger('auditable_id')->nullable();
                $table->json('old_values')->nullable();
                $table->json('new_values')->nullable();
                $table->string('reason', 255)->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->timestamp('created_at')->useCurrent();

                $table->index(['auditable_type', 'auditable_id'], 'audit_logs_target_idx');
                $table->index(['user_id', 'created_at'], 'audit_logs_user_time_idx');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('final_grades');
        Schema::dropIfExists('scores');
        Schema::dropIfExists('assessments');
        Schema::dropIfExists('import_batches');
        Schema::dropIfExists('subject_standards');
        Schema::dropIfExists('semester_grading_rules');
        Schema::dropIfExists('assessment_types');
        Schema::dropIfExists('class_officers');

        Schema::table('attendance_sessions', function (Blueprint $table) {
            if (Schema::hasColumn('attendance_sessions', 'period_start')) {
                $table->dropColumn(['period_start', 'period_end']);
            }
        });

        Schema::table('classroom_students', function (Blueprint $table) {
            $table->dropIndex('cs_classroom_active_idx');
            if (Schema::hasColumn('classroom_students', 'status')) {
                $table->dropColumn(['status', 'start_date', 'end_date', 'current_flag']);
            }
        });

        Schema::table('students', function (Blueprint $table) {
            $table->dropIndex('students_active_status_idx');
            $table->dropIndex('students_name_prefix_idx');
            if (Schema::hasColumn('students', 'user_id')) {
                $table->dropConstrainedForeignId('user_id');
            }
            if (Schema::hasColumn('students', 'status')) {
                $table->dropColumn('status');
            }
            if (Schema::hasColumn('students', 'deleted_at')) {
                $table->dropSoftDeletes();
            }
        });

        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex('users_code_index');
            $table->dropIndex('users_nip_index');
            if (Schema::hasColumn('users', 'deleted_at')) {
                $table->dropSoftDeletes();
            }
        });
    }
};

