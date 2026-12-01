<?php

namespace App\Http\Controllers\Piket;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Semester;
use App\Models\Student;
use App\Models\StudentLateness;
use App\Models\User;
use App\Support\StudentRoster;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pencatatan keterlambatan siswa oleh Guru Piket.
 *
 * Dua jenis keterlambatan:
 *  - `pagi`      : terlambat saat jam masuk pagi.
 *  - `istirahat` : terlambat masuk kelas setelah jam istirahat (ditampilkan sebagai "siang").
 *
 * Satu siswa hanya boleh tercatat satu kali per jenis per hari.
 */
class KeterlambatanController extends Controller
{
    public const TYPES = ['pagi', 'istirahat'];

    public function index(Request $request): Response|RedirectResponse
    {
        // Jika request adalah browser reload / direct visit dengan parameter date lama,
        // redirect ke route default agar tampilan awal selalu kembali ke tanggal hari ini.
        if (!$request->header('X-Inertia') && $request->has('date')) {
            return redirect()->route('guru.piket.keterlambatan');
        }

        $date = $this->resolveDate($request->query('date'));
        $semester = Semester::active();

        $records = StudentLateness::with(['student:id,nis,name', 'classroom:id,name', 'dutyTeacher:id,name', 'recordedBy:id,name'])
            ->whereDate('date', $date)
            ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
            ->orderByDesc('created_at')
            ->get();

        $studentIds = $records->pluck('student_id')->unique()->filter()->values()->all();
        $studentTotals = !empty($studentIds)
            ? StudentLateness::whereIn('student_id', $studentIds)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->selectRaw('student_id, COUNT(*) as total')
                ->groupBy('student_id')
                ->pluck('total', 'student_id')
                ->all()
            : [];

        return Inertia::render('Piket/Keterlambatan', [
            'date' => [
                'value' => $date->toDateString(),
                'label' => $date->copy()->locale('id')->translatedFormat('l, j F Y'),
                'is_today' => $date->isToday(),
                'max' => Carbon::today()->toDateString(),
            ],
            'semesterReady' => (bool) Semester::active(),
            'classrooms' => $this->classroomOptions(),
            'teachers' => $this->teacherOptions(),
            'currentTeacherId' => $request->user()->id,
            'records' => $records->map(fn(StudentLateness $r) => [
                'id' => $r->id,
                'type' => $r->type,
                'student_id' => $r->student_id,
                'nis' => $r->student?->nis,
                'name' => $r->student?->name,
                'classroom' => $r->classroom?->name,
                'duty_teacher_id' => $r->duty_teacher_id,
                'late_minutes' => $r->late_minutes,
                'arrival_time' => $r->arrival_time,
                'student_total_count' => (int) ($studentTotals[$r->student_id] ?? 1),
                'notes' => $r->notes,
                'time' => $r->created_at?->format('H:i'),
                'by' => $r->dutyTeacher?->name ?? $r->recordedBy?->name,
            ])->values()->all(),
        ]);
    }

    /**
     * Pencarian siswa (JSON) untuk form pencatatan.
     * Menyertakan penanda apakah siswa sudah tercatat terlambat pada tanggal tersebut.
     */
    public function students(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $classroomId = $request->integer('classroom_id') ?: null;
        $date = $this->resolveDate($request->query('date'));

        if ($q === '' && !$classroomId) {
            return response()->json(['students' => []]);
        }

        $students = StudentRoster::query()
            ->when($classroomId, fn($query) => $query->where('c.id', $classroomId))
            ->when($q !== '', function ($query) use ($q) {
                $like = '%' . str_replace(['%', '_'], ['\\%', '\\_'], $q) . '%';
                $query->where(fn($w) => $w
                    ->where('students.name', 'like', $like)
                    ->orWhere('students.nis', 'like', $like));
            })
            ->orderBy('students.name')
            ->limit(40)
            ->get();

        $recorded = StudentLateness::whereDate('date', $date)
            ->whereIn('student_id', $students->pluck('id'))
            ->get(['student_id', 'type'])
            ->groupBy('student_id');

        return response()->json([
            'students' => $students->map(fn($s) => [
                'id' => $s->id,
                'nis' => $s->nis,
                'name' => $s->name,
                'classroom' => $s->classroom_name,
                'recorded' => ($recorded[$s->id] ?? collect())->pluck('type')->values()->all(),
            ])->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        // Penanganan input masal / multi-row (dinamis)
        if ($request->has('entries')) {
            $data = $request->validate([
                'date' => ['required', 'date', 'before_or_equal:today'],
                'duty_teacher_id' => ['nullable', 'integer', 'exists:users,id'],
                'entries' => ['required', 'array', 'min:1'],
                'entries.*.student_id' => ['required', 'integer', Rule::exists('students', 'id')->where('is_active', true)],
                'entries.*.type' => ['required', Rule::in(self::TYPES)],
                'entries.*.late_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
                'entries.*.arrival_time' => ['nullable', 'regex:/^([01]\d|2[0-3])[:.][0-5]\d$/'],
                'entries.*.notes' => ['nullable', 'string', 'max:255'],
            ], $this->messages());

            $date = Carbon::parse($data['date'])->toDateString();
            $dutyTeacherId = $request->user()->id;
            $semesterId = Semester::active()?->id;

            $savedCount = 0;
            $skippedCount = 0;

            DB::transaction(function () use ($data, $date, $dutyTeacherId, $semesterId, $request, &$savedCount, &$skippedCount) {
                $studentIds = collect($data['entries'])->pluck('student_id')->unique()->all();
                $rosterMap = StudentRoster::query()
                    ->whereIn('students.id', $studentIds)
                    ->pluck('classroom_id', 'id')
                    ->all();
                $students = Student::whereIn('id', $studentIds)->get()->keyBy('id');

                foreach ($data['entries'] as $entry) {
                    $studentId = (int) $entry['student_id'];
                    $type = $entry['type'];

                    $exists = StudentLateness::where('student_id', $studentId)
                        ->whereDate('date', $date)
                        ->where('type', $type)
                        ->exists();

                    if ($exists) {
                        $skippedCount++;
                        continue;
                    }

                    $student = $students->get($studentId);
                    $classroomId = $rosterMap[$studentId] ?? null;

                    $record = StudentLateness::create([
                        'date' => $date,
                        'type' => $type,
                        'student_id' => $studentId,
                        'classroom_id' => $classroomId,
                        'duty_teacher_id' => $dutyTeacherId,
                        'recorded_by' => $request->user()->id,
                        'semester_id' => $semesterId,
                        'late_minutes' => $entry['late_minutes'] ?? null,
                        'arrival_time' => $this->cleanArrivalTime($entry['arrival_time'] ?? null),
                        'notes' => $this->cleanNotes($entry['notes'] ?? null),
                    ]);

                    AuditLog::record(
                        'record_student_lateness',
                        $record,
                        null,
                        [
                            'student_id' => $studentId,
                            'student_name' => $student?->name,
                            'type' => $type,
                            'date' => $date,
                            'notes' => $record->notes,
                        ]
                    );

                    $savedCount++;
                }
            });

            if ($savedCount === 0 && $skippedCount > 0) {
                return back()->withErrors([
                    'entries' => "Semua siswa yang dipilih sudah tercatat keterlambatannya pada tanggal tersebut ({$skippedCount} siswa dilewati).",
                ]);
            }

            $message = "Berhasil mencatat keterlambatan untuk {$savedCount} siswa.";
            if ($skippedCount > 0) {
                $message .= " ({$skippedCount} siswa dilewati karena sudah tercatat).";
            }

            return redirect()
                ->route('guru.piket.keterlambatan')
                ->with('success', $message);
        }

        // Penanganan input satuan (fallback kompatibilitas)
        $data = $request->validate([
            'student_id' => ['required', 'integer', Rule::exists('students', 'id')->where('is_active', true)],
            'type' => ['required', Rule::in(self::TYPES)],
            'date' => ['required', 'date', 'before_or_equal:today'],
            'duty_teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'late_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
            'arrival_time' => ['nullable', 'regex:/^([01]\d|2[0-3])[:.][0-5]\d$/'],
            'notes' => ['nullable', 'string', 'max:255'],
        ], $this->messages());

        $date = Carbon::parse($data['date'])->toDateString();

        $duplicate = StudentLateness::where('student_id', $data['student_id'])
            ->whereDate('date', $date)
            ->where('type', $data['type'])
            ->exists();

        if ($duplicate) {
            return back()->withErrors([
                'student_id' => 'Siswa ini sudah tercatat ' . $this->typeLabel($data['type']) . ' pada tanggal tersebut.',
            ]);
        }

        $student = Student::findOrFail($data['student_id']);
        $classroomId = StudentRoster::query()->where('students.id', $student->id)->first()?->classroom_id;
        $dutyTeacherId = $request->user()->id;

        $record = StudentLateness::create([
            'date' => $date,
            'type' => $data['type'],
            'student_id' => $student->id,
            'classroom_id' => $classroomId,
            'duty_teacher_id' => $dutyTeacherId,
            'recorded_by' => $request->user()->id,
            'semester_id' => Semester::active()?->id,
            'late_minutes' => $data['late_minutes'] ?? null,
            'arrival_time' => $this->cleanArrivalTime($data['arrival_time'] ?? null),
            'notes' => $this->cleanNotes($data['notes'] ?? null),
        ]);

        AuditLog::record(
            'record_student_lateness',
            $record,
            null,
            [
                'student_id' => $student->id,
                'student_name' => $student->name,
                'type' => $data['type'],
                'date' => $date,
                'notes' => $record->notes,
            ]
        );

        return redirect()
            ->route('guru.piket.keterlambatan')
            ->with('success', "{$student->name} dicatat {$this->typeLabel($data['type'])}.");
    }

    public function update(Request $request, StudentLateness $lateness): RedirectResponse
    {
        $data = $request->validate([
            'type' => ['required', Rule::in(self::TYPES)],
            'duty_teacher_id' => ['nullable', 'integer', 'exists:users,id'],
            'late_minutes' => ['nullable', 'integer', 'min:1', 'max:600'],
            'arrival_time' => ['nullable', 'regex:/^([01]\d|2[0-3])[:.][0-5]\d$/'],
            'notes' => ['nullable', 'string', 'max:255'],
        ], $this->messages());

        $duplicate = StudentLateness::where('student_id', $lateness->student_id)
            ->whereDate('date', $lateness->date)
            ->where('type', $data['type'])
            ->where('id', '!=', $lateness->id)
            ->exists();

        if ($duplicate) {
            return back()->withErrors([
                'type' => 'Siswa ini sudah tercatat ' . $this->typeLabel($data['type']) . ' pada tanggal tersebut.',
            ]);
        }

        $oldValues = [
            'type' => $lateness->type,
            'duty_teacher_id' => $lateness->duty_teacher_id,
            'late_minutes' => $lateness->late_minutes,
            'arrival_time' => $lateness->arrival_time,
            'notes' => $lateness->notes,
        ];

        $lateness->update([
            'type' => $data['type'],
            'duty_teacher_id' => !empty($data['duty_teacher_id']) ? (int) $data['duty_teacher_id'] : $lateness->duty_teacher_id,
            'late_minutes' => $data['late_minutes'] ?? null,
            'arrival_time' => $this->cleanArrivalTime($data['arrival_time'] ?? null),
            'notes' => $this->cleanNotes($data['notes'] ?? null),
        ]);

        AuditLog::record(
            'update_student_lateness',
            $lateness,
            $oldValues,
            [
                'type' => $lateness->type,
                'duty_teacher_id' => $lateness->duty_teacher_id,
                'late_minutes' => $lateness->late_minutes,
                'arrival_time' => $lateness->arrival_time,
                'notes' => $lateness->notes,
            ]
        );

        return back()->with('success', 'Catatan keterlambatan berhasil diperbarui.');
    }

    public function destroy(StudentLateness $lateness): RedirectResponse
    {
        $name = $lateness->student?->name ?? 'Siswa';
        $oldValues = [
            'student' => $name,
            'type' => $lateness->type,
            'date' => (string) $lateness->date,
            'notes' => $lateness->notes,
        ];

        $lateness->delete();

        AuditLog::record(
            'delete_student_lateness',
            $lateness,
            $oldValues
        );

        return back()->with('success', "Catatan keterlambatan {$name} dihapus.");
    }

    private function teacherOptions(): array
    {
        return User::query()
            ->whereHas('roles', fn($q) => $q->whereIn('name', ['guru', 'guru_piket']))
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn(User $u) => ['id' => $u->id, 'name' => $u->name])
            ->all();
    }

    private function classroomOptions(): array
    {
        return DB::table('classrooms')
            ->when(StudentRoster::academicYearId(), fn($q, $ay) => $q->where('academic_year_id', $ay))
            ->orderBy('class_level_id')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn($c) => ['id' => $c->id, 'name' => $c->name])
            ->all();
    }

    private function resolveDate(mixed $input): Carbon
    {
        try {
            $date = $input ? Carbon::parse((string) $input)->startOfDay() : Carbon::today();
        } catch (\Throwable) {
            $date = Carbon::today();
        }

        return $date->isFuture() ? Carbon::today() : $date;
    }

    private function typeLabel(string $type): string
    {
        return $type === 'pagi' ? 'terlambat pagi' : 'terlambat siang';
    }

    private function cleanNotes(?string $notes): ?string
    {
        $notes = trim((string) $notes);

        return $notes === '' ? null : $notes;
    }

    private function cleanArrivalTime(?string $time): ?string
    {
        $time = trim((string) $time);
        if ($time === '') {
            return null;
        }

        return str_replace('.', ':', $time);
    }

    private function messages(): array
    {
        return [
            'entries.required' => 'Daftar keterlambatan siswa tidak boleh kosong.',
            'entries.min' => 'Minimal pilih 1 siswa untuk dicatat keterlambatannya.',
            'entries.*.student_id.required' => 'Pilih siswa pada setiap baris.',
            'entries.*.student_id.exists' => 'Data siswa tidak valid atau tidak aktif.',
            'entries.*.type.required' => 'Pilih jenis keterlambatan pada setiap baris.',
            'entries.*.type.in' => 'Jenis keterlambatan tidak valid.',
            'entries.*.notes.max' => 'Keterangan maksimal 255 karakter.',
            'entries.*.late_minutes.min' => 'Menit keterlambatan minimal 1.',
            'entries.*.late_minutes.max' => 'Menit keterlambatan maksimal 600.',
            'entries.*.late_minutes.integer' => 'Menit keterlambatan harus berupa angka.',
            'entries.*.arrival_time.regex' => 'Format jam telat harus HH:MM (contoh 07:58 atau 07.58).',
            'student_id.required' => 'Pilih siswa terlebih dahulu.',
            'student_id.exists' => 'Siswa tidak ditemukan atau tidak aktif.',
            'type.required' => 'Pilih jenis keterlambatan.',
            'type.in' => 'Jenis keterlambatan tidak valid.',
            'date.before_or_equal' => 'Tanggal tidak boleh melebihi hari ini.',
            'late_minutes.min' => 'Menit keterlambatan minimal 1.',
            'late_minutes.max' => 'Menit keterlambatan maksimal 600.',
            'late_minutes.integer' => 'Menit keterlambatan harus berupa angka.',
            'arrival_time.regex' => 'Format jam telat harus HH:MM (contoh 07:58 atau 07.58).',
            'notes.max' => 'Keterangan maksimal 255 karakter.',
        ];
    }
}
