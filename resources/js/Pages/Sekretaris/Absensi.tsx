import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

// ───────────────────────────── Types ─────────────────────────────

type AbsentStatus = 'sakit' | 'izin' | 'alpha';

interface TeacherOption {
    id: number;
    teacher: string | null;
    subject: string | null;
    submitted: boolean;
}

interface StudentItem {
    id: number;
    nis: string;
    name: string;
}

interface SessionAbsence {
    student_id: number;
    status: string;
    notes: string | null;
}

interface SessionLog {
    id: number;
    action: 'created' | 'updated';
    time: string | null;
    all_present: boolean;
    absent_count: number;
    by: string | null;
}

interface SessionItem {
    id: number;
    teacher_subject_id: number;
    teacher: string | null;
    subject: string | null;
    all_present: boolean;
    absent_count: number;
    time: string | null;
    updated_time: string | null;
    revision: number;
    absences: SessionAbsence[];
    logs: SessionLog[];
}

interface AbsenceItem {
    id: number;
    nis: string | null;
    name: string | null;
    status: string;
    notes: string | null;
    teacher: string | null;
    subject: string | null;
}

interface Props {
    classroom: { id: number; name: string } | null;
    semesterReady: boolean;
    today: { date: string; label: string };
    teachers: TeacherOption[];
    students: StudentItem[];
    sessions: SessionItem[];
    absences: AbsenceItem[];
}

interface RowState {
    absent: boolean;
    status: '' | AbsentStatus;
    notes: string;
}

// ───────────────────────────── Konstanta tampilan ─────────────────────────────

const STATUS_META: Record<AbsentStatus, { label: string; bg: string; text: string; border: string; solid: string }> = {
    sakit: { label: 'Sakit', bg: '#fffbeb', text: '#b45309', border: '#fde68a', solid: '#f59e0b' },
    izin: { label: 'Izin', bg: '#eff6ff', text: '#1d4ed8', border: '#bfdbfe', solid: '#3b82f6' },
    alpha: { label: 'Alpa', bg: '#fff1f2', text: '#be123c', border: '#fecdd3', solid: '#f43f5e' },
};

const STATUS_ORDER: AbsentStatus[] = ['sakit', 'izin', 'alpha'];

const EMPTY_ROW: RowState = { absent: false, status: '', notes: '' };

const NOTES_MAX = 100;

// ───────────────────────────── Komponen kecil ─────────────────────────────

function StatusBadge({ status }: { status: string }) {
    const meta = STATUS_META[status as AbsentStatus];
    if (!meta) {
        return <span className="text-xs text-gray-500">{status}</span>;
    }
    return (
        <span
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ backgroundColor: meta.bg, color: meta.text, border: `1px solid ${meta.border}` }}
        >
            {meta.label}
        </span>
    );
}

function SummaryChip({ label, value, bg, text, border }: { label: string; value: number; bg: string; text: string; border: string }) {
    return (
        <div
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl"
            style={{ backgroundColor: bg, border: `1px solid ${border}` }}
        >
            <span className="text-lg font-extrabold leading-none" style={{ color: text }}>
                {value}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: text }}>
                {label}
            </span>
        </div>
    );
}

function cardStyle(extra: React.CSSProperties = {}): React.CSSProperties {
    return {
        border: '1px solid rgba(0,0,0,0.06)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
        ...extra,
    };
}

// ───────────────────────────── Halaman ─────────────────────────────

export default function Absensi({ classroom, semesterReady, today, teachers, students, sessions, absences }: Props) {
    const { errors } = usePage().props;

    // Sesi laporan absensi hari ini (1 sesi per hari)
    const todaySession = useMemo(() => (sessions.length > 0 ? sessions[0] : null), [sessions]);
    const isUpdate = todaySession !== null;

    const [teacherId, setTeacherId] = useState<string>(() => (todaySession ? String(todaySession.teacher_subject_id) : ''));
    const [allPresent, setAllPresent] = useState<boolean>(() => (todaySession ? todaySession.all_present : false));
    const [rows, setRows] = useState<Record<number, RowState>>(() => {
        if (!todaySession) return {};
        const initRows: Record<number, RowState> = {};
        todaySession.absences.forEach((a) => {
            initRows[a.student_id] = { absent: true, status: a.status as AbsentStatus, notes: a.notes ?? '' };
        });
        return initRows;
    });

    const [query, setQuery] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [processing, setProcessing] = useState(false);

    // Sinkronisasi data form saat data sesi dari props diperbarui
    useEffect(() => {
        if (todaySession) {
            setTeacherId(String(todaySession.teacher_subject_id));
            setAllPresent(todaySession.all_present);
            const nextRows: Record<number, RowState> = {};
            todaySession.absences.forEach((a) => {
                nextRows[a.student_id] = { absent: true, status: a.status as AbsentStatus, notes: a.notes ?? '' };
            });
            setRows(nextRows);
        } else {
            setTeacherId('');
            setAllPresent(false);
            setRows({});
        }
    }, [todaySession]);

    const getRow = (id: number): RowState => rows[id] ?? EMPTY_ROW;

    const updateRow = (id: number, patch: Partial<RowState>) => {
        setRows((prev) => ({ ...prev, [id]: { ...(prev[id] ?? EMPTY_ROW), ...patch } }));
    };

    const toggleAbsent = (id: number, absent: boolean) => {
        // Saat dicentang tidak hadir, otomatis default ke Sakit dan keterangan awal agar cepat
        const current = getRow(id);
        updateRow(
            id,
            absent
                ? {
                      absent: true,
                      status: current.status || 'sakit',
                      notes: current.notes || 'Sakit',
                  }
                : { absent: false, status: '', notes: '' },
        );
    };

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && confirmOpen) {
                setConfirmOpen(false);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [confirmOpen]);

    const scrollToForm = () => {
        document.getElementById('form-absensi')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // ── Turunan data ──
    const absentRows = useMemo(
        () => students.filter((s) => rows[s.id]?.absent).map((s) => ({ student: s, row: rows[s.id] })),
        [students, rows],
    );

    const counts = useMemo(() => {
        const base = { sakit: 0, izin: 0, alpha: 0 };
        if (!allPresent) {
            absentRows.forEach(({ row }) => {
                if (row.status) base[row.status] += 1;
            });
        }
        const absentTotal = allPresent ? 0 : absentRows.length;
        return { ...base, absentTotal, hadir: students.length - absentTotal };
    }, [absentRows, allPresent, students.length]);

    const incompleteRows = absentRows.filter(({ row }) => !row.status || row.notes.trim() === '');

    const selectedTeacher = teachers.find((t) => String(t.id) === teacherId) ?? null;

    const canSubmit =
        !processing &&
        teacherId !== '' &&
        students.length > 0 &&
        (allPresent || (absentRows.length > 0 && incompleteRows.length === 0));

    const submitHint = (() => {
        if (students.length === 0) return 'Belum ada data siswa pada kelas ini.';
        if (teacherId === '') return 'Pilih guru mapel terlebih dahulu.';
        if (allPresent) return 'Seluruh peserta didik akan dicatat hadir.';
        if (absentRows.length === 0) return 'Centang siswa yang tidak hadir, atau centang "Peserta didik hadir semua".';
        if (incompleteRows.length > 0) return `Lengkapi alasan dan keterangan untuk ${incompleteRows.length} siswa.`;
        return `${absentRows.length} siswa ditandai tidak hadir.`;
    })();

    const filteredStudents = useMemo(() => {
        const q = query.trim().toLowerCase();
        const numbered = students.map((s, index) => ({ student: s, no: index + 1 }));
        if (!q) return numbered;
        return numbered.filter(({ student }) => student.name.toLowerCase().includes(q) || student.nis.toLowerCase().includes(q));
    }, [students, query]);

    const submit = () => {
        if (!canSubmit) return;

        router.post(
            route('siswa.sekretaris.absensi.store'),
            {
                teacher_subject_id: Number(teacherId),
                all_present: allPresent,
                absences: allPresent
                    ? []
                    : absentRows.map(({ student, row }) => ({
                          student_id: student.id,
                          status: row.status,
                          notes: row.notes.trim(),
                      })),
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    setConfirmOpen(false);
                },
            },
        );
    };

    // ── Pesan error dari server ──
    const serverErrors = [
        errors.teacher_subject_id,
        errors.absences,
        errors.all_present,
        ...Object.entries(errors)
            .filter(([key]) => key.startsWith('absences.'))
            .map(([, message]) => message),
    ].filter(Boolean) as string[];

    const uniqueServerErrors = Array.from(new Set(serverErrors));

    const classroomLabel = classroom ? `Kelas ${classroom.name}` : 'Kelas belum ditentukan';

    // ───────────────────────── Render ─────────────────────────
    return (
        <AuthenticatedLayout header="Input Absensi" activeSubRole="sekretaris">
            <Head title="Input Absensi" />

            <div className="p-5 lg:p-8 space-y-6">
                {/* ===== HEADER HALAMAN ===== */}
                <div
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-white animate-fade-in-up"
                    style={cardStyle()}
                >
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-emerald-50 border border-emerald-200 shadow-sm">
                            <svg className="w-6 h-6 text-violet-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                            </svg>
                        </div>
                        <div>
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl font-bold text-gray-800">Laporan Absensi Harian</h1>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                    {classroomLabel}
                                </span>
                            </div>
                            <p className="text-sm text-gray-500 mt-1">{today.label}</p>
                        </div>
                    </div>
                    <Link
                        id="btn-kembali-ruang-kerja"
                        href={route('dashboard', { peran: 'sekretaris' })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors self-start sm:self-auto"
                    >
                        ← Kembali ke Ruang Kerja
                    </Link>
                </div>

                {uniqueServerErrors.length > 0 && (
                    <div
                        role="alert"
                        className="px-5 py-4 rounded-2xl space-y-1"
                        style={{ backgroundColor: '#fff1f2', border: '1px solid #fecdd3', color: '#9f1239' }}
                    >
                        {uniqueServerErrors.map((message) => (
                            <p key={message} className="text-sm font-semibold">
                                {message}
                            </p>
                        ))}
                    </div>
                )}

                {/* ===== KONDISI TIDAK SIAP ===== */}
                {(!classroom || !semesterReady) && (
                    <div className="p-8 rounded-2xl bg-white text-center" style={cardStyle()}>
                        <div className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center" aria-hidden="true">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                            </svg>
                        </div>
                        <h2 className="text-lg font-bold text-gray-800">
                            {!classroom ? 'Akun belum terhubung ke kelas' : 'Semester aktif belum ditentukan'}
                        </h2>
                        <p className="text-sm text-gray-500 mt-1.5 max-w-md mx-auto">
                            {!classroom
                                ? 'Akun sekretaris ini belum ditetapkan sebagai sekretaris pada kelas mana pun. Hubungi administrator untuk menghubungkan akun Anda ke kelas.'
                                : 'Data semester aktif belum tersedia sehingga absensi belum dapat diisi. Hubungi administrator.'}
                        </p>
                    </div>
                )}

                {classroom && semesterReady && (
                    <>
                        {/* ===== DATA ABSENSI HARI INI YANG TERSIMPAN ===== */}
                        {todaySession && (
                            <div className="rounded-2xl bg-white animate-fade-in-up" style={cardStyle()}>
                                <div className="p-6 lg:p-7 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <h2 className="text-lg font-bold text-gray-800">Laporan Absensi Hari Ini</h2>
                                        <p className="text-xs text-gray-500 mt-0.5">{today.label} • {classroomLabel}</p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button
                                            id="btn-edit-absensi-tercatat"
                                            type="button"
                                            onClick={scrollToForm}
                                            className="px-4 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors"
                                        >
                                            Ubah / Perbarui Data di Bawah
                                        </button>
                                    </div>
                                </div>

                                <div className="p-6 lg:p-7 space-y-4">
                                    <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="flex items-center gap-3">
                                                <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-bold text-slate-700 font-mono tracking-tight tabular-nums shadow-2xs">
                                                    {todaySession.time ? `${todaySession.time} WIB` : '--:--'}
                                                </span>
                                                <div>
                                                    <p className="text-sm font-semibold text-gray-800">{todaySession.teacher}</p>
                                                    <p className="text-xs text-gray-500">
                                                        Mata Pelajaran: {todaySession.subject}
                                                        {todaySession.revision > 0 && (
                                                            <span className="text-amber-600 font-semibold">
                                                                {' '}• Diperbarui {todaySession.revision}× (terakhir {todaySession.updated_time})
                                                            </span>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                            <div>
                                                {todaySession.all_present ? (
                                                    <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        Hadir semua
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                                        {todaySession.absent_count} siswa tidak hadir
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Riwayat perubahan + timestamp */}
                                        <details className="border-t border-slate-200 mt-3 pt-2.5 group">
                                            <summary className="cursor-pointer select-none text-xs font-semibold text-slate-500 hover:text-slate-700">
                                                Riwayat perubahan ({todaySession.logs.length || 1})
                                            </summary>
                                            <ul className="mt-2 space-y-1.5">
                                                {todaySession.logs.length === 0 && (
                                                    <li className="text-xs text-slate-500">
                                                        <span className="tabular-nums font-semibold text-slate-600">{todaySession.time}</span> - Absensi disimpan.
                                                    </li>
                                                )}
                                                {todaySession.logs.map((log) => (
                                                    <li key={log.id} className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                                                        <span className="tabular-nums font-semibold text-slate-600">{log.time}</span>
                                                        <span
                                                            className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase"
                                                            style={{
                                                                backgroundColor: log.action === 'updated' ? '#fffbeb' : '#ecfdf5',
                                                                color: log.action === 'updated' ? '#b45309' : '#047857',
                                                            }}
                                                        >
                                                            {log.action === 'updated' ? 'Diperbarui' : 'Disimpan'}
                                                        </span>
                                                        <span>
                                                            {log.all_present ? 'Hadir semua' : `${log.absent_count} siswa tidak hadir`}
                                                            {log.by ? ` • oleh ${log.by}` : ''}
                                                        </span>
                                                    </li>
                                                ))}
                                            </ul>
                                        </details>
                                    </div>

                                    {/* Tabel ringkasan ketidakhadiran */}
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-700 mb-2">Detail Ketidakhadiran yang Tercatat</h3>
                                        <div className="overflow-x-auto rounded-xl border border-gray-100">
                                            <table className="min-w-full text-sm">
                                                <thead>
                                                    <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                        <th className="px-4 py-3 text-center w-14">No</th>
                                                        <th className="px-4 py-3 text-left w-32">NIS</th>
                                                        <th className="px-4 py-3 text-left min-w-[180px]">Nama</th>
                                                        <th className="px-4 py-3 text-left w-28">Status</th>
                                                        <th className="px-4 py-3 text-left min-w-[200px]">Keterangan</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {absences.length === 0 && (
                                                        <tr>
                                                            <td colSpan={5} className="px-4 py-6 text-center text-gray-400">
                                                                Absen nihil - seluruh peserta didik hadir.
                                                            </td>
                                                        </tr>
                                                    )}
                                                    {absences.map((absence, index) => (
                                                        <tr key={absence.id}>
                                                            <td className="px-4 py-3 text-center text-gray-400 font-medium">{index + 1}.</td>
                                                            <td className="px-4 py-3 text-gray-500 tabular-nums">{absence.nis}</td>
                                                            <td className="px-4 py-3 font-semibold text-gray-800">{absence.name}</td>
                                                            <td className="px-4 py-3">
                                                                <StatusBadge status={absence.status} />
                                                            </td>
                                                            <td className="px-4 py-3 text-gray-600">{absence.notes}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ===== FORM ABSENSI (INPUT / UPDATE) ===== */}
                        <div id="form-absensi" className="rounded-2xl bg-white animate-fade-in-up delay-150 scroll-mt-28" style={cardStyle()}>
                            <div className="p-6 lg:p-7 border-b border-gray-100">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                                    <h2 className="text-lg font-bold text-gray-800">
                                        {isUpdate ? 'Formulir Pembaruan Absensi Hari Ini' : 'Formulir Input Absensi Hari Ini'}
                                    </h2>
                                    {isUpdate && (
                                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                            Mode Edit / Perbarui
                                        </span>
                                    )}
                                </div>

                                {isUpdate && (
                                    <div
                                        className="mb-5 p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-3"
                                        style={{ backgroundColor: '#fffbeb', border: '1px solid #fde68a', color: '#92400e' }}
                                    >
                                        <div className="flex items-center gap-2">
                                            <svg className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                                    </svg>
                                            <span>
                                                Laporan absensi untuk hari ini sudah pernah disimpan. Jika terdapat perubahan (misal: siswa yang izin/sakit/alpa berubah atau guru yang mengajar), silakan ubah formulir di bawah ini lalu klik <strong>Perbarui Absensi Hari Ini</strong>.
                                            </span>
                                        </div>
                                    </div>
                                )}

                                <div className="flex flex-col md:flex-row md:items-end gap-5">
                                    <div className="flex-1">
                                        <label htmlFor="select-guru-mapel" className="block text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                                            Nama Guru Mapel
                                        </label>
                                        <select
                                            id="select-guru-mapel"
                                            value={teacherId}
                                            onChange={(e) => setTeacherId(e.target.value)}
                                            className="w-full rounded-xl border-gray-200 bg-gray-50 text-sm text-gray-800 focus:border-blue-500 focus:ring-blue-500 py-2.5"
                                        >
                                            <option value="">-- Pilih Nama Guru Mapel --</option>
                                            {teachers.map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.teacher} ({t.subject})
                                                </option>
                                            ))}
                                        </select>
                                        {teachers.length === 0 && (
                                            <p className="text-xs text-amber-600 mt-1.5">Belum ada guru mapel yang ditugaskan pada kelas ini.</p>
                                        )}
                                    </div>

                                    <label
                                        htmlFor="check-hadir-semua"
                                        className="flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer select-none transition-colors"
                                        style={{
                                            backgroundColor: allPresent ? '#ecfdf5' : '#f8fafc',
                                            border: `1px solid ${allPresent ? '#6ee7b7' : '#e2e8f0'}`,
                                        }}
                                    >
                                        <input
                                            id="check-hadir-semua"
                                            type="checkbox"
                                            checked={allPresent}
                                            onChange={(e) => setAllPresent(e.target.checked)}
                                            className="w-5 h-5 rounded border-gray-300 text-emerald-600 focus:ring-emerald-500"
                                        />
                                        <span className="text-sm font-bold" style={{ color: allPresent ? '#047857' : '#334155' }}>
                                            Peserta didik hadir semua
                                        </span>
                                    </label>
                                </div>

                                {/* Ringkasan live */}
                                <div className="flex flex-wrap gap-3 mt-5">
                                    <SummaryChip label="Total Siswa" value={students.length} bg="#f8fafc" text="#334155" border="#e2e8f0" />
                                    <SummaryChip label="Hadir" value={counts.hadir} bg="#f0fdf4" text="#047857" border="#bbf7d0" />
                                    <SummaryChip label="Sakit" value={counts.sakit} bg={STATUS_META.sakit.bg} text={STATUS_META.sakit.text} border={STATUS_META.sakit.border} />
                                    <SummaryChip label="Izin" value={counts.izin} bg={STATUS_META.izin.bg} text={STATUS_META.izin.text} border={STATUS_META.izin.border} />
                                    <SummaryChip label="Alpa" value={counts.alpha} bg={STATUS_META.alpha.bg} text={STATUS_META.alpha.text} border={STATUS_META.alpha.border} />
                                </div>
                            </div>

                            {/* Pencarian */}
                            <div className="px-6 lg:px-7 pt-5">
                                <input
                                    id="input-cari-siswa"
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Cari nama atau NIS siswa..."
                                    className="w-full sm:w-80 rounded-xl border-gray-200 bg-gray-50 text-sm focus:border-blue-500 focus:ring-blue-500 py-2.5"
                                />
                            </div>

                            {/* Tabel siswa */}
                            <div className={`px-6 lg:px-7 py-5 transition-opacity ${allPresent ? 'opacity-40 pointer-events-none' : ''}`}>
                                {allPresent && (
                                    <p className="text-xs font-semibold text-emerald-700 mb-3">
                                        Mode "hadir semua" aktif - tabel di bawah dinonaktifkan.
                                    </p>
                                )}
                                <div className="overflow-x-auto rounded-xl border border-gray-100">
                                    <table className="min-w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="px-4 py-3 text-center w-14">No</th>
                                                <th className="px-4 py-3 text-center w-24">Tidak Hadir</th>
                                                <th className="px-4 py-3 text-left w-32">NIS</th>
                                                <th className="px-4 py-3 text-left min-w-[200px]">Nama</th>
                                                <th className="px-4 py-3 text-left min-w-[230px]">Alasan</th>
                                                <th className="px-4 py-3 text-left min-w-[240px]">Keterangan</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {students.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                                                        Belum ada data siswa pada kelas ini.
                                                    </td>
                                                </tr>
                                            )}
                                            {students.length > 0 && filteredStudents.length === 0 && (
                                                <tr>
                                                    <td colSpan={6} className="px-4 py-10 text-center text-gray-400">
                                                        Tidak ada siswa yang cocok dengan pencarian.
                                                    </td>
                                                </tr>
                                            )}
                                            {filteredStudents.map(({ student, no }) => {
                                                const row = getRow(student.id);
                                                const rowMissing = row.absent && (!row.status || row.notes.trim() === '');
                                                return (
                                                    <tr
                                                        key={student.id}
                                                        className="transition-colors"
                                                        style={{ backgroundColor: row.absent ? '#fff7f7' : undefined }}
                                                    >
                                                        <td className="px-4 py-3 text-center text-gray-400 font-medium">{no}.</td>
                                                        <td className="px-4 py-3 text-center">
                                                            <input
                                                                id={`check-absen-${student.id}`}
                                                                type="checkbox"
                                                                checked={row.absent}
                                                                onChange={(e) => toggleAbsent(student.id, e.target.checked)}
                                                                className="w-5 h-5 rounded border-gray-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                                                aria-label={`Tandai ${student.name} tidak hadir`}
                                                            />
                                                        </td>
                                                        <td className="px-4 py-3 text-gray-500 tabular-nums">{student.nis}</td>
                                                        <td className="px-4 py-3 font-semibold text-gray-800">{student.name}</td>
                                                        <td className="px-4 py-3">
                                                            <div className="flex items-center gap-1.5">
                                                                {STATUS_ORDER.map((status) => {
                                                                    const meta = STATUS_META[status];
                                                                    const selected = row.status === status;
                                                                    return (
                                                                        <button
                                                                            key={status}
                                                                            id={`status-${status}-${student.id}`}
                                                                            type="button"
                                                                            disabled={!row.absent}
                                                                            onClick={() => {
                                                                                const defaultNote =
                                                                                    status === 'sakit'
                                                                                        ? 'Sakit'
                                                                                        : status === 'izin'
                                                                                        ? 'Izin keperluan keluarga'
                                                                                        : 'Tanpa keterangan';
                                                                                const nextNote =
                                                                                    !row.notes.trim() ||
                                                                                    ['Sakit', 'Izin keperluan keluarga', 'Tanpa keterangan'].includes(row.notes.trim())
                                                                                        ? defaultNote
                                                                                        : row.notes;
                                                                                updateRow(student.id, { status, notes: nextNote });
                                                                            }}
                                                                            className="px-3 py-1 rounded-full text-xs font-semibold transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                                                                            style={{
                                                                                backgroundColor: selected ? meta.solid : meta.bg,
                                                                                color: selected ? '#ffffff' : meta.text,
                                                                                border: `1px solid ${selected ? meta.solid : meta.border}`,
                                                                            }}
                                                                        >
                                                                            {meta.label}
                                                                        </button>
                                                                    );
                                                                })}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3">
                                                            <input
                                                                id={`notes-${student.id}`}
                                                                type="text"
                                                                value={row.notes}
                                                                disabled={!row.absent}
                                                                maxLength={NOTES_MAX}
                                                                onChange={(e) => updateRow(student.id, { notes: e.target.value })}
                                                                placeholder={row.absent ? 'Keterangan maks. 100 karakter' : '-'}
                                                                className="w-full rounded-lg text-sm py-2 disabled:bg-gray-50 disabled:text-gray-300"
                                                                style={{
                                                                    borderColor: rowMissing && row.notes.trim() === '' ? '#fda4af' : '#e5e7eb',
                                                                }}
                                                            />
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            {/* Footer form */}
                            <div className="px-6 lg:px-7 pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <p className="text-xs font-semibold text-gray-500">{submitHint}</p>
                                <button
                                    id="btn-simpan-absensi"
                                    type="button"
                                    disabled={!canSubmit}
                                    onClick={() => setConfirmOpen(true)}
                                    className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:cursor-not-allowed"
                                    style={{
                                        background: canSubmit ? 'linear-gradient(135deg, #1a365d, #2a4a7f)' : '#cbd5e1',
                                        boxShadow: canSubmit ? '0 6px 16px rgba(26,54,93,0.25)' : 'none',
                                    }}
                                >
                                    {isUpdate ? 'Perbarui Absensi Hari Ini' : 'Simpan Absensi Hari Ini'}
                                </button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* ===== MODAL KONFIRMASI ===== */}
            {confirmOpen && (
                <div
                    className="fixed inset-0 z-[60] flex items-center justify-center p-4"
                    style={{ backgroundColor: 'rgba(15,23,42,0.5)', backdropFilter: 'blur(4px)' }}
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="judul-konfirmasi"
                >
                    <div className="w-full max-w-md rounded-2xl bg-white p-6 animate-fade-in-up" style={{ boxShadow: '0 25px 60px rgba(0,0,0,0.25)' }}>
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-2xl mb-4">
                            <svg className="w-6 h-6 text-violet-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
                            </svg>
                        </div>
                        <h3 id="judul-konfirmasi" className="text-lg font-bold text-gray-800">
                            {isUpdate ? 'Perbarui laporan absensi hari ini?' : 'Simpan laporan absensi hari ini?'}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">
                            {isUpdate
                                ? 'Data laporan absensi hari ini akan diperbarui sesuai isian terbaru. Seluruh perubahan tercatat otomatis di riwayat.'
                                : 'Laporan absensi hari ini akan disimpan (1 laporan per hari). Anda dapat memperbaruinya kembali jika ada perubahan.'}
                        </p>

                        <div className="mt-4 p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-2 text-sm">
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500">Kelas</span>
                                <span className="font-semibold text-gray-800">{classroomLabel}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500">Guru Mapel</span>
                                <span className="font-semibold text-gray-800 text-right">
                                    {selectedTeacher?.teacher} ({selectedTeacher?.subject})
                                </span>
                            </div>
                            <div className="flex justify-between gap-4">
                                <span className="text-gray-500">Kehadiran</span>
                                <span className="font-semibold text-gray-800 text-right">
                                    {allPresent
                                        ? 'Seluruh peserta didik hadir'
                                        : `Sakit ${counts.sakit} • Izin ${counts.izin} • Alpa ${counts.alpha}`}
                                </span>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                id="btn-batal-simpan"
                                type="button"
                                onClick={() => setConfirmOpen(false)}
                                disabled={processing}
                                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50"
                            >
                                Periksa Kembali
                            </button>
                            <button
                                id="btn-konfirmasi-simpan"
                                type="button"
                                onClick={submit}
                                disabled={processing}
                                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-60"
                                style={{ background: 'linear-gradient(135deg, #1a365d, #2a4a7f)' }}
                            >
                                {processing ? 'Menyimpan…' : isUpdate ? 'Ya, Perbarui' : 'Ya, Simpan'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
