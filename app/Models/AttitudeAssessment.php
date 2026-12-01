<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AttitudeAssessment extends Model
{
    public const ASPECTS = [
        'disiplin'        => 'Disiplin',
        'kejujuran'       => 'Jujur',
        'sopan_santun'    => 'Santun',
        'peduli'          => 'Peduli',
        'tanggung_jawab'  => 'Tanggung Jawab',
        'responsif'       => 'Responsif',
        'proaktif'        => 'Proaktif',
        'hubungan_sosial' => 'Hubungan Sosial',
    ];

    protected $fillable = [
        'student_id', 'subject_id', 'classroom_id', 'semester_id',
        'teacher_id', 'aspect', 'score', 'date', 'notes', 'override_reason',
    ];

    protected function casts(): array
    {
        return ['date' => 'date', 'score' => 'integer'];
    }

    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function classroom(): BelongsTo { return $this->belongsTo(Classroom::class); }
    public function semester(): BelongsTo { return $this->belongsTo(Semester::class); }
    public function teacher(): BelongsTo { return $this->belongsTo(User::class, 'teacher_id'); }
}
