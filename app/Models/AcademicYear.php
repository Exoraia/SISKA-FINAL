<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademicYear extends Model
{
    protected $fillable = ['name', 'cohorts', 'start_date', 'end_date', 'is_active'];

    protected function casts(): array
    {
        return [
            'cohorts' => 'array',
            'start_date' => 'date',
            'end_date' => 'date',
            'is_active' => 'boolean',
        ];
    }

    public function semesters(): HasMany
    {
        return $this->hasMany(Semester::class);
    }

    public function classrooms(): HasMany
    {
        return $this->hasMany(Classroom::class);
    }

    public function classOfficers(): HasMany
    {
        return $this->hasMany(ClassOfficer::class);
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
