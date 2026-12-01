<?php

namespace App\Http\Controllers\Mapel\Concerns;

use App\Models\Semester;
use App\Models\TeacherSubject;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Penugasan mengajar (mapel + kelas) milik Guru Mapel pada semester aktif.
 * Admin dapat melihat seluruh penugasan.
 */
trait ResolvesTeaching
{
    protected function assignments(Request $request): Collection
    {
        $semester = Semester::active();
        if (!$semester) {
            return new Collection();
        }

        return TeacherSubject::with(['subject:id,name,code,kkm', 'classroom:id,name,class_level_id'])
            ->where('semester_id', $semester->id)
            ->when(!$request->user()->isAdmin(), fn ($q) => $q->where('user_id', $request->user()->id))
            ->get()
            ->sortBy(fn (TeacherSubject $t) => [$t->classroom?->class_level_id, $t->classroom?->name, $t->subject?->name])
            ->values();
    }

    protected function assignmentOptions(Collection $assignments): array
    {
        return $assignments->map(fn (TeacherSubject $t) => [
            'id' => $t->id,
            'subject' => $t->subject?->name,
            'classroom' => $t->classroom?->name,
            'kkm' => $t->subject?->kkm !== null ? (float) $t->subject->kkm : 75.0,
        ])->all();
    }

    /** Penugasan yang dipilih (query `ts`) atau yang pertama. */
    protected function selectedAssignment(Request $request, Collection $assignments): ?TeacherSubject
    {
        $id = $request->integer('ts');

        return ($id ? $assignments->firstWhere('id', $id) : null) ?? $assignments->first();
    }

    /** Pastikan penugasan milik user (atau admin), kembalikan model. */
    protected function authorizedAssignment(Request $request, int $id): TeacherSubject
    {
        $ts = $this->assignments($request)->firstWhere('id', $id);
        abort_unless($ts, 403, 'Anda tidak mengampu mapel/kelas tersebut pada semester aktif.');

        return $ts;
    }

    protected function classStudents(int $classroomId): array
    {
        return DB::table('students')
            ->join('classroom_students as cs', 'cs.student_id', '=', 'students.id')
            ->where('cs.classroom_id', $classroomId)
            ->where('cs.status', 'aktif')
            ->where('students.is_active', true)
            ->whereNull('students.deleted_at')
            ->orderBy('students.name')
            ->get(['students.id', 'students.nis', 'students.name'])
            ->map(fn ($s) => ['id' => $s->id, 'nis' => $s->nis, 'name' => $s->name])
            ->all();
    }
}
