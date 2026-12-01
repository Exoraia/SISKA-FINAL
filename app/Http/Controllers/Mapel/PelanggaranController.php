<?php

namespace App\Http\Controllers\Mapel;

use App\Http\Controllers\Controller;
use App\Models\AttitudeAssessment;
use App\Models\AuditLog;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\TeacherSubject;
use App\Models\Violation;
use App\Models\ViolationType;
use App\Services\DisciplineService;
use App\Support\StudentRoster;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Laporan siswa bermasalah (pelanggaran) oleh Guru Mapel.
 * Jenis pelanggaran diambil dinamis dari master `violation_types`.
 */
class PelanggaranController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $semester = Semester::active();
        $subjectFilter = $request->integer('subject_id') ?: null;

        $query = Violation::activeRecord($semester)
            ->whereNull('attendance_session_id')
            ->with([
                'student:id,nis,name',
                'violationType:id,name,category,aspect,validity_period,score,description',
                'subject:id,name,code',
                'reporter:id,name',
            ])
            ->orderByDesc('date')
            ->orderByDesc('id');

        // Guru mapel hanya melihat laporan yang dibuatnya sendiri; admin melihat semua
        if (!$user->isAdmin()) {
            $query->where('reported_by', $user->id);
        }

        if ($subjectFilter) {
            $query->where('subject_id', $subjectFilter);
        }

        $violations = $query->get();

        $classrooms = StudentRoster::query()
            ->whereIn('students.id', $violations->pluck('student_id')->unique())
            ->pluck('classroom_name', 'students.id');

        // Daftar mata pelajaran yang diampu guru untuk pilihan pencatatan & filter rekap per mapel
        if ($user->isAdmin()) {
            $subjects = Subject::where('is_active', true)->orderBy('name')->get(['id', 'name', 'code']);
        } else {
            $subjectIds = TeacherSubject::where('user_id', $user->id)
                ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
                ->pluck('subject_id')
                ->unique();
            $subjects = Subject::whereIn('id', $subjectIds)->orderBy('name')->get(['id', 'name', 'code']);
        }

        return Inertia::render('Mapel/Pelanggaran', [
            'semesterReady' => (bool) $semester,
            'classrooms' => StudentRoster::classroomOptions(),
            'subjects' => $subjects->values()->all(),
            'selectedSubjectId' => $subjectFilter,
            'isAdmin' => $user->isAdmin(),
            'today' => Carbon::today()->toDateString(),
            'aspects' => AttitudeAssessment::ASPECTS,
            'violationTypes' => ViolationType::where('is_active', true)
                ->where('name', 'not like', '%Tidak masuk tanpa keterangan (alpa)%')
                ->where('name', 'not like', 'Terlambat datang ke sekolah%')
                ->where('name', 'not like', 'Terlambat masuk kelas setelah istirahat%')
                ->orderByRaw("CASE validity_period WHEN 'semester' THEN 1 ELSE 2 END")
                ->orderBy('id')
                ->get(['id', 'name', 'category', 'aspect', 'validity_period', 'score', 'description'])
                ->all(),
            'records' => $violations->map(function (Violation $v) use ($classrooms) {
                $evidenceUrl = null;
                $evidenceSize = null;
                if ($v->evidence_path) {
                    $evidenceUrl = asset('storage/' . ltrim($v->evidence_path, '/'));
                    $fullPath = storage_path('app/public/' . ltrim($v->evidence_path, '/\\'));
                    if (is_file($fullPath)) {
                        $size = @filesize($fullPath);
                        $evidenceSize = $size !== false ? $size : null;
                    }
                }

                return [
                    'id' => $v->id,
                    'student_id' => $v->student_id,
                    'nis' => $v->student?->nis,
                    'name' => $v->student?->name,
                    'classroom' => $classrooms[$v->student_id] ?? '—',
                    'violation_type_id' => $v->violation_type_id,
                    'type' => $v->violationType?->name,
                    'category' => $v->violationType?->category,
                    'aspect' => $v->violationType?->aspect ?? 'disiplin',
                    'validity_period' => $v->effectiveValidityPeriod(),
                    'validity_label' => $v->validityLabel(),
                    'score' => $v->violationType?->score,
                    'subject_id' => $v->subject_id,
                    'subject_name' => $v->subject?->name,
                    'date' => $v->date?->toDateString(),
                    'date_label' => $v->date?->locale('id')->translatedFormat('j F Y'),
                    'description' => $v->description,
                    'evidence_url' => $evidenceUrl,
                    'evidence_size' => $evidenceSize,
                    'by' => $v->reporter?->name,
                    'reported_by' => $v->reported_by,
                ];
            })->values()->all(),
        ]);
    }

    public function students(Request $request, DisciplineService $disciplineService): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $classroomId = $request->integer('classroom_id') ?: null;

        if ($q === '' && !$classroomId) {
            return response()->json(['students' => []]);
        }

        $semester = Semester::active();
        $students = StudentRoster::search($q, $classroomId);
        $studentIds = $students->pluck('id');

        $disciplineMap = $disciplineService->summarize($studentIds, $semester);

        return response()->json([
            'students' => $students->map(function ($s) use ($disciplineMap) {
                $d = $disciplineMap[$s->id] ?? null;
                $deduction = (int) ($d['total_deductions'] ?? 0);
                $remainingPoints = (int) ($d['points_left'] ?? 100);

                return [
                    'id' => $s->id,
                    'nis' => $s->nis,
                    'name' => $s->name,
                    'classroom' => $s->classroom_name,
                    'deduction' => $deduction,
                    'remaining_points' => $remainingPoints,
                    'sp_label' => $d['sp_label'] ?? null,
                    'violation_count' => (int) ($d['counts']['violations'] ?? 0),
                ];
            })->values()->all(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        @set_time_limit(180);

        $data = $request->validate([
            'student_id' => ['required', 'integer', Rule::exists('students', 'id')->where('is_active', true)],
            'evidence' => ['required', 'file', 'max:51200'],
            ...$this->rules(),
        ], $this->messages());

        $semester = Semester::active();
        if (!$semester) {
            return back()->withErrors(['violation_type_id' => 'Semester aktif belum diatur oleh administrator.']);
        }

        $user = $request->user();
        $subjectId = !empty($data['subject_id']) ? (int) $data['subject_id'] : null;

        if ($subjectId && !$user->isAdmin()) {
            $allowedSubjectIds = TeacherSubject::where('user_id', $user->id)
                ->where('semester_id', $semester->id)
                ->pluck('subject_id')
                ->all();
            if (!in_array($subjectId, $allowedSubjectIds, true)) {
                return back()->withErrors(['subject_id' => 'Anda hanya dapat memilih mata pelajaran yang Anda ampu pada semester aktif.']);
            }
        }

        // Jika subject_id belum dipilih manual, deteksi otomatis mapel yang diajar guru ini
        if (!$subjectId && !$user->isAdmin()) {
            $subjectId = TeacherSubject::where('user_id', $user->id)
                ->where('semester_id', $semester->id)
                ->value('subject_id');
        }

        $dateStr = Carbon::parse($data['date'])->toDateString();
        $targetSemesterId = Semester::whereDate('start_date', '<=', $dateStr)
            ->whereDate('end_date', '>=', $dateStr)
            ->value('id') ?? $semester->id;

        $evidencePath = $this->storeVerifiedEvidence($request->file('evidence'));
        if (!$evidencePath) {
            return back()->withErrors(['evidence' => 'File bukti laporan harus berupa gambar yang valid (JPG, JPEG, PNG, atau WEBP).']);
        }

        $violation = Violation::create([
            'student_id' => $data['student_id'],
            'violation_type_id' => $data['violation_type_id'],
            'subject_id' => $subjectId,
            'source' => 'mapel',
            'semester_id' => $targetSemesterId,
            'reported_by' => $user->id,
            'date' => $dateStr,
            'description' => $this->clean($data['description'] ?? null),
            'evidence_path' => $evidencePath,
        ]);

        $violation->load(['student:id,name', 'violationType:id,name,category,score', 'subject:id,name']);

        AuditLog::record('record_student_violation', $violation, null, [
            'student_id' => $violation->student_id,
            'student_name' => $violation->student?->name,
            'subject_id' => $violation->subject_id,
            'subject_name' => $violation->subject?->name,
            'violation_type' => $violation->violationType?->name,
            'category' => $violation->violationType?->category,
            'deduction' => $violation->violationType?->score,
        ]);

        return back()->with('success', "Laporan pelanggaran {$violation->student?->name} berhasil disimpan. Poin berkurang {$violation->violationType?->score} poin.");
    }

    public function update(Request $request, Violation $violation): RedirectResponse
    {
        @set_time_limit(180);
        $this->authorizeOwner($request, $violation);

        $data = $request->validate([
            'evidence' => ['nullable', 'file', 'max:51200'],
            'remove_evidence' => ['nullable', 'boolean'],
            ...$this->rules(),
        ], $this->messages());

        $violation->load(['student:id,name', 'violationType:id,name,category,score']);
        $before = [
            'violation_type_id' => $violation->violation_type_id,
            'subject_id' => $violation->subject_id,
            'violation_type' => $violation->violationType?->name,
            'date' => $violation->date?->toDateString(),
            'description' => $violation->description,
        ];

        $user = $request->user();
        $activeSemester = Semester::active();
        $newSubjectId = array_key_exists('subject_id', $data) && $data['subject_id']
            ? (int) $data['subject_id']
            : $violation->subject_id;

        if ($newSubjectId && !$user->isAdmin() && $activeSemester) {
            $allowedSubjectIds = TeacherSubject::where('user_id', $user->id)
                ->where('semester_id', $activeSemester->id)
                ->pluck('subject_id')
                ->all();
            if (!in_array($newSubjectId, $allowedSubjectIds, true)) {
                return back()->withErrors(['subject_id' => 'Anda hanya dapat memilih mata pelajaran yang Anda ampu pada semester aktif.']);
            }
        }

        $dateStr = Carbon::parse($data['date'])->toDateString();
        $targetSemesterId = Semester::whereDate('start_date', '<=', $dateStr)
            ->whereDate('end_date', '>=', $dateStr)
            ->value('id') ?? $violation->semester_id;

        $evidencePath = $violation->evidence_path;
        if ($request->hasFile('evidence')) {
            $newPath = $this->storeVerifiedEvidence($request->file('evidence'));
            if (!$newPath) {
                return back()->withErrors(['evidence' => 'File bukti laporan harus berupa gambar yang valid (JPG, JPEG, PNG, atau WEBP).']);
            }
            if ($evidencePath) {
                $this->deleteEvidenceFile($evidencePath);
            }
            $evidencePath = $newPath;
        } elseif ($request->boolean('remove_evidence') && $evidencePath) {
            $this->deleteEvidenceFile($evidencePath);
            $evidencePath = null;
        }

        $violation->update([
            'violation_type_id' => $data['violation_type_id'],
            'subject_id' => $newSubjectId,
            'semester_id' => $targetSemesterId,
            'date' => $dateStr,
            'description' => $this->clean($data['description'] ?? null),
            'evidence_path' => $evidencePath,
        ]);

        $violation->load(['violationType:id,name,category,score']);

        AuditLog::record('update_student_violation', $violation, $before, [
            'student_id' => $violation->student_id,
            'student_name' => $violation->student?->name,
            'violation_type' => $violation->violationType?->name,
            'category' => $violation->violationType?->category,
            'deduction' => $violation->violationType?->score,
        ]);

        return back()->with('success', 'Laporan pelanggaran berhasil diperbarui.');
    }

    public function destroy(Request $request, Violation $violation): RedirectResponse
    {
        $this->authorizeOwner($request, $violation);

        $violation->load(['student:id,name', 'violationType:id,name,category,score']);
        $name = $violation->student?->name ?? 'Siswa';

        AuditLog::record('delete_student_violation', $violation, [
            'student_id' => $violation->student_id,
            'student_name' => $name,
            'violation_type' => $violation->violationType?->name,
            'category' => $violation->violationType?->category,
            'deduction' => $violation->violationType?->score,
        ], null);

        if ($violation->evidence_path) {
            $this->deleteEvidenceFile($violation->evidence_path);
        }

        $violation->delete();

        return back()->with('success', "Laporan pelanggaran {$name} dihapus.");
    }

    private function rules(): array
    {
        return [
            'violation_type_id' => ['required', 'integer', Rule::exists('violation_types', 'id')->where('is_active', true)],
            'subject_id' => ['nullable', 'integer', Rule::exists('subjects', 'id')],
            'date' => ['required', 'date', 'before_or_equal:today'],
            'description' => ['nullable', 'string', 'max:2000'],
        ];
    }

    private function clean(?string $text): ?string
    {
        $text = trim((string) $text);

        return $text === '' ? null : $text;
    }

    /**
     * Validasi header biner gambar via getimagesize() dan simpan via storeAs()
     * agar tidak bergantung pada ekstensi php_fileinfo.
     */
    private function storeVerifiedEvidence(UploadedFile $file): ?string
    {
        $realPath = $file->getRealPath();
        if (!$realPath || !is_file($realPath)) {
            return null;
        }

        $info = @getimagesize($realPath);
        if ($info === false || !isset($info[2])) {
            return null;
        }

        $ext = match ($info[2]) {
            IMAGETYPE_JPEG => 'jpg',
            IMAGETYPE_PNG  => 'png',
            IMAGETYPE_WEBP => 'webp',
            default        => null,
        };

        if ($ext === null) {
            return null;
        }

        $dir = storage_path('app/public/violations');
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }

        $filename = Str::random(40) . '.' . $ext;
        $file->move($dir, $filename);

        return is_file($dir . DIRECTORY_SEPARATOR . $filename) ? 'violations/' . $filename : null;
    }

    private function deleteEvidenceFile(?string $relativePath): void
    {
        if (!$relativePath) {
            return;
        }
        $fullPath = storage_path('app/public/' . ltrim($relativePath, '/\\'));
        if (is_file($fullPath)) {
            @unlink($fullPath);
        }
    }

    private function authorizeOwner(Request $request, Violation $violation): void
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $violation->reported_by === $user->id,
            403,
            'Hanya pelapor atau admin yang dapat mengubah laporan ini.'
        );
    }

    private function messages(): array
    {
        return [
            'student_id.required' => 'Pilih siswa terlebih dahulu.',
            'student_id.exists' => 'Siswa tidak ditemukan atau tidak aktif.',
            'violation_type_id.required' => 'Pilih jenis pelanggaran.',
            'violation_type_id.exists' => 'Jenis pelanggaran tidak valid.',
            'evidence.required' => 'Foto bukti laporan / surat keterangan bertanda tangan siswa wajib diunggah.',
            'evidence.image' => 'File bukti laporan harus berupa gambar (JPG, JPEG, PNG, atau WEBP).',
            'evidence.mimes' => 'Format foto bukti harus JPG, JPEG, PNG, atau WEBP.',
            'evidence.max' => 'Ukuran foto bukti maksimal 50 MB.',
            'date.required' => 'Tanggal wajib diisi.',
            'date.before_or_equal' => 'Tanggal tidak boleh melebihi hari ini.',
        ];
    }
}
