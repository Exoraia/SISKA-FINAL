import ReasonDrawer, { StudentDisciplineSummary } from '@/Components/ReasonDrawer';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import React, { useMemo, useState } from 'react';

interface ClassroomOption {
    id: number;
    name: string;
    homeroom_teacher_name: string;
}

interface StrukturalStudentItem {
    id: number;
    nis: string;
    nisn: string | null;
    name: string;
    gender: string;
    final_predicate: string | null;
    final_average: number | null;
    final_aspects: Record<string, number | null>;
    discipline: StudentDisciplineSummary;
    sp_print_status?: {
        count: number;
        sp_level: number | null;
        nomor_surat: string | null;
        printed_at: string | null;
    } | null;
}

interface Props {
    classroom: ClassroomOption | null;
    classrooms: ClassroomOption[];
    students: StrukturalStudentItem[];
    summaryStats: {
        total_students: number;
        sp1_count: number;
        sp2_count: number;
        sp3_count: number;
        avg_points: number;
    };
    aspects: Record<string, string>;
    period: {
        year: string;
        semester: string;
    };
}

export default function Rekap({
    classroom,
    classrooms,
    students,
    summaryStats,
    aspects,
    period,
}: Props) {
    const [search, setSearch] = useState('');
    const [spFilter, setSpFilter] = useState<'all' | 'sp'>('all');
    const [drawerStudent, setDrawerStudent] = useState<StrukturalStudentItem | null>(null);

    const filteredStudents = useMemo(() => {
        const q = search.trim().toLowerCase();
        return students.filter((s) => {
            if (spFilter === 'sp' && !s.discipline.sp_level) return false;
            if (!q) return true;
            return s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
        });
    }, [students, search, spFilter]);

    const handleChangeClassroom = (classId: number) => {
        router.get(
            route('guru.struktural.rekap'),
            { classroom_id: classId },
            { preserveState: true, preserveScroll: true }
        );
    };

    return (
        <AuthenticatedLayout header="Pantau Sikap & Poin Siswa" activeSubRole="struktural">
            <Head title="Pantau Sikap & Poin - Struktural" />

            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
                {/* Header & Pilih Kelas */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-600">
                            <span>Panel Struktural (Kepala Sekolah / Waka / BK)</span>
                            <span>•</span>
                            <span>
                                TA {period.year} ({period.semester})
                            </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 mt-1">
                            Rekapitulasi 100 Poin & Predikat Sikap
                        </h1>
                        <p className="text-xs text-gray-500 mt-0.5">
                            Wali Kelas: <strong>{classroom?.homeroom_teacher_name ?? '-'}</strong> • Klik "Lihat Alasan" untuk meninjau rincian historis saat rapat.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <select
                            value={classroom?.id ?? ''}
                            onChange={(e) => handleChangeClassroom(Number(e.target.value))}
                            className="rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2 text-xs font-bold text-gray-900"
                        >
                            {classrooms.map((c) => (
                                <option key={c.id} value={c.id}>
                                    Kelas {c.name} — {c.homeroom_teacher_name}
                                </option>
                            ))}
                        </select>

                        {classroom && (
                            <>
                                <a
                                    href={route('guru.wali-kelas.laporan.pdf', {
                                        classroom_id: classroom.id,
                                        print: 1,
                                    })}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 transition-colors"
                                >
                                    Cetak Laporan Sikap
                                </a>
                                <a
                                    href={route('guru.wali-kelas.laporan.pdf', {
                                        classroom_id: classroom.id,
                                    })}
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                                >
                                    Export PDF Sikap
                                </a>
                                <a
                                    href={route('guru.wali-kelas.rapor-nilai.pdf', {
                                        classroom_id: classroom.id,
                                    })}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 transition-colors"
                                >
                                    Cetak Rapor Nilai
                                </a>
                                <a
                                    href={route('guru.wali-kelas.laporan.excel', {
                                        classroom_id: classroom.id,
                                    })}
                                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                                >
                                    Export Excel (CSV)
                                </a>
                            </>
                        )}
                    </div>
                </div>

                {/* Ringkasan Statistik Kelas */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="bg-white p-4 rounded-2xl border border-gray-200">
                        <span className="text-[11px] font-bold uppercase text-gray-500">Jumlah Siswa</span>
                        <div className="text-2xl font-black text-gray-900 mt-1">
                            {summaryStats.total_students}
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-gray-200">
                        <span className="text-[11px] font-bold uppercase text-gray-500">Rata-rata Poin</span>
                        <div className="text-2xl font-black text-emerald-600 mt-1">
                            {summaryStats.avg_points} <span className="text-xs font-semibold text-gray-400">/ 100</span>
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-amber-200">
                        <span className="text-[11px] font-bold uppercase text-amber-700">Status SP 1</span>
                        <div className="text-2xl font-black text-amber-600 mt-1">
                            {summaryStats.sp1_count}
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-orange-200">
                        <span className="text-[11px] font-bold uppercase text-orange-700">Status SP 2</span>
                        <div className="text-2xl font-black text-orange-600 mt-1">
                            {summaryStats.sp2_count}
                        </div>
                    </div>
                    <div className="bg-white p-4 rounded-2xl border border-rose-200">
                        <span className="text-[11px] font-bold uppercase text-rose-700">Status SP 3</span>
                        <div className="text-2xl font-black text-rose-600 mt-1">
                            {summaryStats.sp3_count}
                        </div>
                    </div>
                </div>

                {/* Filter & Tabel Siswa */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setSpFilter('all')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    spFilter === 'all'
                                        ? 'bg-slate-900 text-white'
                                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                            >
                                Semua Siswa ({students.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setSpFilter('sp')}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                                    spFilter === 'sp'
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                                }`}
                            >
                                terkena SP (
                                {summaryStats.sp1_count + summaryStats.sp2_count + summaryStats.sp3_count})
                            </button>
                        </div>

                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama atau NIS siswa..."
                            className="w-full sm:w-64 rounded-xl border border-gray-300 px-3.5 py-2 text-xs"
                        />
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase text-gray-500">
                                    <th className="py-3 px-4">NIS</th>
                                    <th className="py-3 px-4">Nama Siswa</th>
                                    <th className="py-3 px-4 text-center">Poin</th>
                                    <th className="py-3 px-4 text-center">Rincian Potongan</th>
                                    <th className="py-3 px-4 text-center">Status SP</th>
                                    <th className="py-3 px-4 text-center">Predikat Final</th>
                                    <th className="py-3 px-4 text-right">Rincian Rapat</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-gray-400">
                                            Tidak ada data siswa yang sesuai filter.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredStudents.map((s) => {
                                        const d = s.discipline;
                                        return (
                                            <tr key={s.id} className="hover:bg-gray-50/80">
                                                <td className="py-3.5 px-4 font-mono font-semibold text-gray-700">
                                                    {s.nis}
                                                </td>
                                                <td className="py-3.5 px-4 font-bold text-gray-900">
                                                    {s.name}
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <span
                                                        className={`inline-flex items-baseline gap-0.5 font-black text-sm ${
                                                            d.points_left >= 90
                                                                ? 'text-emerald-600'
                                                                : d.points_left >= 75
                                                                ? 'text-blue-600'
                                                                : d.points_left >= 60
                                                                ? 'text-amber-600'
                                                                : 'text-rose-600'
                                                        }`}
                                                    >
                                                        {d.points_left}
                                                        <span className="text-[10px] text-gray-400 font-normal">
                                                            /100
                                                        </span>
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <div className="inline-flex items-center gap-1.5 text-[11px]">
                                                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold">
                                                            Mapel: -{d.deductions.mapel}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 font-semibold">
                                                            Alpa: -{d.deductions.alpha}
                                                        </span>
                                                        <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-800 font-semibold">
                                                            Telat: -{d.deductions.late}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <div className="flex flex-col items-center gap-1">
                                                        {d.sp_label ? (
                                                            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                                                {d.sp_label}
                                                            </span>
                                                        ) : (
                                                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700">
                                                                Aman
                                                            </span>
                                                        )}
                                                        {s.sp_print_status ? (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                                                                Sudah Dicetak ({s.sp_print_status.printed_at})
                                                            </span>
                                                        ) : d.sp_label ? (
                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                                                Belum Dicetak
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 px-4 text-center">
                                                    <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200 font-bold">
                                                        {s.final_predicate || d.suggested_predicate}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 px-4 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDrawerStudent(s)}
                                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                                                    >
                                                        Lihat Alasan ({d.reasons.length})
                                                    </button>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {drawerStudent && (
                <ReasonDrawer
                    open={Boolean(drawerStudent)}
                    onClose={() => setDrawerStudent(null)}
                    studentName={drawerStudent.name}
                    studentNis={drawerStudent.nis}
                    classroomName={classroom?.name}
                    finalPredicate={drawerStudent.final_predicate}
                    discipline={drawerStudent.discipline}
                />
            )}
        </AuthenticatedLayout>
    );
}

