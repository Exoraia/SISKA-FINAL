<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Satu kali pengisian absensi oleh sekretaris (setara tb_status_presensi SISKA).
 */
class AttendanceSession extends Model
{
    protected $fillable = [
        'classroom_id', 'semester_id', 'teacher_subject_id',
        'date', 'period_start', 'period_end', 'all_present', 'absent_count', 'recorded_by',
    ];

    protected function casts(): array
    {
        return [
            'date' => 'date',
            'period_start' => 'integer',
            'period_end' => 'integer',
            'all_present' => 'boolean',
        ];
    }

    public function classroom(): BelongsTo { return $this->belongsTo(Classroom::class); }
    public function semester(): BelongsTo { return $this->belongsTo(Semester::class); }
    public function teacherSubject(): BelongsTo { return $this->belongsTo(TeacherSubject::class); }
    public function recorder(): BelongsTo { return $this->belongsTo(User::class, 'recorded_by'); }
    public function attendances(): HasMany { return $this->hasMany(Attendance::class); }
    public function logs(): HasMany { return $this->hasMany(AttendanceSessionLog::class); }
    public function violations(): HasMany { return $this->hasMany(Violation::class); }
}
