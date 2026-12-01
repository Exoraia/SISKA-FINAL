<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id',
        'action',
        'auditable_type',
        'auditable_id',
        'old_values',
        'new_values',
        'reason',
        'ip_address',
    ];

    protected function casts(): array
    {
        return [
            'old_values' => 'array',
            'new_values' => 'array',
            'created_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public static function record(
        string $action,
        Model|string $auditableType,
        int|array|null $auditableId = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?string $reason = null,
        ?int $userId = null
    ): self {
        if ($auditableType instanceof Model) {
            // Bila dipanggil dengan objek Model: record('action', $model, $oldValues, $newValues)
            if (is_array($auditableId) || $auditableId === null) {
                $newValues = $oldValues;
                $oldValues = $auditableId;
            }
            $resolvedId = (int) $auditableType->getKey();
            $resolvedType = $auditableType::class;
        } else {
            $resolvedType = $auditableType;
            $resolvedId = is_int($auditableId) ? $auditableId : null;
        }

        return self::create([
            'user_id' => $userId ?? auth()->id(),
            'action' => $action,
            'auditable_type' => $resolvedType,
            'auditable_id' => $resolvedId,
            'old_values' => $oldValues,
            'new_values' => $newValues,
            'reason' => $reason,
            'ip_address' => request()?->ip(),
        ]);
    }
}

