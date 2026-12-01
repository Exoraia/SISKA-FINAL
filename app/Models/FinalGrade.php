<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FinalGrade extends Model
{
    protected $fillable = [
        'teacher_subject_id',
        'enrollment_id',
        'student_id',
        'final_score',
        'kkm_used',
        'is_passed',
        'finalized_at',
    ];

    protected function casts(): array
    {
        return [
            'final_score' => 'decimal:2',
            'kkm_used' => 'decimal:2',
            'is_passed' => 'boolean',
            'finalized_at' => 'datetime',
        ];
    }

    public function teacherSubject(): BelongsTo
    {
        return $this->belongsTo(TeacherSubject::class);
    }

    public function enrollment(): BelongsTo
    {
        return $this->belongsTo(Enrollment::class, 'enrollment_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}

