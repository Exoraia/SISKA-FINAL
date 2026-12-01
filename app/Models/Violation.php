<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Violation extends Model
{
    protected $fillable = [
        'student_id', 'violation_type_id', 'subject_id', 'source', 'semester_id',
        'reported_by', 'attendance_session_id', 'date', 'description', 'evidence_path',
    ];

    protected function casts(): array
    {
        return ['date' => 'date'];
    }

    /**
     * Filter pelanggaran yang masih aktif dalam record siswa berdasarkan aturan durasi poin:
     * - Pengurangan poin < 30 (validity_period = 'semester'): hanya berlaku pada semester berjalan ($semester->id).
     * - Pengurangan poin >= 30 (validity_period = '1_tahun'): berlaku selama 12 bulan (1 tahun) sejak tanggal kasus tercatat.
     */
    public function scopeActiveRecord(Builder $query, ?Semester $semester = null, ?Carbon $referenceDate = null): Builder
    {
        $activeSemester = $semester ?? Semester::active() ?? Semester::latest('id')->first();
        $refDate = ($referenceDate ?? Carbon::today())->copy()->endOfDay();
        $oneYearCutoff = $refDate->copy()->subMonths(12)->startOfDay()->toDateString();

        return $query->where(function (Builder $q) use ($activeSemester, $oneYearCutoff, $refDate) {
            // 1. Pelanggaran < 30 poin: hanya aktif selama semester berjalan
            if ($activeSemester) {
                $q->where(function (Builder $qSem) use ($activeSemester) {
                    $qSem->where('semester_id', $activeSemester->id)
                        ->whereHas('violationType', function (Builder $vt) {
                            $vt->where('score', '<', ViolationType::YEAR_SCORE_THRESHOLD);
                        });
                });
            }

            // 2. Pelanggaran >= 30 poin: aktif selama 12 bulan (1 tahun) sejak tanggal tercatat
            $q->orWhere(function (Builder $qYear) use ($oneYearCutoff, $refDate) {
                $qYear->whereHas('violationType', function (Builder $vt) {
                    $vt->where('score', '>=', ViolationType::YEAR_SCORE_THRESHOLD);
                })
                ->whereDate('date', '>=', $oneYearCutoff)
                ->whereDate('date', '<=', $refDate->toDateString());
            });
        });
    }

    public function effectiveValidityPeriod(): string
    {
        $score = (int) ($this->violationType?->score ?? 0);

        return ViolationType::resolveValidityPeriod($score);
    }

    public function validityLabel(): string
    {
        return $this->effectiveValidityPeriod() === '1_tahun'
            ? 'Berlaku 1 Tahun (12 Bulan)'
            : 'Berlaku 1 Semester';
    }

    public function student(): BelongsTo { return $this->belongsTo(Student::class); }
    public function violationType(): BelongsTo { return $this->belongsTo(ViolationType::class); }
    public function subject(): BelongsTo { return $this->belongsTo(Subject::class); }
    public function semester(): BelongsTo { return $this->belongsTo(Semester::class); }
    public function reporter(): BelongsTo { return $this->belongsTo(User::class, 'reported_by'); }
    public function attendanceSession(): BelongsTo { return $this->belongsTo(AttendanceSession::class); }
}
