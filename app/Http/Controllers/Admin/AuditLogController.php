<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Student;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AuditLogController extends Controller
{
    private const ENTITY_LABELS = [
        'Classroom'          => 'Kelas',
        'Student'            => 'Siswa',
        'User'               => 'Pengguna',
        'Violation'          => 'Pelanggaran',
        'ViolationType'      => 'Jenis Pelanggaran',
        'Attendance'         => 'Kehadiran',
        'StudentLateness'    => 'Keterlambatan',
        'AttitudeAssessment' => 'Penilaian Sikap',
        'Grade'              => 'Nilai',
        'Enrollment'         => 'Anggota Kelas',
        'Subject'            => 'Mata Pelajaran',
        'TeacherSubject'     => 'Penugasan Guru Mapel',
        'AcademicYear'       => 'Tahun Ajaran',
        'Semester'           => 'Semester',
        'Setting'            => 'Pengaturan',
        'Role'               => 'Peran',
        'Achievement'        => 'Prestasi',
    ];

    private const FIELD_LABELS = [
        'classroom_id'     => 'Kelas',
        'classroom_name'   => 'Nama Kelas',
        'student_id'       => 'Siswa',
        'student_ids'      => 'Daftar Siswa',
        'student_name'     => 'Nama Siswa',
        'student_names'    => 'Daftar Siswa',
        'student_count'    => 'Jumlah Siswa',
        'students_count'   => 'Jumlah Siswa',
        'subject_id'       => 'Mata Pelajaran',
        'subject_name'     => 'Mata Pelajaran',
        'user_id'          => 'Pengguna',
        'teacher_id'       => 'Guru',
        'name'             => 'Nama',
        'nis'              => 'NIS',
        'email'            => 'Email',
        'role'             => 'Peran Utama',
        'roles'            => 'Daftar Peran',
        'is_active'        => 'Status Aktif',
        'is_grades_locked' => 'Kunci Nilai Rapor',
        'violation_type'   => 'Jenis Pelanggaran',
        'violation_type_id'=> 'Jenis Pelanggaran',
        'category'         => 'Kategori',
        'aspect'           => 'Aspek Sikap',
        'deduction'        => 'Potongan Poin',
        'score'            => 'Skor / Poin',
        'date'             => 'Tanggal',
        'description'      => 'Kronologi / Keterangan',
        'notes'            => 'Catatan',
        'status'           => 'Status',
        'type'             => 'Jenis',
        'late_minutes'     => 'Durasi Terlambat (menit)',
        'arrival_time'     => 'Jam Kedatangan',
        'letter_type'      => 'Jenis Surat',
        'sp_level'         => 'Tingkat SP',
        'nomor_surat'      => 'Nomor Surat',
        'call_date'        => 'Tanggal Pertemuan',
        'filter'           => 'Filter Cetak',
        'override_reason'  => 'Alasan Penyesuaian',
        'count'            => 'Jumlah Data',
    ];
    /**
     * Action labels map for friendly UI rendering.
     */
    private const ACTION_LABELS = [
        // Guru Mapel
        'save_assessment_scores'         => 'Simpan Nilai Asesmen',
        'delete_assessment'              => 'Hapus Nilai Asesmen',
        'import_csv'                     => 'Impor Nilai Siswa (CSV)',
        'save_attitude_scores'           => 'Penilaian Sikap Mapel',
        'delete_attitude_scores'         => 'Hapus Nilai Sikap Mapel',
        'record_student_violation'       => 'Catat Pelanggaran Siswa',
        'update_student_violation'       => 'Ubah Catatan Pelanggaran Siswa',
        'delete_student_violation'       => 'Hapus Catatan Pelanggaran Siswa',
        'record_student_achievement'     => 'Catat Prestasi Siswa',
        'update_student_achievement'     => 'Ubah Data Prestasi Siswa',
        'delete_student_achievement'     => 'Hapus Data Prestasi Siswa',

        // Sekretaris & Piket (Absensi & Keterlambatan)
        'record_classroom_attendance'    => 'Catat Absensi Kelas (Sekretaris)',
        'update_classroom_attendance'    => 'Koreksi Absensi Kelas (Sekretaris)',
        'piket_update_attendance'        => 'Koreksi Absensi (Guru Piket)',
        'piket_delete_attendance'        => 'Batalkan Absensi (Guru Piket)',
        'record_student_lateness'        => 'Catat Keterlambatan Siswa (Guru Piket)',
        'update_student_lateness'        => 'Ubah Keterlambatan Siswa (Guru Piket)',
        'delete_student_lateness'        => 'Hapus Keterlambatan Siswa (Guru Piket)',

        // Wali Kelas & Cetak/Export
        'wali_kelas_update_attendance'   => 'Koreksi Kehadiran Siswa (Wali Kelas)',
        'lock_final_grades'              => 'Kunci Nilai Rapor',
        'unlock_final_grades'            => 'Buka Kunci Nilai Rapor',
        'bulk_homeroom_attitude'         => 'Penyesuaian Sikap Manual (Wali Kelas)',
        'reset_homeroom_attitude_auto'   => 'Reset Sikap ke Otomatis (Wali Kelas)',
        'print_warning_letter'           => 'Cetak Surat Peringatan (SP)',
        'print_attitude_report'          => 'Cetak Laporan Sikap',
        'export_attitude_pdf'            => 'Export PDF Laporan Sikap',
        'export_attitude_excel'          => 'Export Excel Rekap Sikap (CSV)',
        'print_student_violations'       => 'Cetak Rincian Pelanggaran Siswa',
        'print_academic_report'          => 'Cetak Rapor Nilai Akademik',

        // Administrator - Pengguna & Guru
        'create_user'                    => 'Tambah Pengguna Baru',
        'update_user_roles'              => 'Ubah Role Pengguna',
        'reset_user_password'            => 'Reset Password Pengguna',
        'toggle_user_active'             => 'Ubah Status Akun Pengguna',
        'delete_user'                    => 'Hapus Akun Pengguna',
        'assign_teacher_subject'         => 'Penugasan Guru Mapel',
        'remove_teacher_subject'         => 'Hapus Penugasan Guru Mapel',
        'copy_teacher_assignments'       => 'Salin Penugasan Guru Antar Semester',
        'assign_homeroom_teacher'        => 'Penugasan Wali Kelas',
        'toggle_piket_teacher'           => 'Ubah Penugasan Guru Piket',

        // Administrator - Master Data & Periode
        'set_active_academic_year'       => 'Ubah Tahun Ajaran Aktif',
        'set_active_semester'            => 'Ubah Semester Aktif',
        'create_classroom'               => 'Tambah Kelas Baru',
        'update_classroom'               => 'Ubah Data Kelas',
        'delete_classroom'               => 'Hapus Kelas',
        'create_class_program'           => 'Tambah Peminatan Kelas',
        'create_student'                 => 'Tambah Data Siswa',
        'update_student'                 => 'Ubah Data Siswa',
        'archive_student'                => 'Arsipkan Siswa (Berhenti/Pindah)',
        'enroll_students_to_classroom'   => 'Tambah Anggota Kelas',
        'remove_student_from_classroom'  => 'Keluarkan Siswa dari Kelas',
        'update_student_enrollment'      => 'Mutasi / Status Siswa',
        'update_semester_grading_rules'  => 'Aturan Bobot Penilaian',
        'update_subject_kkm_standards'   => 'Standar KKM Mata Pelajaran',
        'update_discipline_settings'     => 'Ubah Pengaturan Poin Disiplin',
        'create_violation_type'          => 'Tambah Jenis Pelanggaran',
        'update_violation_type'          => 'Ubah Jenis Pelanggaran',
        'toggle_violation_type'          => 'Aktif/Nonaktifkan Jenis Pelanggaran',
    ];

    /**
     * Display a listing of audit logs with search, filter, and pagination.
     */
    public function index(Request $request): Response
    {
        $search   = trim((string) $request->input('search', ''));
        $action   = trim((string) $request->input('action', ''));
        $dateFrom = $request->input('date_from');
        $dateTo   = $request->input('date_to');
        $perPage  = min(max((int) $request->input('per_page', 25), 10), 100);

        $query = AuditLog::with('user:id,name,role')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                  ->orWhere('ip_address', 'like', "%{$search}%")
                  ->orWhere('reason', 'like', "%{$search}%")
                  ->orWhereHas('user', function ($uq) use ($search) {
                      $uq->where('name', 'like', "%{$search}%")
                         ->orWhere('email', 'like', "%{$search}%");
                  });
            });
        }

        if ($action !== '') {
            $query->where('action', $action);
        }

        if (!empty($dateFrom)) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if (!empty($dateTo)) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        // Summary counts
        $totalLogs    = AuditLog::count();
        $todayLogs    = AuditLog::whereDate('created_at', today())->count();
        $uniqueActors = AuditLog::distinct('user_id')->count('user_id');

        // Dynamic action filter list
        $availableActions = AuditLog::distinct()
            ->pluck('action')
            ->map(fn ($act) => [
                'value' => $act,
                'label' => self::ACTION_LABELS[$act] ?? ucwords(str_replace('_', ' ', $act)),
            ])
            ->values();

        $paginated = $query->paginate($perPage)->withQueryString();
        $rawLogs = collect($paginated->items());

        // Kumpulkan seluruh ID referensi dalam 1 batch query per tabel agar tampilan ramah dibaca
        $classroomIds = [];
        $studentIds = [];
        $subjectIds = [];
        $userIds = [];
        foreach ($rawLogs as $log) {
            foreach ([$log->old_values, $log->new_values] as $payload) {
                if (!is_array($payload)) {
                    continue;
                }
                if (!empty($payload['classroom_id'])) {
                    $classroomIds[] = (int) $payload['classroom_id'];
                }
                if (!empty($payload['student_id'])) {
                    $studentIds[] = (int) $payload['student_id'];
                }
                if (!empty($payload['student_ids']) && is_array($payload['student_ids'])) {
                    foreach ($payload['student_ids'] as $sid) {
                        $studentIds[] = (int) $sid;
                    }
                }
                if (!empty($payload['subject_id'])) {
                    $subjectIds[] = (int) $payload['subject_id'];
                }
                if (!empty($payload['user_id'])) {
                    $userIds[] = (int) $payload['user_id'];
                }
            }
        }

        $lookups = [
            'classrooms' => !empty($classroomIds)
                ? Classroom::whereIn('id', array_unique($classroomIds))->pluck('name', 'id')->all()
                : [],
            'students' => !empty($studentIds)
                ? Student::whereIn('id', array_unique($studentIds))->pluck('name', 'id')->all()
                : [],
            'subjects' => !empty($subjectIds)
                ? Subject::whereIn('id', array_unique($subjectIds))->pluck('name', 'id')->all()
                : [],
            'users' => !empty($userIds)
                ? User::whereIn('id', array_unique($userIds))->pluck('name', 'id')->all()
                : [],
        ];

        $items = $rawLogs->map(function (AuditLog $log) use ($lookups) {
            $auditableName = null;
            if ($log->auditable_type) {
                $parts = explode('\\', $log->auditable_type);
                $auditableName = end($parts);
            }
            $entityLabel = $auditableName
                ? (self::ENTITY_LABELS[$auditableName] ?? $auditableName)
                : null;

            return [
                'id'                  => $log->id,
                'action'              => $log->action,
                'action_label'        => self::ACTION_LABELS[$log->action] ?? ucwords(str_replace('_', ' ', $log->action)),
                'actor_name'          => $log->user?->name ?? 'Sistem',
                'actor_role'          => $log->user?->role ?? '-',
                'actor_email'         => $log->user?->email ?? null,
                'auditable_type'      => $auditableName,
                'auditable_label'     => $entityLabel,
                'auditable_id'        => $log->auditable_id,
                'old_values'          => $log->old_values,
                'new_values'          => $log->new_values,
                'old_details'         => $this->humanizePayload($log->old_values, $lookups),
                'new_details'         => $this->humanizePayload($log->new_values, $lookups),
                'reason'              => $log->reason,
                'ip_address'          => $log->ip_address ?? '-',
                'created_at'          => $log->created_at?->locale('id')->translatedFormat('d M Y, H:i') ?? '-',
                'created_at_relative' => $log->created_at?->locale('id')->diffForHumans() ?? '-',
            ];
        });

        return Inertia::render('Admin/Audit', [
            'logs' => [
                'data'         => $items,
                'current_page' => $paginated->currentPage(),
                'last_page'    => $paginated->lastPage(),
                'per_page'     => $paginated->perPage(),
                'total'        => $paginated->total(),
                'from'         => $paginated->firstItem() ?? 0,
                'to'           => $paginated->lastItem() ?? 0,
                'links'        => $paginated->linkCollection()->toArray(),
            ],
            'stats' => [
                'total'         => $totalLogs,
                'today'         => $todayLogs,
                'unique_actors' => $uniqueActors,
            ],
            'available_actions' => $availableActions,
            'filters' => [
                'search'    => $search,
                'action'    => $action,
                'date_from' => $dateFrom ?? '',
                'date_to'   => $dateTo ?? '',
                'per_page'  => $perPage,
            ],
        ]);
    }

    /**
     * Ubah payload JSON audit menjadi daftar label-nilai Bahasa Indonesia yang ramah dibaca.
     *
     * @param  array<string, mixed>|null  $payload
     * @param  array<string, array<int, string>>  $lookups
     * @return array<int, array{key: string, label: string, value: string}>
     */
    private function humanizePayload(?array $payload, array $lookups): array
    {
        if (empty($payload)) {
            return [];
        }

        $hasNameFor = [
            'classroom_id'      => array_key_exists('classroom_name', $payload) && !empty($payload['classroom_name']),
            'student_id'        => array_key_exists('student_name', $payload) && !empty($payload['student_name']),
            'student_ids'       => array_key_exists('student_names', $payload) && !empty($payload['student_names']),
            'subject_id'        => array_key_exists('subject_name', $payload) && !empty($payload['subject_name']),
            'violation_type_id' => array_key_exists('violation_type', $payload) && !empty($payload['violation_type']),
        ];

        $rows = [];
        foreach ($payload as $key => $val) {
            if (!empty($hasNameFor[$key])) {
                continue;
            }

            $label = self::FIELD_LABELS[$key] ?? ucwords(str_replace('_', ' ', (string) $key));
            $formatted = $this->formatAuditValue((string) $key, $val, $lookups);

            $rows[] = [
                'key'   => (string) $key,
                'label' => $label,
                'value' => $formatted,
            ];
        }

        return $rows;
    }

    /**
     * @param  array<string, array<int, string>>  $lookups
     */
    private function formatAuditValue(string $key, mixed $val, array $lookups): string
    {
        if ($val === null || $val === '') {
            return '-';
        }

        if (is_bool($val)) {
            if ($key === 'is_active') {
                return $val ? 'Aktif' : 'Nonaktif';
            }
            if ($key === 'is_grades_locked') {
                return $val ? 'Terkunci' : 'Terbuka';
            }
            return $val ? 'Ya' : 'Tidak';
        }

        if ($key === 'classroom_id' && is_numeric($val)) {
            $name = $lookups['classrooms'][(int) $val] ?? null;
            return $name ? "Kelas {$name}" : "Kelas #{$val}";
        }

        if ($key === 'student_id' && is_numeric($val)) {
            return $lookups['students'][(int) $val] ?? "Siswa #{$val}";
        }

        if ($key === 'student_ids' && is_array($val)) {
            $names = array_map(
                fn ($id) => $lookups['students'][(int) $id] ?? "Siswa #{$id}",
                $val
            );
            return !empty($names) ? implode(', ', $names) : '-';
        }

        if ($key === 'subject_id' && is_numeric($val)) {
            return $lookups['subjects'][(int) $val] ?? "Mapel #{$val}";
        }

        if ($key === 'user_id' && is_numeric($val)) {
            return $lookups['users'][(int) $val] ?? "Pengguna #{$val}";
        }

        if ($key === 'letter_type') {
            return $val === 'panggilan' ? 'Surat Pemanggilan Orang Tua' : 'Surat Peringatan (SP)';
        }

        if ($key === 'sp_level' && is_numeric($val)) {
            return 'SP ' . (int) $val;
        }

        if ($key === 'deduction' && is_numeric($val)) {
            return '-' . (int) $val . ' Poin';
        }

        if (is_array($val)) {
            if (array_is_list($val)) {
                $flat = array_map(fn ($v) => is_scalar($v) ? (string) $v : json_encode($v, JSON_UNESCAPED_UNICODE), $val);
                return !empty($flat) ? implode(', ', $flat) : '-';
            }

            $pairs = [];
            foreach ($val as $k => $v) {
                $subLabel = self::FIELD_LABELS[$k] ?? ucwords(str_replace('_', ' ', (string) $k));
                $subVal = is_scalar($v) || $v === null ? $this->formatAuditValue((string) $k, $v, $lookups) : json_encode($v, JSON_UNESCAPED_UNICODE);
                $pairs[] = "{$subLabel}: {$subVal}";
            }
            return implode('; ', $pairs);
        }

        return (string) $val;
    }

    /**
     * Export filtered audit logs as CSV.
     */
    public function export(Request $request): StreamedResponse
    {
        $search   = trim((string) $request->input('search', ''));
        $action   = trim((string) $request->input('action', ''));
        $dateFrom = $request->input('date_from');
        $dateTo   = $request->input('date_to');

        $query = AuditLog::with('user:id,name,role,email')
            ->orderByDesc('id');

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('action', 'like', "%{$search}%")
                  ->orWhere('ip_address', 'like', "%{$search}%")
                  ->orWhere('reason', 'like', "%{$search}%")
                  ->orWhereHas('user', function ($uq) use ($search) {
                      $uq->where('name', 'like', "%{$search}%")
                         ->orWhere('email', 'like', "%{$search}%");
                  });
            });
        }

        if ($action !== '') {
            $query->where('action', $action);
        }

        if (!empty($dateFrom)) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if (!empty($dateTo)) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        $filename = 'audit-logs-' . now()->format('Ymd-His') . '.csv';

        return response()->streamDownload(function () use ($query) {
            $handle = fopen('php://output', 'w');
            fputcsv($handle, ['ID', 'Waktu', 'Pelaku', 'Role', 'Email', 'Aksi', 'Entitas', 'ID Entitas', 'IP Address', 'Alasan', 'Data Baru']);

            $query->chunk(500, function ($logs) use ($handle) {
                foreach ($logs as $log) {
                    fputcsv($handle, [
                        $log->id,
                        $log->created_at?->toIso8601String() ?? '',
                        $log->user?->name ?? 'Sistem',
                        $log->user?->role ?? '-',
                        $log->user?->email ?? '-',
                        $log->action,
                        $log->auditable_type ?? '-',
                        $log->auditable_id ?? '-',
                        $log->ip_address ?? '-',
                        $log->reason ?? '-',
                        $log->new_values ? json_encode($log->new_values, JSON_UNESCAPED_UNICODE) : '-',
                    ]);
                }
            });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}

