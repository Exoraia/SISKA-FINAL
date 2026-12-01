<?php

namespace App\Http\Controllers\Mapel;

use App\Http\Controllers\Controller;
use App\Http\Controllers\Mapel\Concerns\ResolvesTeaching;
use App\Models\Assessment;
use App\Models\AssessmentType;
use App\Models\AuditLog;
use App\Models\FinalGrade;
use App\Models\Grade;
use App\Models\ImportBatch;
use App\Models\Score;
use App\Models\Semester;
use App\Services\GradingService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Input nilai (tugas, UH, PTS, PAS, blok) per mapel & kelas yang diampu.
 * Satu "penilaian" = kombinasi jenis + label (mis. "uh|UH 1"), nilai disimpan per siswa.
 */
class NilaiController extends Controller
{
    use ResolvesTeaching;

    public const TYPES = [
        'tugas' => 'Tugas',
        'uh' => 'Ulangan Harian',
        'pts' => 'PTS',
        'pas' => 'PAS',
        'blok' => 'Blok',
    ];

    public function index(Request $request): Response
    {
        $assignments = $this->assignments($request);
        $selected = $this->selectedAssignment($request, $assignments);

        $students = [];
        $assessments = [];
        $scores = [];

        if ($selected) {
            $students = $this->classStudents($selected->classroom_id);

            $grades = Grade::where('subject_id', $selected->subject_id)
                ->where('classroom_id', $selected->classroom_id)
                ->where('semester_id', $selected->semester_id)
                ->orderBy('date')->orderBy('id')
                ->get();

            foreach ($grades as $g) {
                $key = $g->type . '|' . $g->label;
                $assessments[$key] ??= [
                    'key' => $key,
                    'type' => $g->type,
                    'label' => $g->label,
                    'date' => $g->date?->toDateString(),
                    'max_score' => (float) $g->max_score,
                ];
                $scores[$g->student_id][$key] = (float) $g->score;
            }

            // Pastikan setiap siswa memiliki skor untuk setiap penilaian yang ada (jika null, otomatis bernilai 0)
            foreach ($students as $student) {
                $sid = is_array($student) ? $student['id'] : $student->id;
                foreach ($assessments as $key => $ass) {
                    if (!isset($scores[$sid][$key])) {
                        $scores[$sid][$key] = 0.0;
                    }
                }
            }
        }

        $activeSemester = Semester::active();

        return Inertia::render('Mapel/Nilai', [
            'semesterReady' => (bool) $activeSemester,
            'assignments' => $this->assignmentOptions($assignments),
            'selectedId' => $selected?->id,
            'types' => self::TYPES,
            'weights' => GradingService::weightsForSemester($selected?->semester_id ?? $activeSemester?->id),
            'today' => Carbon::today()->toDateString(),
            'students' => $students,
            'assessments' => array_values($assessments),
            'scores' => (object) $scores,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'teacher_subject_id' => ['required', 'integer'],
            'type' => ['required', Rule::in(array_keys(self::TYPES))],
            'label' => ['required', 'string', 'max:100'],
            'date' => ['required', 'date', 'before_or_equal:today'],
            'max_score' => ['nullable', 'numeric', 'min:1', 'max:100'],
            'scores' => ['required', 'array'],
            'scores.*.student_id' => ['required', 'integer'],
            'scores.*.score' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ], [
            'label.required' => 'Nama penilaian wajib diisi (contoh: UH 1).',

            'date.before_or_equal' => 'Tanggal tidak boleh melebihi hari ini.',
        ]);

        $ts = $this->authorizedAssignment($request, (int) $data['teacher_subject_id']);
        if (FinalGrade::where('teacher_subject_id', $ts->id)->whereNotNull('finalized_at')->exists()) {
            return back()->with('error', 'Nilai rapor untuk kelas ini sudah dikunci oleh Wali Kelas. Hubungi Wali Kelas untuk membuka kunci terlebih dahulu.');
        }
        $validIds = collect($this->classStudents($ts->classroom_id))->pluck('id')->all();
        $label = trim($data['label']);
        $maxScore = (float) ($data['max_score'] ?? 100);
        $dateStr = Carbon::parse($data['date'])->toDateString();

        $filteredRows = collect($data['scores'])
            ->filter(fn ($row) => in_array((int) $row['student_id'], $validIds, true))
            ->map(function ($row) {
                $score = $row['score'] ?? null;
                return [
                    'student_id' => (int) $row['student_id'],
                    'score' => ($score === null || $score === '') ? 0.0 : (float) $score,
                ];
            })
            ->values()
            ->all();

        $saved = GradingService::syncAssessmentScores(
            $ts,
            $data['type'],
            $label,
            $dateStr,
            $maxScore,
            $filteredRows,
            $request->user()->id
        );

        AuditLog::record('save_assessment_scores', $ts, null, [
            'type'               => $data['type'],
            'type_label'         => self::TYPES[$data['type']]['label'] ?? $data['type'],
            'label'              => $label,
            'date'               => $dateStr,
            'subject'            => $ts->subject?->name,
            'classroom'          => $ts->classroom?->name,
            'total_scores_saved' => $saved,
        ]);

        return back()->with('success', "Penilaian \"{$label}\" tersimpan ({$saved} nilai siswa).");
    }

    /**
     * Impor nilai hibrida dari file CSV (sinkronisasi manual + CSV berdasarkan NIS unik).
     */
    public function importCsv(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'teacher_subject_id' => ['required', 'integer'],
            'type' => ['required', Rule::in(array_keys(self::TYPES))],
            'label' => ['required', 'string', 'max:100'],
            'date' => ['required', 'date', 'before_or_equal:today'],
            'max_score' => ['nullable', 'numeric', 'min:1', 'max:100'],
            'overwrite_existing' => ['nullable', 'boolean'],
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:2048'],
        ]);

        $ts = $this->authorizedAssignment($request, (int) $data['teacher_subject_id']);
        if (FinalGrade::where('teacher_subject_id', $ts->id)->whereNotNull('finalized_at')->exists()) {
            return back()->with('error', 'Nilai rapor untuk kelas ini sudah dikunci oleh Wali Kelas. Impor CSV tidak dapat dilakukan.');
        }
        $studentsByNis = collect($this->classStudents($ts->classroom_id))->keyBy('nis');
        $label = trim($data['label']);
        $maxScore = (float) ($data['max_score'] ?? 100);
        $dateStr = Carbon::parse($data['date'])->toDateString();
        $overwrite = (bool) ($data['overwrite_existing'] ?? false);

        $file = $request->file('file');
        $lines = file($file->getRealPath(), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];

        $existingStudentIds = Grade::where('subject_id', $ts->subject_id)
            ->where('classroom_id', $ts->classroom_id)
            ->where('semester_id', $ts->semester_id)
            ->where('type', $data['type'])
            ->where('label', $label)
            ->pluck('student_id')
            ->all();

        $rowsToSave = [];
        $errors = [];
        $totalDataRows = 0;
        $headerParsed = false;

        foreach ($lines as $idx => $rawLine) {
            $line = trim($rawLine);
            if ($line === '') {
                continue;
            }
            $delimiter = str_contains($line, ';') ? ';' : ',';
            $cols = array_map('trim', str_getcsv($line, $delimiter));

            if (!$headerParsed) {
                $headerParsed = true;
                if (isset($cols[0]) && !ctype_digit($cols[0])) {
                    continue;
                }
            }

            $totalDataRows++;
            $nis = $cols[0] ?? '';
            $rawScore = $cols[2] ?? ($cols[1] ?? '');

            if ($nis === '' || !$studentsByNis->has($nis)) {
                $errors[] = ['line' => $idx + 1, 'nis' => $nis, 'reason' => 'NIS tidak terdaftar sebagai siswa aktif di kelas ini.'];
                continue;
            }

            if ($rawScore === '' || !is_numeric($rawScore)) {
                $errors[] = ['line' => $idx + 1, 'nis' => $nis, 'reason' => 'Format nilai tidak valid.'];
                continue;
            }

            $scoreVal = (float) $rawScore;
            if ($scoreVal < 0 || $scoreVal > $maxScore) {
                $errors[] = ['line' => $idx + 1, 'nis' => $nis, 'reason' => "Nilai di luar rentang 0 - {$maxScore}."];
                continue;
            }

            $studentId = (int) $studentsByNis[$nis]['id'];
            if (!$overwrite && in_array($studentId, $existingStudentIds, true)) {
                continue;
            }

            $rowsToSave[] = [
                'student_id' => $studentId,
                'score' => $scoreVal,
            ];
        }

        $batch = ImportBatch::create([
            'uploaded_by' => $request->user()->id,
            'module' => 'grades',
            'filename' => $file->getClientOriginalName(),
            'total_rows' => $totalDataRows,
            'valid_rows' => count($rowsToSave),
            'error_rows' => count($errors),
            'summary' => $errors,
            'status' => count($errors) === 0 ? 'completed' : (count($rowsToSave) > 0 ? 'partial' : 'failed'),
        ]);

        $saved = GradingService::syncAssessmentScores(
            $ts,
            $data['type'],
            $label,
            $dateStr,
            $maxScore,
            $rowsToSave,
            $request->user()->id,
            'import',
            $batch->id
        );

        $batch->update([
            'valid_rows' => $saved,
            'status' => count($errors) === 0 ? 'completed' : ($saved > 0 ? 'partial' : 'failed'),
        ]);

        AuditLog::record('import_csv', $batch, null, [
            'teacher_subject_id' => $ts->id,
            'label' => $label,
            'saved' => $saved,
            'failed' => count($errors),
        ]);

        $msg = "Impor CSV \"{$label}\" selesai: {$saved} nilai disimpan";
        if (count($errors) > 0) {
            $msg .= ', ' . count($errors) . ' baris dilewati karena tidak valid.';
        } else {
            $msg .= '.';
        }

        return back()->with('success', $msg);
    }

    public function destroy(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'teacher_subject_id' => ['required', 'integer'],
            'type' => ['required', Rule::in(array_keys(self::TYPES))],
            'label' => ['required', 'string', 'max:100'],
        ]);

        $ts = $this->authorizedAssignment($request, (int) $data['teacher_subject_id']);
        if (FinalGrade::where('teacher_subject_id', $ts->id)->whereNotNull('finalized_at')->exists()) {
            return back()->with('error', 'Nilai rapor untuk kelas ini sudah dikunci oleh Wali Kelas. Penilaian tidak dapat dihapus.');
        }

        Grade::where('subject_id', $ts->subject_id)
            ->where('classroom_id', $ts->classroom_id)
            ->where('semester_id', $ts->semester_id)
            ->where('type', $data['type'])
            ->where('label', $data['label'])
            ->delete();

        $typeId = AssessmentType::where('code', $data['type'])->value('id');
        if ($typeId) {
            $assessment = Assessment::where('teacher_subject_id', $ts->id)
                ->where('assessment_type_id', $typeId)
                ->where('title', $data['label'])
                ->first();
            if ($assessment) {
                Score::where('assessment_id', $assessment->id)->delete();
                $assessment->delete();
            }
        }

        AuditLog::record('delete_assessment', $ts, null, [
            'type'      => $data['type'],
            'label'     => $data['label'],
            'subject'   => $ts->subject?->name,
            'classroom' => $ts->classroom?->name,
        ]);

        return back()->with('success', "Penilaian \"{$data['label']}\" dihapus.");
    }
}
