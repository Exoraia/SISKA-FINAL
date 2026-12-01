<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Subject extends Model
{
    protected $fillable = ['name', 'code', 'kkm', 'is_active'];

    protected function casts(): array
    {
        return [
            'kkm' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function teacherSubjects(): HasMany
    {
        return $this->hasMany(TeacherSubject::class);
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class);
    }

    public function standards(): HasMany
    {
        return $this->hasMany(SubjectStandard::class);
    }

    public function attitudeAssessments(): HasMany
    {
        return $this->hasMany(AttitudeAssessment::class);
    }

    /**
     * Ambil KKM yang berlaku: KKM mapel jika ada, kalau tidak pakai default dari settings.
     */
    public function getEffectiveKkm(): float
    {
        return $this->kkm ?? Setting::getValue('grades.kkm_default', 75);
    }
}
