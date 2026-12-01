<?php

namespace App\Models;

use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * Model Riwayat Penempatan Kelas Siswa (Tabel: `classroom_students`).
 *
 * Menangani riwayat perpindahan kelas siswa (mutasi internal) dan perubahan status
 * (aktif, pindah_kelas, pindah_sekolah, lulus, keluar) tanpa menghapus riwayat kelas lama.
 */
class Enrollment extends Model
{
    protected $table = 'classroom_students';

    public const STATUS_AKTIF = 'aktif';
    public const STATUS_PINDAH_KELAS = 'pindah_kelas';
    public const STATUS_PINDAH_SEKOLAH = 'pindah_sekolah';
    public const STATUS_LULUS = 'lulus';
    public const STATUS_KELUAR = 'keluar';

    public const STATUSES = [
        self::STATUS_AKTIF,
        self::STATUS_PINDAH_KELAS,
        self::STATUS_PINDAH_SEKOLAH,
        self::STATUS_LULUS,
        self::STATUS_KELUAR,
    ];

    protected $fillable = [
        'classroom_id',
        'student_id',
        'academic_year_id',
        'status',
        'start_date',
        'end_date',
        'current_flag',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'current_flag' => 'integer',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class);
    }

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function scores(): HasMany
    {
        return $this->hasMany(Score::class, 'enrollment_id');
    }

    public function finalGrades(): HasMany
    {
        return $this->hasMany(FinalGrade::class, 'enrollment_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_AKTIF)
            ->where('current_flag', 1)
            ->whereNull('end_date');
    }

    public function scopeActiveOn(Builder $query, CarbonInterface|string $date): Builder
    {
        $target = $date instanceof CarbonInterface ? $date->toDateString() : Carbon::parse($date)->toDateString();

        return $query->where(function (Builder $q) use ($target) {
            $q->whereNull('start_date')->orWhereDate('start_date', '<=', $target);
        })->where(function (Builder $q) use ($target) {
            $q->whereNull('end_date')->orWhereDate('end_date', '>=', $target);
        });
    }

    /**
     * Pindahkan siswa ke kelas baru pada tahun ajaran yang sama atau ubah status keluar/lulus dengan menjaga riwayat.
     */
    public static function transferStudent(
        int $studentId,
        int $academicYearId,
        ?int $newClassroomId = null,
        string $closedStatus = self::STATUS_PINDAH_KELAS,
        ?string $effectiveDate = null,
        ?string $notes = null
    ): ?self {
        $date = $effectiveDate ? Carbon::parse($effectiveDate)->toDateString() : Carbon::today()->toDateString();

        return DB::transaction(function () use ($studentId, $academicYearId, $newClassroomId, $closedStatus, $date, $notes) {
            // Tutup enrollment aktif sebelumnya tanpa menghapus baris historis
            self::where('student_id', $studentId)
                ->where('academic_year_id', $academicYearId)
                ->where('current_flag', 1)
                ->update([
                    'status' => $closedStatus,
                    'end_date' => $date,
                    'current_flag' => null,
                    'notes' => $notes,
                ]);

            if ($newClassroomId !== null && $closedStatus === self::STATUS_PINDAH_KELAS) {
                return self::create([
                    'classroom_id' => $newClassroomId,
                    'student_id' => $studentId,
                    'academic_year_id' => $academicYearId,
                    'status' => self::STATUS_AKTIF,
                    'start_date' => $date,
                    'end_date' => null,
                    'current_flag' => 1,
                    'notes' => $notes,
                ]);
            }

            return null;
        });
    }
}

