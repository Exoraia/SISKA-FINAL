<?php

namespace App\Http\Controllers\Mapel;

use App\Http\Controllers\Controller;
use App\Models\Achievement;
use App\Models\AuditLog;
use App\Models\Semester;
use App\Models\User;
use App\Support\StudentRoster;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Prestasi siswa (lomba, dll.) yang diinput Guru Mapel beserta guru pembimbingnya.
 */
class PrestasiController extends Controller
{
    public const CATEGORIES = ['akademik', 'non_akademik', 'ekstrakurikuler'];
    public const LEVELS = ['sekolah', 'kota', 'provinsi', 'nasional', 'internasional'];

    public function index(Request $request): Response
    {
        $semester = Semester::active();

        $achievements = Achievement::with(['student:id,nis,name', 'supervisor:id,name', 'recorder:id,name'])
            ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->get();

        $classrooms = StudentRoster::query()
            ->whereIn('students.id', $achievements->pluck('student_id')->unique())
            ->pluck('classroom_name', 'students.id');

        return Inertia::render('Mapel/Prestasi', [
            'semesterReady' => (bool) Semester::active(),
            'classrooms' => StudentRoster::classroomOptions(),
            'teachers' => $this->teacherOptions(),
            'currentTeacherId' => $request->user()->id,
            'isAdmin' => $request->user()->isAdmin(),
            'today' => Carbon::today()->toDateString(),
            'options' => [
                'categories' => self::CATEGORIES,
                'levels' => self::LEVELS,
            ],
            'records' => $achievements->map(fn (Achievement $a) => [
                'id' => $a->id,
                'student_id' => $a->student_id,
                'nis' => $a->student?->nis,
                'name' => $a->student?->name,
                'classroom' => $classrooms[$a->student_id] ?? '—',
                'title' => $a->title,
                'category' => $a->category,
                'level' => $a->level,
                'rank' => $a->rank,
                'date' => $a->date?->toDateString(),
                'date_label' => $a->date?->locale('id')->translatedFormat('j F Y'),
                'description' => $a->description,
                'supervisor_id' => $a->supervisor_id,
                'supervisor' => $a->supervisor?->name,
                'by' => $a->recorder?->name,
                'recorded_by' => $a->recorded_by,
            ])->values()->all(),
        ]);
    }

    public function students(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $classroomId = $request->integer('classroom_id') ?: null;

        if ($q === '' && !$classroomId) {
            return response()->json(['students' => []]);
        }

        return response()->json([
            'students' => StudentRoster::search($q, $classroomId)->map(fn ($s) => [
                'id' => $s->id,
                'nis' => $s->nis,
                'name' => $s->name,
                'classroom' => $s->classroom_name,
            ])->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'student_id' => ['required', 'integer', Rule::exists('students', 'id')->where('is_active', true)],
            ...$this->rules(),
        ], $this->messages());

        $semester = Semester::active();
        if (!$semester) {
            return back()->withErrors(['title' => 'Semester aktif belum diatur oleh administrator.']);
        }

        $achievement = Achievement::create([
            ...$this->clean($data),
            'student_id' => $data['student_id'],
            'semester_id' => $semester->id,
            'recorded_by' => $request->user()->id,
            'supervisor_id' => $data['supervisor_id'] ?? $request->user()->id,
        ]);

        AuditLog::record('record_student_achievement', $achievement, null, [
            'student_id' => $achievement->student_id,
            'title'      => $achievement->title,
            'category'   => $achievement->category,
            'level'      => $achievement->level,
        ]);

        return back()->with('success', "Prestasi \"{$achievement->title}\" untuk {$achievement->student->name} berhasil disimpan.");
    }

    public function update(Request $request, Achievement $achievement): RedirectResponse
    {
        $this->authorizeOwner($request, $achievement);

        $data = $request->validate($this->rules(), $this->messages());
        $old = ['title' => $achievement->title, 'category' => $achievement->category, 'level' => $achievement->level];

        $achievement->update([
            ...$this->clean($data),
            'supervisor_id' => $data['supervisor_id'] ?? $achievement->supervisor_id,
        ]);

        AuditLog::record('update_student_achievement', $achievement, $old, [
            'student_id' => $achievement->student_id,
            'title'      => $achievement->title,
            'category'   => $achievement->category,
            'level'      => $achievement->level,
        ]);

        return back()->with('success', 'Data prestasi berhasil diperbarui.');
    }

    public function destroy(Request $request, Achievement $achievement): RedirectResponse
    {
        $this->authorizeOwner($request, $achievement);

        $name = $achievement->student?->name ?? 'Siswa';
        AuditLog::record('delete_student_achievement', $achievement, [
            'student_id' => $achievement->student_id,
            'title'      => $achievement->title,
        ], null);
        $achievement->delete();

        return back()->with('success', "Prestasi {$name} dihapus.");
    }

    private function rules(): array
    {
        return [
            'title' => ['required', 'string', 'max:255'],
            'category' => ['required', Rule::in(self::CATEGORIES)],
            'level' => ['required', Rule::in(self::LEVELS)],
            'rank' => ['nullable', 'string', 'max:50'],
            'date' => ['required', 'date', 'before_or_equal:today'],
            'description' => ['nullable', 'string', 'max:2000'],
            'supervisor_id' => ['nullable', 'integer', 'exists:users,id'],
        ];
    }

    private function clean(array $data): array
    {
        $rank = trim((string) ($data['rank'] ?? ''));
        $description = trim((string) ($data['description'] ?? ''));

        return [
            'title' => trim($data['title']),
            'category' => $data['category'],
            'level' => $data['level'],
            'rank' => $rank === '' ? null : $rank,
            'date' => Carbon::parse($data['date'])->toDateString(),
            'description' => $description === '' ? null : $description,
        ];
    }

    private function authorizeOwner(Request $request, Achievement $achievement): void
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $achievement->recorded_by === $user->id || $achievement->supervisor_id === $user->id,
            403,
            'Hanya pencatat, pembimbing, atau admin yang dapat mengubah data ini.'
        );
    }

    private function teacherOptions(): array
    {
        return User::query()
            ->whereHas('roles', fn ($q) => $q->where('name', 'guru'))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    private function messages(): array
    {
        return [
            'student_id.required' => 'Pilih siswa terlebih dahulu.',
            'student_id.exists' => 'Siswa tidak ditemukan atau tidak aktif.',
            'title.required' => 'Nama prestasi / lomba wajib diisi.',
            'category.required' => 'Pilih kategori prestasi.',
            'level.required' => 'Pilih tingkat prestasi.',
            'date.required' => 'Tanggal wajib diisi.',
            'date.before_or_equal' => 'Tanggal tidak boleh melebihi hari ini.',
        ];
    }
}
