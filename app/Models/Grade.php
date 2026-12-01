<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Grade extends Model
{
    protected $fillable = [
        'student_id', 'subject_id', 'classroom_id', 'semester_id',
        'teacher_id', 'type', 'label', 'score', 'max_score', 'date', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'score' => 'decimal:2',
            'max_score' => 'decimal:2',
            'date' => 'date',
        ];
    }

    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function classroom(): BelongsTo { return $this->belongsTo(Classroom::class); }
    public function semester(): BelongsTo { return $this->belongsTo(Semester::class); }
    public function teacher(): BelongsTo { return $this->belongsTo(User::class, 'teacher_id'); }

    /**
     * Cek apakah nilai ini di bawah KKM.
     */
    public function isUnderKkm(): bool
    {
        $kkm = $this->subject?->kkm ?? 75;
        return $this->score < $kkm;
    }
}
