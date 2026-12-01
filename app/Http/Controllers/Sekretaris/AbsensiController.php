<?php

namespace App\Http\Controllers\Sekretaris;

use App\Http\Controllers\Controller;
use App\Models\Attendance;
use App\Models\AttendanceSession;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Semester;
use App\Models\TeacherSubject;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Input Absensi Harian oleh Sekretaris Kelas.
 *
 * Alur mengikuti SISKA (sekretaris/absen.php + simpan_absen.php):
 *  1. Sekretaris memilih guru mapel yang sedang mengajar.
 *  2. Centang "Peserta didik hadir semua", ATAU centang siswa yang tidak hadir
 *     lalu pilih alasan (Sakit / Izin / Alpa) dan isi keterangan (maks. 100 karakter).
 *  3. Hanya siswa yang tidak hadir yang disimpan sebagai baris `attendances`;
 *     setiap pengisian dicatat sebagai `attendance_sessions` (status absensi kelas hari itu).
 *  4. Siswa berstatus Alpa dihitung pengurangan poin kedisiplinan langsung dari tabel `attendances` oleh DisciplineService.
 *
 * Tambahan dibanding SISKA: bila ada perubahan kabar, sekretaris cukup mengisi ulang form
 * untuk guru mapel yang sama pada hari yang sama. Data lama diperbarui (bukan diduplikasi),
 * dan setiap simpan/perubahan didokumentasikan di `attendance_session_logs` beserta timestamp.
 */
class AbsensiController extends Controller
{
    private const ABSENT_STATUSES = ['sakit', 'izin', 'alpha'];

    public function index(Request $request): Response
    {
        $classroom = $this->resolveClassroom($request);
        $semester = Semester::active();
        $today = Carbon::today();

        $payload = [
            'classroom' => $classroom ? ['id' => $classroom->id, 'name' => $classroom->name] : null,
            'semesterReady' => (bool) $semester,
            'today' => [
                'date' => $today->toDateString(),
                'label' => $today->copy()->locale('id')->translatedFormat('l, j F Y'),
            ],
            'teachers' => [],
            'students' => [],
            'sessions' => [],
            'absences' => [],
        ];

        if (! $classroom || ! $semester) {
            return Inertia::render('Sekretaris/Absensi', $payload);
        }

        $sessions = AttendanceSession::with([
                'teacherSubject.teacher:id,name',
                'teacherSubject.subject:id,name',
                'attendances',
                'logs.recorder:id,name',
            ])
            ->where('classroom_id', $classroom->id)
            ->whereDate('date', $today)
            ->orderBy('created_at')
            ->get();

        $submittedTeacherSubjectIds = $sessions->pluck('teacher_subject_id')->all();
        $teacherSemesterId = $this->resolveTeacherSubjectSemesterId($classroom, $semester);

        $payload['teachers'] = TeacherSubject::with(['teacher:id,name', 'subject:id,name'])
            ->where('classroom_id', $classroom->id)
            ->where('semester_id', $teacherSemesterId)
            ->get()
            ->sortBy(fn (TeacherSubject $ts) => $ts->teacher?->name)
            ->values()
            ->map(fn (TeacherSubject $ts) => [
                'id' => $ts->id,
                'teacher' => $ts->teacher?->name,
                'subject' => $ts->subject?->name,
                'submitted' => in_array($ts->id, $submittedTeacherSubjectIds, true),
            ])
            ->all();

        $students = $this->classroomStudents($classroom);

        $payload['students'] = $students
            ->map(fn ($student) => [
                'id' => $student->id,
                'nis' => $student->nis,
                'name' => $student->name,
            ])
            ->all();

        $studentsById = $students->keyBy('id');

        $payload['sessions'] = $sessions
            ->map(fn (AttendanceSession $s) => [
                'id' => $s->id,
                'teacher_subject_id' => $s->teacher_subject_id,
                'teacher' => $s->teacherSubject?->teacher?->name,
                'subject' => $s->teacherSubject?->subject?->name,
                'all_present' => $s->all_present,
                'absent_count' => $s->absent_count,
                'time' => $s->created_at?->format('H:i'),
                'updated_time' => $s->logs->where('action', 'updated')->isNotEmpty()
                    ? $s->logs->where('action', 'updated')->max('created_at')?->format('H:i:s')
                    : null,
                'revision' => $s->logs->where('action', 'updated')->count(),
                // Dipakai untuk mengisi otomatis form saat guru mapel yang sama dipilih lagi.
                'absences' => $s->attendances
                    ->map(fn (Attendance $a) => [
                        'student_id' => $a->student_id,
                        'status' => $a->status,
                        'notes' => $a->notes,
                    ])
                    ->values()
                    ->all(),
                'logs' => $s->logs
                    ->sortByDesc('created_at')
                    ->values()
                    ->map(fn ($log) => [
                        'id' => $log->id,
                        'action' => $log->action,
                        'time' => $log->created_at?->format('H:i:s'),
                        'all_present' => $log->all_present,
                        'absent_count' => $log->absent_count,
                        'by' => $log->recorder?->name,
                    ])
                    ->all(),
            ])
            ->all();

        $payload['absences'] = $sessions
            ->flatMap(fn (AttendanceSession $s) => $s->attendances->map(fn (Attendance $a) => [
                'id' => $a->id,
                'nis' => $studentsById[$a->student_id]->nis ?? null,
                'name' => $studentsById[$a->student_id]->name ?? null,
                'status' => $a->status,
                'notes' => $a->notes,
                'teacher' => $s->teacherSubject?->teacher?->name,
                'subject' => $s->teacherSubject?->subject?->name,
            ]))
            ->sortBy('name')
            ->values()
            ->all();

        return Inertia::render('Sekretaris/Absensi', $payload);
    }

    public function store(Request $request): RedirectResponse
    {
        $classroom = $this->resolveClassroom($request);
        abort_if(! $classroom, 403, 'Akun Anda belum terhubung ke kelas mana pun.');

        $semester = Semester::active();
        if (! $semester) {
            return back()->withErrors(['teacher_subject_id' => 'Semester aktif belum ditentukan. Hubungi administrator.']);
        }

        $data = $request->validate([
            'teacher_subject_id' => ['required', 'integer'],
            'all_present' => ['required', 'boolean'],
            'absences' => ['nullable', 'array'],
            'absences.*.student_id' => ['required', 'integer', 'distinct'],
            'absences.*.status' => ['required', Rule::in(self::ABSENT_STATUSES)],
            'absences.*.notes' => ['required', 'string', 'max:100'],
        ], [
            'teacher_subject_id.required' => 'Pilih guru mapel terlebih dahulu.',
            'absences.*.status.required' => 'Pilih alasan ketidakhadiran.',
            'absences.*.status.in' => 'Alasan ketidakhadiran tidak valid.',
            'absences.*.notes.required' => 'Keterangan wajib diisi.',
            'absences.*.notes.max' => 'Keterangan maksimal 100 karakter.',
            'absences.*.student_id.distinct' => 'Terdapat siswa yang dipilih lebih dari satu kali.',
        ]);

        $allPresent = (bool) $data['all_present'];
        $absences = $allPresent ? [] : ($data['absences'] ?? []);

        if (! $allPresent && count($absences) === 0) {
            return back()->withErrors([
                'absences' => 'Pilih minimal satu siswa yang tidak hadir, atau centang "Peserta didik hadir semua".',
            ]);
        }

        $teacherSemesterId = $this->resolveTeacherSubjectSemesterId($classroom, $semester);

        $teacherSubject = TeacherSubject::with(['teacher:id,name', 'subject:id,name'])
            ->where('id', $data['teacher_subject_id'])
            ->where('classroom_id', $classroom->id)
            ->where('semester_id', $teacherSemesterId)
            ->first();

        if (! $teacherSubject) {
            return back()->withErrors(['teacher_subject_id' => 'Guru mapel tidak terdaftar pada kelas ini.']);
        }

        $students = $this->classroomStudents($classroom)->keyBy('id');
        $outsiders = collect($absences)->pluck('student_id')->diff($students->keys());

        if ($outsiders->isNotEmpty()) {
            return back()->withErrors(['absences' => 'Terdapat siswa yang bukan anggota kelas ini.']);
        }

        $today = Carbon::today();
        $wasUpdate = false;

        DB::transaction(function () use (
            $absences, $allPresent, $classroom, $semester, $teacherSubject, $today, $request, $students, &$wasUpdate
        ) {
            $session = AttendanceSession::where('classroom_id', $classroom->id)
                ->where('teacher_subject_id', $teacherSubject->id)
                ->whereDate('date', $today)
                ->lockForUpdate()
                ->first();

            $attributes = [
                'teacher_subject_id' => $teacherSubject->id,
                'semester_id' => $semester->id,
                'all_present' => $allPresent,
                'absent_count' => count($absences),
                'recorded_by' => $request->user()->id,
            ];

            if ($session) {
                // Isi ulang / pembaruan untuk guru mapel yang sama pada hari yang sama.
                $wasUpdate = true;
                Attendance::where('attendance_session_id', $session->id)->delete();
                $session->update($attributes);
                $session->touch();
            } else {
                $session = AttendanceSession::create($attributes + [
                    'classroom_id' => $classroom->id,
                    'date' => $today->toDateString(),
                ]);
            }

            foreach ($absences as $row) {
                Attendance::create([
                    'student_id' => $row['student_id'],
                    'classroom_id' => $classroom->id,
                    'attendance_session_id' => $session->id,
                    'semester_id' => $semester->id,
                    'date' => $today->toDateString(),
                    'status' => $row['status'],
                    'recorded_by' => $request->user()->id,
                    'notes' => $row['notes'],
                ]);
            }

            // Dokumentasi: setiap simpan dicatat beserta snapshot isinya dan timestamp otomatis.
            $session->logs()->create([
                'action' => $wasUpdate ? 'updated' : 'created',
                'all_present' => $allPresent,
                'absent_count' => count($absences),
                'recorded_by' => $request->user()->id,
                'snapshot' => collect($absences)->map(fn ($row) => [
                    'student_id' => $row['student_id'],
                    'nis' => $students[$row['student_id']]->nis,
                    'name' => $students[$row['student_id']]->name,
                    'status' => $row['status'],
                    'notes' => $row['notes'],
                ])->values()->all(),
            ]);
        });

        $mapel = $teacherSubject->subject?->name;
        $guru = $teacherSubject->teacher?->name;
        $summary = $allPresent
            ? 'seluruh peserta didik hadir'
            : count($absences).' siswa tidak hadir';
        $verb = $wasUpdate ? 'diperbarui' : 'disimpan';

        AuditLog::record(
            $wasUpdate ? 'update_classroom_attendance' : 'record_classroom_attendance',
            $classroom,
            null,
            [
                'date'         => $today->toDateString(),
                'classroom'    => $classroom->name,
                'subject'      => $mapel,
                'teacher'      => $guru,
                'all_present'  => $allPresent,
                'absent_count' => count($absences),
                'summary'      => $summary,
            ]
        );

        return redirect()
            ->route('siswa.sekretaris.absensi')
            ->with('success', "Laporan absensi hari ini ({$mapel} - {$guru}) berhasil {$verb}: {$summary}.");
    }

    /**
     * Kelas yang dipegang sekretaris yang sedang login.
     * Akun tanpa peran sekretaris ditolak; akun sekretaris tanpa kelas menerima null.
     */
    private function resolveClassroom(Request $request): ?Classroom
    {
        $user = $request->user();
        abort_unless($user->hasRole('sekretaris'), 403, 'Halaman ini khusus sekretaris kelas.');

        return $user->secretaryClassroom();
    }

    /**
     * Gunakan semester aktif bila kelas sudah memiliki penugasan guru mapel di semester tersebut;
     * jika belum ada (mis. transisi semester baru), fallback ke semester terbaru yang memiliki data penugasan.
     */
    private function resolveTeacherSubjectSemesterId(Classroom $classroom, Semester $semester): int
    {
        $hasActive = TeacherSubject::where('classroom_id', $classroom->id)
            ->where('semester_id', $semester->id)
            ->exists();

        if ($hasActive) {
            return (int) $semester->id;
        }

        return (int) (TeacherSubject::where('classroom_id', $classroom->id)
            ->orderByDesc('semester_id')
            ->value('semester_id') ?? $semester->id);
    }

    /**
     * Daftar siswa aktif pada kelas, sesuai tahun ajaran kelas tersebut.
     */
    private function classroomStudents(Classroom $classroom)
    {
        return $classroom->students()
            ->wherePivot('academic_year_id', $classroom->academic_year_id)
            ->wherePivot('status', 'aktif')
            ->where('students.is_active', true)
            ->orderBy('students.name')
            ->get(['students.id', 'students.nis', 'students.name']);
    }
}
