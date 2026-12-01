<?php

namespace App\Http\Controllers;

use App\Models\AttendanceSession;
use App\Models\AuditLog;
use App\Models\Classroom;
use App\Models\Semester;
use App\Services\DisciplineService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function home(): RedirectResponse
    {
        return auth()->check()
            ? redirect()->route('dashboard')
            : redirect()->route('login');
    }

    public function index(Request $request): Response
    {
        $user = $request->user();
        $secretaryStats = null;

        if ($user && $user->hasRole('sekretaris')) {
            $classroom = $user->secretaryClassroom();
            if ($classroom) {
                $totalStudents = $classroom->students()
                    ->wherePivot('academic_year_id', $classroom->academic_year_id)
                    ->wherePivot('status', 'aktif')
                    ->where('students.is_active', true)
                    ->count();

                $todaySessions = AttendanceSession::with('attendances')
                    ->where('classroom_id', $classroom->id)
                    ->whereDate('date', Carbon::today())
                    ->get();

                $latestSession = $todaySessions->sortByDesc('updated_at')->first();
                $sakit = 0;
                $izin = 0;
                $alpha = 0;

                if ($latestSession) {
                    foreach ($latestSession->attendances as $att) {
                        if ($att->status === 'sakit') {
                            $sakit++;
                        } elseif ($att->status === 'izin') {
                            $izin++;
                        } elseif ($att->status === 'alpha') {
                            $alpha++;
                        }
                    }
                }

                $absentUnique = $sakit + $izin + $alpha;
                $hadir = $todaySessions->isNotEmpty() ? max(0, $totalStudents - $absentUnique) : 0;

                $secretaryStats = [
                    'classroom_name' => $classroom->name,
                    'total_students' => $totalStudents,
                    'sessions_count' => $todaySessions->count(),
                    'hadir'          => $hadir,
                    'sakit'          => $sakit,
                    'izin'           => $izin,
                    'alpha'          => $alpha,
                ];
            }
        }

        return Inertia::render('Dashboard', [
            'secretaryStats' => $secretaryStats,
            'waliKelasSpPending' => $this->resolveWaliKelasSpPending($user),
        ]);
    }

    private function resolveWaliKelasSpPending(?\App\Models\User $user): ?array
    {
        if (!$user || $user->isAdmin() || !$user->hasRole('wali_kelas')) {
            return null;
        }

        $classroom = Classroom::where('homeroom_teacher_id', $user->id)->first();
        if (!$classroom) {
            return null;
        }

        $semester = Semester::with('academicYear')->where('is_active', true)->first()
            ?? Semester::with('academicYear')->latest('id')->first();

        $students = $classroom->students()
            ->wherePivot('academic_year_id', $classroom->academic_year_id)
            ->wherePivot('status', 'aktif')
            ->where('students.is_active', true)
            ->orderBy('students.name')
            ->get(['students.id', 'students.nis', 'students.name']);

        $printedLevels = [];
        AuditLog::query()
            ->where('action', 'print_warning_letter')
            ->where('auditable_type', Classroom::class)
            ->where('auditable_id', $classroom->id)
            ->when($semester?->start_date, fn ($q, $start) => $q->whereDate('created_at', '>=', $start))
            ->get(['new_values'])
            ->each(function (AuditLog $log) use (&$printedLevels) {
                $nv = $log->new_values ?? [];
                if (($nv['letter_type'] ?? 'sp') !== 'sp') {
                    return;
                }
                $sid = (int) ($nv['student_id'] ?? 0);
                $lvl = (int) ($nv['sp_level'] ?? 0);
                if ($sid > 0 && $lvl > ($printedLevels[$sid] ?? 0)) {
                    $printedLevels[$sid] = $lvl;
                }
            });

        $disciplineService = app(DisciplineService::class);
        $totalSpStudents = 0;
        $unresolved = [];

        foreach ($students as $student) {
            $summary = $disciplineService->summarizeStudent($student->id, $semester);
            $spLevel = (int) ($summary['sp_level'] ?? 0);
            if ($spLevel < 1) {
                continue;
            }

            $totalSpStudents++;
            $handledLevel = (int) ($printedLevels[$student->id] ?? 0);
            if ($handledLevel >= $spLevel) {
                continue;
            }

            $roman = $spLevel === 3 ? 'III' : ($spLevel === 2 ? 'II' : 'I');
            $unresolved[] = [
                'id'          => $student->id,
                'nis'         => $student->nis ?? '-',
                'name'        => $student->name,
                'points_left' => (int) ($summary['points_left'] ?? DisciplineService::BASE_POINTS),
                'sp_level'    => $spLevel,
                'sp_label'    => "SP {$roman}",
            ];
        }

        usort($unresolved, fn (array $a, array $b) => $b['sp_level'] <=> $a['sp_level'] ?: $a['points_left'] <=> $b['points_left']);

        return [
            'classroom_id'      => $classroom->id,
            'classroom_name'    => $classroom->name,
            'total_sp_students' => $totalSpStudents,
            'unresolved_count'  => count($unresolved),
            'students'          => $unresolved,
        ];
    }

    public function maintenance(): Response
    {
        return Inertia::render('Maintenance');
    }
}
