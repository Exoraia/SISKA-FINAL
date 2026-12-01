<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Semester extends Model
{
    protected $fillable = ['academic_year_id', 'name', 'semester_number', 'start_date', 'end_date', 'is_active'];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'is_active' => 'boolean',
        ];
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function teacherSubjects(): HasMany
    {
        return $this->hasMany(TeacherSubject::class);
    }

    public function attendanceSessions(): HasMany
    {
        return $this->hasMany(AttendanceSession::class);
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class);
    }

    public function attitudeAssessments(): HasMany
    {
        return $this->hasMany(AttitudeAssessment::class);
    }

    public function gradingRules(): HasMany
    {
        return $this->hasMany(SemesterGradingRule::class);
    }

    public function violations(): HasMany
    {
        return $this->hasMany(Violation::class);
    }

    private static ?self $activeCache = null;

    private static bool $activeResolved = false;

    public static function flushActiveCache(): void
    {
        self::$activeCache = null;
        self::$activeResolved = false;
    }

    protected static function booted(): void
    {
        static::saved(fn () => self::flushActiveCache());
        static::deleted(fn () => self::flushActiveCache());
    }

    public static function active(): ?self
    {
        if (!self::$activeResolved) {
            self::$activeCache = static::where('is_active', true)->first();
            self::$activeResolved = true;
        }

        return self::$activeCache;
    }
}

