<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssessmentType extends Model
{
    protected $fillable = [
        'code',
        'name',
        'default_weight',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'default_weight' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    public function assessments(): HasMany
    {
        return $this->hasMany(Assessment::class);
    }

    public function gradingRules(): HasMany
    {
        return $this->hasMany(SemesterGradingRule::class);
    }
}

