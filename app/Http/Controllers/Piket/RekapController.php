<?php

namespace App\Http\Controllers\Piket;

use App\Http\Controllers\Controller;
use App\Models\Semester;
use App\Models\StudentLateness;
use App\Support\StudentRoster;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Rekap Keterlambatan Siswa untuk Guru Piket.
 *
 * Filter: periode (hari ini / minggu / bulan / semua / kustom), jenis (pagi / siang),
 * kelas, dan pencarian siswa. Menampilkan statistik ringkas, tren harian,
 * rekap per siswa (frekuensi), rekap per kelas, serta seluruh catatan untuk ekspor CSV.
 */
class RekapController extends Controller
{
    public function index(Request $request): Response
    {
        $range = in_array($request->query('range'), ['today', 'week', 'month', 'all', 'custom'], true)
            ? $request->query('range')
            : 'month';
        $type = in_array($request->query('type'), ['pagi', 'istirahat'], true) ? $request->query('type') : 'all';
        $classroomId = $request->integer('classroom_id') ?: null;
        $search = trim((string) $request->query('q', ''));
        $startInput = $request->query('start_date');
        $endInput = $request->query('end_date');

        $today = Carbon::today();
        $semester = Semester::active();

        $query = StudentLateness::with(['student:id,nis,name', 'classroom:id,name', 'recordedBy:id,name'])
            ->when($semester, fn ($q) => $q->where('semester_id', $semester->id), fn ($q) => $q->whereRaw('1 = 0'))
            ->when($type !== 'all', fn ($q) => $q->where('type', $type))
            ->when($classroomId, fn ($q) => $q->where('classroom_id', $classroomId))
            ->when($search !== '', function ($q) use ($search) {
                $like = '%'.str_replace(['%', '_'], ['\\%', '\\_'], $search).'%';
                $q->whereHas('student', fn ($s) => $s->where('name', 'like', $like)->orWhere('nis', 'like', $like));
            });

        [$start, $end] = $this->resolveRange($range, $today, $startInput, $endInput);
        if ($start && $end) {
            $query->whereBetween('date', [$start->toDateString(), $end->toDateString()]);
        }

        $rows = $query->orderByDesc('date')->orderByDesc('created_at')->get();

        $pagi = $rows->where('type', 'pagi')->count();
        $siang = $rows->where('type', 'istirahat')->count();
        $minutes = $rows->whereNotNull('late_minutes');

        $stats = [
            'total' => $rows->count(),
            'pagi' => $pagi,
            'siang' => $siang,
            'unique_students' => $rows->pluck('student_id')->unique()->count(),
            'avg_minutes' => $minutes->isNotEmpty() ? round($minutes->avg('late_minutes'), 1) : null,
            'days' => $rows->map(fn ($r) => $r->date->toDateString())->unique()->count(),
        ];

        $trend = $rows->groupBy(fn ($r) => $r->date->toDateString())
            ->map(fn ($group, $date) => [
                'date' => $date,
                'label' => Carbon::parse($date)->locale('id')->translatedFormat('j M'),
                'pagi' => $group->where('type', 'pagi')->count(),
                'siang' => $group->where('type', 'istirahat')->count(),
            ])
            ->sortKeys()
            ->take(-14)
            ->values()
            ->all();

        $studentCounts = $rows->groupBy('student_id')->map->count();

        $studentRecap = $rows->groupBy('student_id')->map(function ($group) {
            $first = $group->first();
            $total = $group->count();

            return [
                'id' => $first->student_id,
                'nis' => $first->student?->nis,
                'name' => $first->student?->name ?? 'Siswa tidak diketahui',
                'classroom' => $first->classroom?->name,
                'pagi' => $group->where('type', 'pagi')->count(),
                'siang' => $group->where('type', 'istirahat')->count(),
                'total' => $total,
                'total_minutes' => (int) $group->sum('late_minutes'),
                'last_date' => $first->date->locale('id')->translatedFormat('j M Y'),
                'last_arrival_time' => $first->arrival_time,
                'history' => $group->map(fn ($r) => $this->record($r, $total))->values()->all(),
            ];
        })->sortBy([['total', 'desc'], ['name', 'asc']])->values()->all();

        $classRecap = $rows->groupBy('classroom_id')->map(function ($group) {
            $first = $group->first();

            return [
                'id' => $first->classroom_id,
                'name' => $first->classroom?->name ?? 'Tanpa kelas',
                'pagi' => $group->where('type', 'pagi')->count(),
                'siang' => $group->where('type', 'istirahat')->count(),
                'total' => $group->count(),
                'students' => $group->pluck('student_id')->unique()->count(),
            ];
        })->sortBy([['total', 'desc'], ['name', 'asc']])->values()->all();

        return Inertia::render('Piket/Rekap', [
            'filters' => [
                'range' => $range,
                'type' => $type,
                'classroom_id' => $classroomId,
                'q' => $search,
                'start_date' => $startInput,
                'end_date' => $endInput,
            ],
            'periodLabel' => $this->periodLabel($range, $start, $end),
            'classrooms' => DB::table('classrooms')
                ->when(StudentRoster::academicYearId(), fn ($q, $ay) => $q->where('academic_year_id', $ay))
                ->orderBy('class_level_id')
                ->orderBy('name')
                ->get(['id', 'name'])
                ->map(fn ($c) => ['id' => $c->id, 'name' => $c->name])
                ->all(),
            'stats' => $stats,
            'trend' => $trend,
            'studentRecap' => $studentRecap,
            'classRecap' => $classRecap,
            'canManage' => $request->user()->isGuru() || $request->user()->isAdmin(),
            'records' => $rows->map(fn ($r) => $this->record($r, (int) ($studentCounts[$r->student_id] ?? 1)))->values()->all(),
        ]);
    }

    private function record(StudentLateness $r, int $studentTotalCount = 1): array
    {
        return [
            'id' => $r->id,
            'student_id' => $r->student_id,
            'date' => $r->date->toDateString(),
            'date_label' => $r->date->copy()->locale('id')->translatedFormat('D, j M Y'),
            'type' => $r->type,
            'nis' => $r->student?->nis,
            'name' => $r->student?->name,
            'classroom' => $r->classroom?->name,
            'late_minutes' => $r->late_minutes,
            'arrival_time' => $r->arrival_time,
            'student_total_count' => $studentTotalCount,
            'notes' => $r->notes,
            'time' => $r->created_at?->format('H:i'),
            'by' => $r->recordedBy?->name,
        ];
    }

    /**
     * @return array{0: ?Carbon, 1: ?Carbon}
     */
    private function resolveRange(string $range, Carbon $today, mixed $startInput, mixed $endInput): array
    {
        return match ($range) {
            'today' => [$today->copy(), $today->copy()],
            'week' => [$today->copy()->startOfWeek(), $today->copy()->endOfWeek()],
            'month' => [$today->copy()->startOfMonth(), $today->copy()->endOfMonth()],
            'custom' => $this->customRange($startInput, $endInput),
            default => [null, null],
        };
    }

    private function customRange(mixed $startInput, mixed $endInput): array
    {
        try {
            $start = $startInput ? Carbon::parse((string) $startInput)->startOfDay() : null;
            $end = $endInput ? Carbon::parse((string) $endInput)->startOfDay() : null;
        } catch (\Throwable) {
            return [null, null];
        }

        if ($start && ! $end) {
            $end = $start->copy();
        } elseif ($end && ! $start) {
            $start = $end->copy();
        }

        if ($start && $end && $start->gt($end)) {
            [$start, $end] = [$end, $start];
        }

        return [$start, $end];
    }

    private function periodLabel(string $range, ?Carbon $start, ?Carbon $end): string
    {
        $fmt = fn (Carbon $d) => $d->copy()->locale('id')->translatedFormat('j M Y');

        return match (true) {
            $range === 'all' || ! $start || ! $end => 'Semua periode',
            $start->isSameDay($end) => $fmt($start),
            default => $fmt($start).' – '.$fmt($end),
        };
    }
}
