<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Satu entri riwayat (dibuat / diperbarui) dari sebuah sesi absensi.
 */
class AttendanceSessionLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'attendance_session_id', 'action', 'all_present', 'absent_count', 'snapshot', 'recorded_by',
    ];

    protected function casts(): array
    {
        return [
            'all_present' => 'boolean',
            'snapshot' => 'array',
        ];
    }

    public function session(): BelongsTo { return $this->belongsTo(AttendanceSession::class, 'attendance_session_id'); }
    public function recorder(): BelongsTo { return $this->belongsTo(User::class, 'recorded_by'); }
}
