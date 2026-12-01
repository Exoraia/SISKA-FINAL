<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ViolationType extends Model
{
    public const YEAR_SCORE_THRESHOLD = 30;

    protected $fillable = ['name', 'category', 'aspect', 'validity_period', 'score', 'description', 'is_active'];

    protected function casts(): array
    {
        return [
            'score' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::saving(function (self $model): void {
            $model->validity_period = self::resolveValidityPeriod((int) $model->score);
        });
    }

    /**
     * Aturan durasi pelanggaran:
     * - Pengurangan poin >= 30 berlaku selama 1 tahun (12 bulan sejak kasus tercatat).
     * - Pengurangan poin < 30 berlaku selama 1 semester berjalan.
     */
    public static function resolveValidityPeriod(int $score): string
    {
        return $score >= self::YEAR_SCORE_THRESHOLD ? '1_tahun' : 'semester';
    }

    public function effectiveValidityPeriod(): string
    {
        return self::resolveValidityPeriod((int) $this->score);
    }

    public function violations(): HasMany
    {
        return $this->hasMany(Violation::class);
    }
}
