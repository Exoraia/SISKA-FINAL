<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Attendance extends Model
{
    protected $fillable = [
        'student_id', 'classroom_id', 'attendance_session_id', 'semester_id', 'date', 'status',
        'late_minutes', 'recorded_by', 'approved_by_homeroom', 'approved_by_principal',
        'homeroom_approved_at', 'principal_approved_at', 'notes', 'evidence_path',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'homeroom_approved_at' => 'datetime',
            'principal_approved_at' => 'datetime',
        ];
    }

    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function classroom(): BelongsTo { return $this->belongsTo(Classroom::class); }
    public function session(): BelongsTo { return $this->belongsTo(AttendanceSession::class, 'attendance_session_id'); }
    public function semester(): BelongsTo { return $this->belongsTo(Semester::class); }
    public function recorder(): BelongsTo { return $this->belongsTo(User::class, 'recorded_by'); }
    public function homeroomApprover(): BelongsTo { return $this->belongsTo(User::class, 'approved_by_homeroom'); }
    public function principalApprover(): BelongsTo { return $this->belongsTo(User::class, 'approved_by_principal'); }
}
