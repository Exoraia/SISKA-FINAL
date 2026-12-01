<?php

namespace App\Http\Controllers\WaliKelas;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AttitudeAssessment;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Grade;
use App\Models\Semester;
use App\Models\Setting;
use App\Models\Student;
use App\Services\DisciplineService;
use App\Services\GradingService;
use App\Support\WarningLetterDocx;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportController extends Controller
{
    /**
     * Resolve dan validasi akses kelas (Wali Kelas hanya boleh kelasnya sendiri, Struktural & Admin boleh semua kelas).
     */
    private function resolveAuthorizedClassroom(Request $request): Classroom
    {
        $user = $request->user();
        $canViewAll = $user->isAdmin() || $user->hasPermission('guru.struktural.rekap');
        $requestedClassId = $request->integer('classroom_id') ?: null;

        if ($requestedClassId) {
            $classroom = Classroom::with('homeroomTeacher:id,name,nip')->find($requestedClassId);
            if (!$classroom) {
                abort(404, 'Kelas tidak ditemukan.');
            }
            if (!$canViewAll && (int) $classroom->homeroom_teacher_id !== (int) $user->id) {
                abort(403, 'Anda hanya dapat mengakses laporan untuk kelas binaan Anda sendiri.');
            }
            return $classroom;
        }

        if ($canViewAll) {
            $classroom = Classroom::with('homeroomTeacher:id,name,nip')
                ->whereNotNull('homeroom_teacher_id')
                ->first() ?? Classroom::with('homeroomTeacher:id,name,nip')->first();
            if (!$classroom) {
                abort(404, 'Belum ada data kelas.');
            }
            return $classroom;
        }

        $classroom = Classroom::with('homeroomTeacher:id,name,nip')
            ->where('homeroom_teacher_id', $user->id)
            ->first();

        if (!$classroom) {
            abort(403, 'Anda tidak terdaftar sebagai Wali Kelas aktif.');
        }

        return $classroom;
    }

    /**
     * Siapkan data lengkap laporan sikap & poin 100 untuk kelas (1 siswa, beberapa siswa terpilih, atau seluruh kelas).
     */
    private function buildReportData(Classroom $classroom, ?int $studentId, DisciplineService $disciplineService, ?array $studentIdsFilter = null, bool $onlyBermasalah = false): array
    {
        $semester = Semester::active() ?? Semester::latest('id')->first();
        $academicYear = AcademicYear::find($classroom->academic_year_id) ?? AcademicYear::active() ?? AcademicYear::latest('id')->first();

        $studentsQuery = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
            ->where('is_active', true)
            ->orderBy('name');

        if ($studentId) {
            $studentsQuery->where('students.id', $studentId);
        } elseif (!empty($studentIdsFilter)) {
            $studentsQuery->whereIn('students.id', $studentIdsFilter);
        }

        $rawStudents = $studentsQuery->get();
        if ($studentId && $rawStudents->isEmpty()) {
            abort(403, 'Siswa tersebut tidak berada di kelas binaan Anda.');
        }

        $studentIds = $rawStudents->pluck('id');
        $disciplineMap = $disciplineService->summarize($studentIds, $semester);

        $attitudeRows = AttitudeAssessment::whereIn('student_id', $studentIds)
            ->where('classroom_id', $classroom->id)
            ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
            ->get();

        $attitudeByStudent = [];
        foreach ($attitudeRows as $att) {
            $attitudeByStudent[$att->student_id]['aspects'][$att->aspect][] = $att->score;
            $attitudeByStudent[$att->student_id]['all_scores'][] = $att->score;
            if (!empty($att->override_reason)) {
                $attitudeByStudent[$att->student_id]['override_reasons'][] = trim((string) $att->override_reason);
            }
        }

        $rows = [];
        foreach ($rawStudents as $s) {
            $d = $disciplineMap[$s->id] ?? [
                'points_left'         => 100,
                'total_deductions'    => 0,
                'deductions'          => ['mapel' => 0, 'alpha' => 0, 'late' => 0],
                'counts'              => ['violations' => 0, 'alpha' => 0, 'late_pagi' => 0, 'late_istirahat' => 0, 'late_total' => 0],
                'sp_level'            => null,
                'sp_label'            => null,
                'suggested_predicate' => 'Sangat Baik',
                'suggested_score'     => 4,
                'aspects'             => [],
                'reasons'             => [],
            ];

            $sAtt = $attitudeByStudent[$s->id] ?? [];
            $aspectPredicates = [];
            $finalScoresList = [];

            foreach (AttitudeAssessment::ASPECTS as $aspectKey => $aspectLabel) {
                $list = $sAtt['aspects'][$aspectKey] ?? [];
                $isManual = !empty($list);
                if ($isManual) {
                    $aspScore = (int) round(array_sum($list) / count($list));
                } else {
                    $aspScore = (int) ($d['aspects'][$aspectKey]['score'] ?? 4);
                }
                $finalScoresList[] = $aspScore;

                $pred = match ($aspScore) {
                    4 => 'Sangat Baik',
                    3 => 'Baik',
                    default => 'Cukup',
                };

                $aspectPredicates[$aspectKey] = [
                    'label'     => $aspectLabel,
                    'score'     => $isManual ? $aspScore : null,
                    'predicate' => $pred,
                    'is_manual' => $isManual,
                    'suggested' => $d['aspects'][$aspectKey]['suggested'] ?? 'Sangat Baik',
                ];
            }

            $minFinalScore = !empty($finalScoresList) ? min($finalScoresList) : 4;
            $finalPredicate = match ($minFinalScore) {
                4 => 'Sangat Baik',
                3 => 'Baik',
                default => 'Cukup',
            };

            $overrideReasonsList = array_values(array_unique($sAtt['override_reasons'] ?? []));
            $overrideReasonText = !empty($overrideReasonsList) ? implode('; ', $overrideReasonsList) : null;

            $rows[] = [
                'id'                  => $s->id,
                'nis'                 => $s->nis,
                'nisn'                => $s->nisn ?? '-',
                'name'                => $s->name,
                'gender'              => $s->gender,
                'final_predicate'     => $finalPredicate,
                'is_manual_predicate' => !empty($sAtt['all_scores'] ?? []),
                'suggested_predicate' => $d['suggested_predicate'],
                'override_reason'     => $overrideReasonText,
                'aspects'             => $aspectPredicates,
                'discipline'          => $d,
            ];
        }

        if ($onlyBermasalah) {
            $rows = array_values(array_filter(
                $rows,
                fn (array $row) => ((int) ($row['discipline']['total_deductions'] ?? 0) > 0)
                    || $row['final_predicate'] === 'Cukup'
            ));
        }

        return [
            'school'        => Setting::school(),
            'classroom'     => $classroom,
            'semester'      => $semester,
            'academic_year' => $academicYear,
            'students'      => $rows,
            'aspects_map'   => AttitudeAssessment::ASPECTS,
            'printed_at'    => now()->locale('id')->translatedFormat('j F Y'),
        ];
    }

    /**
     * Export / Cetak Resmi A4 Laporan Sikap & Disiplin (Format Raport A4 Kop Immanuel).
     */
    public function pdfSikap(Request $request, DisciplineService $disciplineService): Response
    {
        $classroom = $this->resolveAuthorizedClassroom($request);
        $studentId = $request->integer('student_id') ?: null;

        $rawIds = $request->input('student_ids');
        $studentIdsFilter = null;
        if (is_array($rawIds)) {
            $studentIdsFilter = array_values(array_filter(array_map('intval', $rawIds)));
        } elseif (is_string($rawIds) && trim($rawIds) !== '') {
            $studentIdsFilter = array_values(array_filter(array_map('intval', explode(',', $rawIds))));
        }

        if ($request->boolean('pelanggaran_only') && $studentId) {
            $violationData = $this->buildViolationReportData($classroom, $studentId, $disciplineService);

            AuditLog::record('print_student_violations', $classroom, null, [
                'classroom_id' => $classroom->id,
                'student_id'   => $studentId,
                'student_name' => $violationData['student']['name'] ?? null,
            ]);

            return response()->view('pdf.laporan-pelanggaran-siswa', $violationData);
        }

        $onlyBermasalah = $request->query('filter') === 'bermasalah';
        $data = $this->buildReportData($classroom, $studentId, $disciplineService, $studentIdsFilter, $onlyBermasalah);

        if ($request->boolean('print')) {
            AuditLog::record('print_attitude_report', $classroom, null, [
                'classroom_id'   => $classroom->id,
                'students_count' => count($data['students'] ?? []),
                'filter'         => $onlyBermasalah ? 'bermasalah' : 'all',
            ]);

            return response()->view('pdf.laporan-sikap', $data);
        }

        AuditLog::record('export_attitude_pdf', $classroom, null, [
            'classroom_id'   => $classroom->id,
            'students_count' => count($data['students'] ?? []),
            'filter'         => $onlyBermasalah ? 'bermasalah' : 'all',
        ]);

        $safeClass = preg_replace('/[^A-Za-z0-9_-]/', '-', $classroom->name);
        $filename = $onlyBermasalah
            ? "Laporan-Sikap-Bermasalah-Kelas-{$safeClass}.pdf"
            : "Laporan-Sikap-Kelas-{$safeClass}.pdf";

        if (class_exists(\Barryvdh\DomPDF\Facade\Pdf::class)) {
            $pdf = \Barryvdh\DomPDF\Facade\Pdf::loadView('pdf.laporan-sikap', $data)->setPaper('a4', 'portrait');
            return $pdf->download($filename);
        }

        $pdfBinary = $this->renderNativePdf($data);

        return new Response($pdfBinary, 200, [
            'Content-Type'        => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Content-Length'      => strlen($pdfBinary),
        ]);
    }

    /**
     * Susun data khusus laporan pengurangan poin kedisiplinan aktif per siswa (tanpa identitas pelapor & nama mapel).
     * Menggunakan DisciplineService sebagai satu sumber kebenaran (pelanggaran + alpa + keterlambatan).
     */
    private function buildViolationReportData(Classroom $classroom, int $studentId, DisciplineService $disciplineService): array
    {
        $student = $classroom->students()
            ->wherePivot('academic_year_id', $classroom->academic_year_id)
            ->wherePivot('status', 'aktif')
            ->where('students.is_active', true)
            ->where('students.id', $studentId)
            ->firstOrFail();
        $classroom->loadMissing(['homeroomTeacher:id,name', 'academicYear:id,name']);

        $semester = Semester::with('academicYear')->where('is_active', true)->first()
            ?? Semester::with('academicYear')->latest('id')->first();

        $summary = $disciplineService->summarizeStudent($student->id, $semester);

        $categoryMap = [
            'ringan' => 'Ringan',
            'sedang' => 'Sedang',
            'berat'  => 'Berat',
        ];

        $violations = [];
        foreach (($summary['reasons'] ?? []) as $r) {
            $catKey = strtolower((string) ($r['category'] ?? 'ringan'));
            $source = (string) ($r['source'] ?? 'mapel');

            $violations[] = [
                'date_formatted' => $r['date_formatted'] ?? '-',
                'type'           => $r['label'] ?? 'Catatan Kedisiplinan',
                'source'         => $source,
                'aspect_label'   => $r['aspect_label'] ?? 'Kedisiplinan',
                'category_label' => $source === 'alpha'
                    ? 'Absensi (Alpa)'
                    : ($source === 'piket' ? 'Keterlambatan' : ($categoryMap[$catKey] ?? ucfirst($catKey))),
                'validity_label' => $r['validity_label'] ?? 'Berlaku 1 Semester',
                'description'    => $r['notes'] ?? null,
                'points'         => (int) ($r['points'] ?? 0),
            ];
        }

        $school = Setting::school();

        return [
            'schoolName'    => $school['name'],
            'academicYear'  => $semester?->academicYear?->name ?? $classroom->academicYear?->name ?? '-',
            'semester'      => $semester?->name ?? '-',
            'generatedAt'   => now()->locale('id')->translatedFormat('d F Y'),
            'waliKelasName' => $classroom->homeroomTeacher?->name ?? '-',
            'student'       => [
                'id'               => $student->id,
                'name'             => $student->name,
                'nis'              => $student->nis ?? '-',
                'classroom'        => $classroom->name,
                'initial_points'   => DisciplineService::BASE_POINTS,
                'total_deduction'  => (int) ($summary['total_deductions'] ?? 0),
                'remaining_points' => (int) ($summary['points_left'] ?? DisciplineService::BASE_POINTS),
                'sp_label'         => $summary['sp_label'] ?? 'Bebas SP (Tertib)',
                'deductions'       => $summary['deductions'] ?? ['mapel' => 0, 'alpha' => 0, 'late' => 0],
            ],
            'violations'    => $violations,
        ];
    }

    /**
     * Export Excel/CSV Rekap Penilaian Sikap & Saldo 100 Poin Kelas.
     */
    public function excelSikap(Request $request, DisciplineService $disciplineService): StreamedResponse
    {
        $classroom = $this->resolveAuthorizedClassroom($request);
        $data = $this->buildReportData($classroom, null, $disciplineService);
        $safeClass = preg_replace('/[^A-Za-z0-9_-]/', '-', $classroom->name);
        $filename = "Rekap-Sikap-Kelas-{$safeClass}.csv";

        AuditLog::record('export_attitude_excel', $classroom, null, [
            'classroom_id'   => $classroom->id,
            'students_count' => count($data['students'] ?? []),
        ]);

        $csvSafe = static function (mixed $val): string {
            $str = (string) $val;
            if ($str !== '' && in_array($str[0], ['=', '+', '-', '@', "\t", "\r"], true)) {
                return "'" . $str;
            }
            return $str;
        };

        return response()->streamDownload(function () use ($data, $csvSafe) {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM for Microsoft Excel compatibility
            fwrite($out, "\xEF\xBB\xBF");

            fputcsv($out, [
                'No',
                'NIS',
                'NISN',
                'Nama Siswa',
                'L/P',
                'Kelas',
                'Sisa Poin (dari 100)',
                'Potongan Mapel',
                'Potongan Alpa',
                'Potongan Terlambat',
                'Status SP',
                ...array_values(AttitudeAssessment::ASPECTS),
                'Saran Sistem',
                'Predikat Final',
            ]);

            foreach ($data['students'] as $idx => $st) {
                $d = $st['discipline'];
                $aspectCols = [];
                foreach (array_keys(AttitudeAssessment::ASPECTS) as $aspectKey) {
                    $aspectCols[] = $st['aspects'][$aspectKey]['predicate'] ?? '-';
                }

                fputcsv($out, [
                    $idx + 1,
                    $csvSafe($st['nis']),
                    $csvSafe($st['nisn']),
                    $csvSafe($st['name']),
                    $csvSafe($st['gender']),
                    $csvSafe($data['classroom']->name),
                    $d['points_left'],
                    $d['deductions']['mapel'],
                    $d['deductions']['alpha'],
                    $d['deductions']['late'],
                    $csvSafe($d['sp_label'] ?? 'Aman'),
                    ...$aspectCols,
                    $csvSafe($st['suggested_predicate']),
                    $csvSafe($st['final_predicate']),
                ]);
            }

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Cetak Resmi A4 Surat Peringatan (SP I, II, III) & Pemanggilan Orang Tua per siswa (tanpa identitas pelapor & mapel).
     */
    public function pdfSuratPeringatan(Request $request, DisciplineService $disciplineService): Response
    {
        $classroom = $this->resolveAuthorizedClassroom($request);
        $studentId = $request->integer('student_id');
        if ($studentId <= 0) {
            abort(404, 'Siswa harus dipilih.');
        }

        $letterType = $request->query('letter_type') === 'panggilan' ? 'panggilan' : 'sp';
        $spData = $this->buildSpReportData($classroom, $studentId, $request, $disciplineService);
        $spData['letter']['letter_type'] = $letterType;

        AuditLog::record('print_warning_letter', $classroom, null, [
            'classroom_id' => $classroom->id,
            'student_id'   => $studentId,
            'student_name' => $spData['student']['name'] ?? null,
            'letter_type'  => $letterType,
            'sp_level'     => $spData['letter']['sp_level'] ?? null,
            'nomor_surat'  => $spData['letter']['nomor_surat'] ?? null,
            'call_date'    => $spData['letter']['call_date_formatted'] ?? null,
        ]);

        if ($letterType === 'panggilan') {
            return response()->view('pdf.surat-pemanggilan-ortu', $spData);
        }

        $docxBinary = WarningLetterDocx::generate($spData);
        $safeStudent = preg_replace('/[^A-Za-z0-9\-]+/', '_', (string) ($spData['student']['name'] ?? 'Siswa'));
        $spRoman = $spData['letter']['sp_roman'] ?? 'I';
        $filename = "Surat_Peringatan_{$spRoman}_{$safeStudent}.docx";

        return response($docxBinary, 200, [
            'Content-Type'        => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'Content-Disposition' => 'attachment; filename="' . $filename . '"',
            'Cache-Control'       => 'no-store, no-cache, must-revalidate',
        ]);
    }

    /**
     * Susun data resmi Surat Peringatan & Pemanggilan Orang Tua tanpa menyertakan identitas pelapor maupun nama mapel.
     */
    private function buildSpReportData(Classroom $classroom, int $studentId, Request $request, DisciplineService $disciplineService): array
    {
        $student = $classroom->students()
            ->wherePivot('academic_year_id', $classroom->academic_year_id)
            ->wherePivot('status', 'aktif')
            ->where('students.is_active', true)
            ->where('students.id', $studentId)
            ->firstOrFail();
        $classroom->loadMissing(['homeroomTeacher:id,name,nip', 'academicYear:id,name']);

        $semester = Semester::with('academicYear')->where('is_active', true)->first()
            ?? Semester::with('academicYear')->latest('id')->first();

        $summary = $disciplineService->summarizeStudent($student->id, $semester);
        $thresholds = DisciplineService::getSettings()['sp_thresholds'];
        $sp1Max = (int) ($thresholds[0] ?? 70);
        $sp2Max = (int) ($thresholds[1] ?? 59);
        $sp3Max = (int) ($thresholds[2] ?? 39);

        $requestedSpLevel = $request->integer('sp_level');
        $spLevel = in_array($requestedSpLevel, [1, 2, 3], true)
            ? $requestedSpLevel
            : (int) ($summary['sp_level'] ?? 1);
        if (!in_array($spLevel, [1, 2, 3], true)) {
            $spLevel = 1;
        }

        $romanMap = [1 => 'I', 2 => 'II', 3 => 'III'];
        $spRoman = $romanMap[$spLevel];
        $spTitle = "Surat Peringatan {$spRoman} (SP {$spRoman})";
        $criteriaText = match ($spLevel) {
            1 => "Skor Aspek Kategori " . ($sp2Max + 1) . " - {$sp1Max} Poin",
            2 => "Skor Aspek Kategori " . ($sp3Max + 1) . " - {$sp2Max} Poin",
            default => "Skor Aspek Kategori <= {$sp3Max} Poin",
        };

        $rawClassName = strtoupper(trim((string) $classroom->name));
        if (preg_match('/\b(XII|XI|X)\b/', $rawClassName, $m) || preg_match('/^(XII|XI|X)/', $rawClassName, $m)) {
            $gradeRoman = $m[1];
        } elseif (str_starts_with($rawClassName, '12')) {
            $gradeRoman = 'XII';
        } elseif (str_starts_with($rawClassName, '11')) {
            $gradeRoman = 'XI';
        } elseif (str_starts_with($rawClassName, '10')) {
            $gradeRoman = 'X';
        } else {
            $gradeRoman = 'XI';
        }

        $nomorSurat = trim((string) $request->query('nomor_surat', ''));
        $letterType = $request->query('letter_type') === 'panggilan' ? 'panggilan' : 'sp';
        if ($nomorSurat === '') {
            $nomorSurat = $letterType === 'panggilan'
                ? sprintf('.../O/SMA-K-IM/%s/%s', $gradeRoman, now()->format('Y'))
                : sprintf('.../SP/SMA-K-IM/%s/%s', $gradeRoman, now()->format('Y'));
        }

        $aspectsList = array_values(array_unique(array_filter(array_map(
            fn ($r) => $r['aspect_label'] ?? null,
            $summary['reasons'] ?? []
        ))));
        $aspectsText = !empty($aspectsList)
            ? implode(', ', array_map(fn ($a) => 'Aspek ' . $a, $aspectsList))
            : 'Tata Tertib Sekolah';

        $reasonFragments = array_map(function ($r) {
            $label = $r['label'] ?? 'Pelanggaran tata tertib';
            $date = $r['date_formatted'] ?? '-';
            return "{$label} pada tanggal {$date}";
        }, $summary['reasons'] ?? []);
        $reasonsText = !empty($reasonFragments)
            ? implode('; ', $reasonFragments)
            : 'pelanggaran tata tertib sekolah';

        $hasYearViolation = collect($summary['reasons'] ?? [])->contains(
            fn ($r) => ($r['validity_period'] ?? 'semester') === '1_tahun' || (int) ($r['points'] ?? 0) >= 30
        );
        $validityDurationText = $hasYearViolation ? '1 (satu) tahun' : '1 (satu) semester';
        $prevRoman = $spLevel === 3 ? 'II' : 'I';
        $includePrevSp = $request->boolean('include_prev_sp', false);
        $customNarrative = trim((string) $request->query('custom_narrative', ''));
        $teacherToMeet = trim((string) $request->query('teacher_to_meet', ''))
            ?: ($classroom->homeroomTeacher?->name ?? 'Wali Kelas');

        $rawCallDate = trim((string) $request->query('call_date', ''));
        try {
            $callDate = $rawCallDate !== ''
                ? \Carbon\Carbon::parse($rawCallDate)
                : now()->addWeekday();
        } catch (\Throwable) {
            $callDate = now()->addWeekday();
        }
        $callDateFormatted = $callDate->copy()->locale('id')->translatedFormat('l, d F Y');

        $callTime = trim((string) $request->query('call_time', '')) ?: '08.00 WIB - Selesai';
        $callPlace = trim((string) $request->query('call_place', '')) ?: 'Ruang Bimbingan Konseling (BK) / Wali Kelas';
        $callAgenda = trim((string) $request->query('call_agenda', ''))
            ?: "Pemanggilan Orang Tua/Wali dan Penyerahan {$spTitle}";
        $wakaName = trim((string) $request->query('waka_name', '')) ?: '__________________________';

        $aspects = $summary['aspects'] ?? [];
        $triggeredAspects = array_values(array_filter($aspects, fn ($asp) => ($asp['sp_level'] ?? null) !== null));
        if (empty($triggeredAspects)) {
            $triggeredAspects = array_values(array_filter($aspects, fn ($asp) => (int) ($asp['deductions'] ?? 0) > 0));
        }

        $reasons = [];
        foreach (($summary['reasons'] ?? []) as $r) {
            $reasons[] = [
                'date_formatted' => $r['date_formatted'] ?? '-',
                'aspect_label'   => $r['aspect_label'] ?? 'Kedisiplinan',
                'label'          => $r['label'] ?? 'Catatan Kedisiplinan',
                'notes'          => $r['notes'] ?? null,
                'validity_label' => $r['validity_label'] ?? 'Berlaku 1 Semester',
                'points'         => (int) ($r['points'] ?? 0),
            ];
        }

        return [
            'school'        => Setting::school(),
            'academicYear'  => $semester?->academicYear?->name ?? $classroom->academicYear?->name ?? '-',
            'semester'      => $semester?->name ?? '-',
            'generatedAt'   => now()->locale('id')->translatedFormat('d F Y'),
            'waliKelasName' => $classroom->homeroomTeacher?->name ?? '-',
            'waliKelasNip'  => $classroom->homeroomTeacher?->nip ?? '-',
            'student'       => [
                'id'               => $student->id,
                'name'             => $student->name,
                'nis'              => $student->nis ?? '-',
                'nisn'             => $student->nisn ?? '-',
                'classroom'        => $classroom->name,
                'points_left'      => (int) ($summary['points_left'] ?? DisciplineService::BASE_POINTS),
                'total_deductions' => (int) ($summary['total_deductions'] ?? 0),
            ],
            'letter'        => [
                'letter_type'            => $letterType,
                'sp_level'               => $spLevel,
                'sp_roman'               => $spRoman,
                'prev_roman'             => $prevRoman,
                'include_prev_sp'        => $includePrevSp,
                'sp_title'               => $spTitle,
                'criteria_text'          => $criteriaText,
                'nomor_surat'            => $nomorSurat,
                'aspects_text'           => $aspectsText,
                'reasons_text'           => $reasonsText,
                'validity_duration_text' => $validityDurationText,
                'custom_narrative'       => $customNarrative,
                'teacher_to_meet'        => $teacherToMeet,
                'call_date_formatted'    => $callDateFormatted,
                'call_time'              => $callTime,
                'call_place'             => $callPlace,
                'call_agenda'            => $callAgenda,
                'waka_name'              => $wakaName,
            ],
            'aspects'          => $aspects,
            'triggeredAspects' => $triggeredAspects,
            'reasons'          => $reasons,
        ];
    }

    /**
     * Generator dokumen PDF 1.4 A4 standar dengan Kop Resmi SMA Kristen Immanuel (satu halaman per siswa).
     */
    private function renderNativePdf(array $data): string
    {
        $students = !empty($data['students']) ? $data['students'] : [[
            'nis'                 => '-',
            'nisn'                => '-',
            'name'                => 'Belum Ada Siswa',
            'gender'              => '-',
            'final_predicate'     => '-',
            'suggested_predicate' => '-',
            'override_reason'     => null,
            'aspects'             => [],
            'discipline'          => [
                'points_left'      => 100,
                'total_deductions' => 0,
                'deductions'       => ['mapel' => 0, 'alpha' => 0, 'late' => 0],
                'sp_label'         => null,
                'reasons'          => [],
            ],
        ]];

        $logoPath = public_path('images/kop-immanuel.jpg');
        $hasLogo = is_file($logoPath);
        $logoBytes = $hasLogo ? file_get_contents($logoPath) : '';

        $pageContents = [];
        foreach ($students as $st) {
            $cmds = [];
            $drawText = function (float $x, float $y, string $font, float $size, string $text, string $rgb = '0 0 0') use (&$cmds): void {
                $cmds[] = "BT {$rgb} rg /{$font} {$size} Tf 1 0 0 1 {$x} {$y} Tm (" . $this->escapePdfText($text) . ") Tj ET";
            };
            $drawCenteredText = function (float $centerX, float $y, string $font, float $size, string $text, string $rgb = '0 0 0') use (&$cmds): void {
                $isBold = $font === 'F2';
                $units = 0.0;
                $len = strlen($text);
                for ($i = 0; $i < $len; $i++) {
                    $ch = $text[$i];
                    if ($ch === ' ') {
                        $units += 0.26;
                    } elseif ($ch === 'I' || $ch === 'i' || $ch === 'l' || $ch === '!' || $ch === '|' || $ch === '.' || $ch === ',') {
                        $units += $isBold ? 0.34 : 0.28;
                    } elseif ($ch === 'M' || $ch === 'W' || $ch === 'm' || $ch === 'w') {
                        $units += $isBold ? 0.88 : 0.78;
                    } elseif ($ch >= 'A' && $ch <= 'Z') {
                        $units += $isBold ? 0.72 : 0.66;
                    } else {
                        $units += $isBold ? 0.52 : 0.46;
                    }
                }
                $approxWidth = $units * $size;
                $x = max(45, $centerX - ($approxWidth / 2));
                $cmds[] = "BT {$rgb} rg /{$font} {$size} Tf 1 0 0 1 {$x} {$y} Tm (" . $this->escapePdfText($text) . ") Tj ET";
            };
            $drawLine = function (float $x1, float $y1, float $x2, float $y2, float $width = 0.6, string $rgb = '0 0 0') use (&$cmds): void {
                $cmds[] = "{$rgb} RG {$width} w {$x1} {$y1} m {$x2} {$y2} l S 0 0 0 RG";
            };

            // Kop Sekolah Resmi sesuai KOP ONLY.docx (Logo di kiri, 6 baris rata tengah, garis ganda hitam)
            if ($hasLogo && $logoBytes !== '') {
                $cmds[] = 'q 56 0 0 63.6 45 738 cm /Im1 Do Q';
                $kopCenterX = 328;
            } else {
                $kopCenterX = 297.5;
            }
            $drawCenteredText($kopCenterX, 799, 'F2', 10, 'YAYASAN GEREJA PROTESTAN KAMPUNG BALI - PONTIANAK');
            $drawCenteredText($kopCenterX, 780, 'F2', 18, 'SMA KRISTEN IMMANUEL');
            $drawCenteredText($kopCenterX, 766, 'F2', 10, '"AKREDITASI A"');
            $drawCenteredText($kopCenterX, 754, 'F2', 9.5, 'Jalan Letjen Sutoyo Tel (0561) 732594 Fax: (0561) 737045');
            $drawCenteredText($kopCenterX, 742, 'F2', 9.5, 'Email: sma@ski.sch.id, website: ski.sch.id');
            $drawCenteredText($kopCenterX, 730, 'F2', 10, 'PONTIANAK');
            $drawLine(45, 720, 550, 720, 2.0);
            $drawLine(45, 716.5, 550, 716.5, 0.7);

            // Judul Laporan Rata Tengah
            $drawCenteredText(297.5, 696, 'F2', 12.5, 'LAPORAN PENILAIAN SIKAP & KEDISIPLINAN SISWA');
            $drawCenteredText(297.5, 681, 'F1', 10, 'Kelas ' . ($data['classroom']->name ?? '-') . '  |  Tahun Ajaran ' . (($data['academic_year']?->name ?? '-') . '  |  Semester ' . ($data['semester']?->name ?? '-')), '0.25 0.28 0.34');

            // Identitas & Ringkasan Poin
            $d = $st['discipline'];
            $spText = $d['sp_label'] ?? 'Aman / Tanpa SP';
            $drawText(45, 654, 'F2', 10.5, 'Nama Siswa');
            $drawText(128, 654, 'F1', 10.5, ': ' . $st['name']);
            $drawText(330, 654, 'F2', 10.5, 'Kelas');
            $drawText(405, 654, 'F1', 10.5, ': ' . ($data['classroom']->name ?? '-'));

            $drawText(45, 636, 'F2', 10.5, 'NIS / NISN');
            $drawText(128, 636, 'F1', 10.5, ': ' . $st['nis'] . ' / ' . ($st['nisn'] ?? '-'));
            $drawText(330, 636, 'F2', 10.5, 'Poin Sikap');
            $drawText(405, 636, 'F2', 10.5, ': ' . $d['points_left'] . ' / 100 Poin (' . $spText . ')');

            $drawText(45, 618, 'F2', 10.5, 'Potongan Poin');
            $drawText(128, 618, 'F1', 10, ': Mapel -' . $d['deductions']['mapel'] . ' | Alpa -' . $d['deductions']['alpha'] . ' | Terlambat -' . $d['deductions']['late']);

            // Tabel 7 Aspek Sikap
            $aspectCount = count($st['aspects'] ?: []);
            $drawText(45, 588, 'F2', 11, 'A. CAPAIAN ' . ($aspectCount ?: 7) . ' ASPEK SIKAP & KARAKTER');
            $drawLine(45, 580, 550, 580, 0.9);
            $drawText(50, 565, 'F2', 10, 'No');
            $drawText(82, 565, 'F2', 10, 'Aspek Penilaian Sikap');
            $drawText(380, 565, 'F2', 10, 'Predikat Final');
            $drawLine(45, 557, 550, 557, 0.9);

            $y = 539;
            $no = 1;
            foreach ($st['aspects'] as $asp) {
                $drawText(50, $y, 'F1', 10, (string) $no++);
                $drawText(82, $y, 'F1', 10, $asp['label']);
                $drawText(380, $y, 'F2', 10, $asp['predicate']);
                $drawLine(45, $y - 7, 550, $y - 7, 0.35);
                $y -= 22;
            }

            // Rincian Catatan Kedisiplinan (menggunakan Aspek / Kategori agar nama mapel tidak bocor)
            $y -= 18;
            $drawText(45, $y, 'F2', 11, 'B. RINCIAN HISTORIS PELANGGARAN / ALPA / KETERLAMBATAN');
            $y -= 9;
            $drawLine(45, $y, 550, $y, 0.9);
            $y -= 17;

            $reasons = array_slice($d['reasons'] ?? [], 0, 8);
            if (empty($reasons)) {
                $emptyMsg = ((int) ($d['points_left'] ?? 100) === 100 && !empty($st['override_reason']))
                    ? 'Belum terdapat catatan pelanggaran formal pada sistem, namun terdapat penyesuaian evaluasi sikap oleh Wali Kelas.'
                    : 'Siswa mempertahankan 100 poin penuh tanpa catatan pelanggaran, alpa, maupun keterlambatan.';
                $drawText(50, $y, 'F1', 9.5, $emptyMsg);
                $drawLine(45, $y - 8, 550, $y - 8, 0.35);
                $y -= 22;
            } else {
                $drawText(50, $y, 'F2', 9.5, 'Tanggal');
                $drawText(132, $y, 'F2', 9.5, 'Aspek / Kategori');
                $drawText(235, $y, 'F2', 9.5, 'Keterangan / Jenis Catatan');
                $drawText(505, $y, 'F2', 9.5, 'Poin');
                $drawLine(45, $y - 7, 550, $y - 7, 0.7);
                $y -= 20;

                foreach ($reasons as $r) {
                    if ($y < 190) {
                        break;
                    }
                    $labelText = mb_substr((string) ($r['label'] ?? '-'), 0, 44);
                    $drawText(50, $y, 'F1', 9.5, (string) ($r['date_formatted'] ?? '-'));
                    $drawText(132, $y, 'F1', 9.5, mb_substr((string) ($r['aspect_label'] ?? 'Kedisiplinan'), 0, 17));
                    $drawText(235, $y, 'F1', 9.5, $labelText);
                    $drawText(505, $y, 'F2', 9.5, '-' . ($r['points'] ?? 0));
                    $drawLine(45, $y - 6, 550, $y - 6, 0.3);
                    $y -= 19;
                }
            }

            if (!empty($st['override_reason'])) {
                $y -= 14;
                $drawText(45, $y, 'F2', 11, 'C. CATATAN KHUSUS WALI KELAS');
                $y -= 9;
                $drawLine(45, $y, 550, $y, 0.9);
                $y -= 17;

                $noteText = (string) $st['override_reason'];
                $wrappedLines = explode("\n", wordwrap($noteText, 92, "\n", true));
                foreach ($wrappedLines as $lineIdx => $lineStr) {
                    if ($y < 180) {
                        break;
                    }
                    $drawText(50, $y, 'F1', 9.5, $lineStr);
                    $y -= ($lineIdx < count($wrappedLines) - 1) ? 14 : 0;
                }
                $drawLine(45, $y - 8, 550, $y - 8, 0.35);
                $y -= 20;
            }

            // Kolom Tanda Tangan 3 Pihak
            $sigY = min($y - 44, 175);
            $sigY = max($sigY, 140);
            $drawText(395, $sigY + 38, 'F1', 10, 'Pontianak, ' . ($data['printed_at'] ?? date('d M Y')));

            $drawText(48, $sigY, 'F2', 10, 'Wali Kelas ' . ($data['classroom']->name ?? '-'));
            $drawText(224, $sigY, 'F2', 10, 'Orang Tua / Wali Siswa');
            $drawText(395, $sigY + 16, 'F1', 10, 'Mengetahui,');
            $drawText(395, $sigY, 'F2', 10, 'Kepala Sekolah');

            $nameY = $sigY - 82;
            $drawText(48, $nameY, 'F2', 10, $data['classroom']->homeroomTeacher?->name ?? '( ..................................... )');
            $drawText(224, $nameY, 'F1', 10, '( ..................................... )');
            $drawText(395, $nameY, 'F2', 10, 'Siaw Leng., S.T., M.Si.');

            $pageContents[] = implode("\n", $cmds);
        }

        // Bangun struktur objek PDF 1.4
        $objects = [];
        $objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
        $objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>";
        $objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold >>";
        $objects[5] = "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic >>";

        $xObjectRef = '';
        $nextId = 6;
        if ($hasLogo && $logoBytes !== '') {
            $imgObjId = $nextId++;
            $imgLen = strlen($logoBytes);
            $objects[$imgObjId] = "<< /Type /XObject /Subtype /Image /Width 229 /Height 260 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length {$imgLen} >>\nstream\n{$logoBytes}\nendstream";
            $xObjectRef = " /XObject << /Im1 {$imgObjId} 0 R >>";
        }

        $kids = [];
        foreach ($pageContents as $stream) {
            $pageObjId = $nextId++;
            $contentObjId = $nextId++;
            $kids[] = "{$pageObjId} 0 R";

            $objects[$pageObjId] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >>{$xObjectRef} >> /Contents {$contentObjId} 0 R >>";
            $len = strlen($stream);
            $objects[$contentObjId] = "<< /Length {$len} >>\nstream\n{$stream}\nendstream";
        }

        $kidsStr = implode(' ', $kids);
        $pageCount = count($kids);
        $objects[2] = "<< /Type /Pages /Kids [ {$kidsStr} ] /Count {$pageCount} >>";
        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [0 => 0];
        foreach ($objects as $id => $body) {
            $offsets[$id] = strlen($pdf);
            $pdf .= "{$id} 0 obj\n{$body}\nendobj\n";
        }

        $xrefOffset = strlen($pdf);
        $totalObjs = count($objects) + 1;
        $pdf .= "xref\n0 {$totalObjs}\n";
        $pdf .= "0000000000 65535 f \n";
        for ($i = 1; $i < $totalObjs; $i++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$i]);
        }

        $pdf .= "trailer\n<< /Size {$totalObjs} /Root 1 0 R >>\nstartxref\n{$xrefOffset}\n%%EOF";

        return $pdf;
    }

    /**
     * Cetak Resmi A4 Rapor Nilai Akademik per siswa atau seluruh kelas (Format Kop Immanuel).
     */
    public function pdfRaporNilai(Request $request): Response
    {
        $classroom = $this->resolveAuthorizedClassroom($request);
        $studentId = $request->integer('student_id') ?: null;

        $semester = Semester::active() ?? Semester::latest('id')->first();
        $academicYear = AcademicYear::find($classroom->academic_year_id) ?? AcademicYear::active() ?? AcademicYear::latest('id')->first();

        $studentsQuery = Student::whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroom->id)->where('classroom_students.status', 'aktif'))
            ->where('is_active', true)
            ->orderBy('name');

        if ($studentId) {
            $studentsQuery->where('students.id', $studentId);
        }

        $rawStudents = $studentsQuery->get();
        if ($studentId && $rawStudents->isEmpty()) {
            abort(403, 'Siswa tersebut tidak berada di kelas binaan Anda.');
        }

        $studentIds = $rawStudents->pluck('id');
        $gradeRows = Grade::whereIn('student_id', $studentIds)
            ->where('classroom_id', $classroom->id)
            ->when($semester, fn ($q) => $q->where('semester_id', $semester->id))
            ->with('subject:id,name,code,kkm')
            ->get()
            ->groupBy('student_id');

        $weights = GradingService::weightsForSemester($semester?->id);
        $rows = [];

        foreach ($rawStudents as $s) {
            $sGrades = $gradeRows->get($s->id, collect());
            $subjects = $sGrades->groupBy('subject_id')->map(function ($items) use ($classroom, $semester, $weights) {
                $subj = $items->first()->subject;
                $avg = GradingService::computeWeightedAverage($items, $semester?->id, $weights) ?? 0.0;
                $kkm = $subj
                    ? GradingService::effectiveKkm($subj, $classroom->class_level_id, $classroom->academic_year_id, (float) $subj->kkm)
                    : 75.0;

                $predicate = $avg >= 90 ? 'A (Sangat Baik)' : ($avg >= 80 ? 'B (Baik)' : ($avg >= $kkm ? 'C (Cukup)' : 'D (Perlu Bimbingan)'));

                return [
                    'subject_name' => $subj?->name ?? 'Mata Pelajaran',
                    'subject_code' => $subj?->code ?? '-',
                    'kkm'          => $kkm,
                    'average'      => $avg,
                    'predicate'    => $predicate,
                    'is_tuntas'    => $avg >= $kkm,
                ];
            })->sortBy('subject_name')->values()->all();

            $overallAvg = count($subjects) > 0
                ? round(collect($subjects)->avg('average'), 1)
                : null;

            $rows[] = [
                'id'           => $s->id,
                'nis'          => $s->nis ?? '-',
                'nisn'         => $s->nisn ?? '-',
                'name'         => $s->name,
                'subjects'     => $subjects,
                'overall_avg'  => $overallAvg,
                'tuntas_count' => collect($subjects)->where('is_tuntas', true)->count(),
            ];
        }

        AuditLog::record('print_academic_report', $classroom, null, [
            'classroom_id'   => $classroom->id,
            'student_id'     => $studentId,
            'students_count' => count($rows),
        ]);

        return response()->view('pdf.rapor-nilai', [
            'school'        => Setting::school(),
            'classroom'     => $classroom,
            'semester'      => $semester,
            'academic_year' => $academicYear,
            'students'      => $rows,
            'printed_at'    => now()->locale('id')->translatedFormat('j F Y'),
        ]);
    }

    private function escapePdfText(string $text): string
    {
        $clean = preg_replace('/[^\x20-\x7E]/', '', $text) ?? '';
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $clean);
    }
}

