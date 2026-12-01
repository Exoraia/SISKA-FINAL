<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $this->addIndexSafe('violations', ['student_id', 'semester_id', 'date'], 'idx_violations_student_sem_date');
        $this->addIndexSafe('attendances', ['student_id', 'semester_id', 'status'], 'idx_attendances_student_sem_status');
        $this->addIndexSafe('student_latenesses', ['student_id', 'semester_id', 'date'], 'idx_lateness_student_sem_date');
        $this->addIndexSafe('attitude_assessments', ['student_id', 'semester_id', 'aspect'], 'idx_attitude_student_sem_aspect');
        $this->addIndexSafe('grades', ['classroom_id', 'subject_id', 'semester_id'], 'idx_grades_class_subj_sem');
    }

    public function down(): void
    {
        $this->dropIndexSafe('violations', 'idx_violations_student_sem_date');
        $this->dropIndexSafe('attendances', 'idx_attendances_student_sem_status');
        $this->dropIndexSafe('student_latenesses', 'idx_lateness_student_sem_date');
        $this->dropIndexSafe('attitude_assessments', 'idx_attitude_student_sem_aspect');
        $this->dropIndexSafe('grades', 'idx_grades_class_subj_sem');
    }

    /**
     * @param  array<int, string>  $columns
     */
    private function addIndexSafe(string $table, array $columns, string $indexName): void
    {
        if (!Schema::hasTable($table)) {
            return;
        }

        foreach ($columns as $col) {
            if (!Schema::hasColumn($table, $col)) {
                return;
            }
        }

        try {
            Schema::table($table, function (Blueprint $blueprint) use ($columns, $indexName) {
                $blueprint->index($columns, $indexName);
            });
        } catch (\Throwable) {
            // Indeks sudah ada; lewati dengan aman.
        }
    }

    private function dropIndexSafe(string $table, string $indexName): void
    {
        if (!Schema::hasTable($table)) {
            return;
        }

        try {
            Schema::table($table, function (Blueprint $blueprint) use ($indexName) {
                $blueprint->dropIndex($indexName);
            });
        } catch (\Throwable) {
            // Abaikan jika indeks tidak ada.
        }
    }
};
