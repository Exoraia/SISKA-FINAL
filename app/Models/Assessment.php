<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Assessment extends Model
{
    protected $fillable = [
        'teacher_subject_id',
        'assessment_type_id',
        'title',
        'max_score',
        'date',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'max_score' => 'decimal:2',
            'date' => 'date',
        ];
    }

    public function teacherSubject(): BelongsTo
    {
        return $this->belongsTo(TeacherSubject::class);
    }

    public function assessmentType(): BelongsTo
    {
        return $this->belongsTo(AssessmentType::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(Score::class);
    }
}

