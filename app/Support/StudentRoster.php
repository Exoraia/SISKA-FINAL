<?php

namespace App\Support;

use App\Models\Semester;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Daftar siswa aktif lengkap dengan kelasnya pada tahun ajaran aktif.
 * Dipakai fitur Guru Piket yang bekerja lintas kelas (pencarian siswa terlambat).
 */
class StudentRoster
{
    public static function academicYearId(): ?int
    {
        $ayId = Semester::active()?->academic_year_id;
        if ($ayId && DB::table('classrooms')->where('academic_year_id', $ayId)->exists()) {
            return $ayId;
        }

        return DB::table('classrooms')->orderByDesc('academic_year_id')->value('academic_year_id') ?? $ayId;
    }

    /**
     * Kolom: id, nis, name, classroom_id, classroom_name.
     */
    public static function query(?int $academicYearId = null): Builder
    {
        $academicYearId ??= self::academicYearId();

        return DB::table('students')
            ->join('classroom_students as cs', 'cs.student_id', '=', 'students.id')
            ->join('classrooms as c', 'c.id', '=', 'cs.classroom_id')
            ->when($academicYearId, fn (Builder $q) => $q->where('cs.academic_year_id', $academicYearId))
            ->where('cs.status', 'aktif')
            ->where('students.is_active', true)
            ->whereNull('students.deleted_at')
            ->select('students.id', 'students.nis', 'students.name', 'c.id as classroom_id', 'c.name as classroom_name');
    }

    /**
     * Pencarian siswa aktif berdasarkan NIS unik (prioritas indeks) atau nama, dan/atau kelas (maks. 40 hasil).
     */
    public static function search(string $q = '', ?int $classroomId = null)
    {
        $trimmed = trim($q);

        return self::query()
            ->when($classroomId, fn (Builder $query) => $query->where('c.id', $classroomId))
            ->when($trimmed !== '', function (Builder $query) use ($trimmed) {
                $escaped = str_replace(['%', '_'], ['\\%', '\\_'], $trimmed);
                if (ctype_digit($trimmed)) {
                    // Prioritaskan indeks unik NIS (prefix match) saat input berupa angka
                    $query->where('students.nis', 'like', $escaped . '%');
                } else {
                    $query->where(fn ($w) => $w
                        ->where('students.nis', 'like', $escaped . '%')
                        ->orWhere('students.name', 'like', '%' . $escaped . '%'));
                }
            })
            ->orderByRaw('CASE WHEN students.nis = ? THEN 0 WHEN students.nis LIKE ? THEN 1 ELSE 2 END', [
                $trimmed,
                str_replace(['%', '_'], ['\\%', '\\_'], $trimmed) . '%',
            ])
            ->orderBy('students.name')
            ->limit(40)
            ->get();
    }

    /**
     * Daftar kelas pada tahun ajaran aktif: [{id, name}].
     */
    public static function classroomOptions(): array
    {
        return DB::table('classrooms')
            ->when(self::academicYearId(), fn ($q, $ay) => $q->where('academic_year_id', $ay))
            ->orderBy('class_level_id')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name])
            ->all();
    }
}
