import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

interface ClassroomOption {
    id: number;
    name: string;
}

interface LatenessRecordItem {
    id: number;
    student_id?: number;
    date: string;
    date_label: string;
    type: 'pagi' | 'istirahat';
    nis: string;
    name: string;
    classroom: string;
    late_minutes: number | null;
    arrival_time: string | null;
    student_total_count?: number;
    notes: string | null;
    time: string;
    by: string;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));

function SimpleTime24({ value, onChange }: { value: string; onChange: (val: string) => void }) {
    const match = value.match(/^(\d{2})[:.](\d{2})$/);
    const hour = match ? match[1] : '';
    const minute = match ? match[2] : '';

    return (
        <div className="inline-flex items-center justify-center rounded-xl border border-gray-300 bg-gray-50 focus-within:bg-white focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/20 w-full px-2 py-0.5 shadow-xs">
            <select
                aria-label="Jam (24 jam)"
                value={hour}
                onChange={(e) => onChange(e.target.value ? `${e.target.value}.${minute || '00'}` : '')}
                className="bg-transparent border-0 text-sm font-mono font-semibold text-gray-800 py-2 pl-2.5 pr-5 focus:outline-none focus:ring-0 cursor-pointer"
            >
                <option value="">--</option>
                {HOURS_24.map((h) => (
                    <option key={h} value={h}>{h}</option>
                ))}
            </select>
            <span className="font-mono font-bold text-gray-500 px-0.5 select-none">.</span>
            <select
                aria-label="Menit"
                value={minute}
                onChange={(e) => onChange(e.target.value ? `${hour || '07'}.${e.target.value}` : '')}
                className="bg-transparent border-0 text-sm font-mono font-semibold text-gray-800 py-2 pl-2.5 pr-5 focus:outline-none focus:ring-0 cursor-pointer"
            >
                <option value="">--</option>
                {MINUTES_60.map((m) => (
                    <option key={m} value={m}>{m}</option>
                ))}
            </select>
        </div>
    );
}

interface StudentRecapItem {
    id: number;
    nis: string;
    name: string;
    classroom: string;
    pagi: number;
    siang: number;
    total: number;
    total_minutes: number;
    last_date: string;
    last_arrival_time?: string | null;
    history: LatenessRecordItem[];
}

interface ClassRecapItem {
    id: number;
    name: string;
    pagi: number;
    siang: number;
    total: number;
    students: number;
}

interface TrendItem {
    date: string;
    label: string;
    pagi: number;
    siang: number;
}

interface Props {
    filters: {
        range: string;
        type: string;
        classroom_id: number | null;
        q: string;
        start_date: string | null;
        end_date: string | null;
    };
    periodLabel: string;
    classrooms: ClassroomOption[];
    stats: {
        total: number;
        pagi: number;
        siang: number;
        unique_students: number;
        avg_minutes: number | null;
        days: number;
    };
    trend: TrendItem[];
    studentRecap: StudentRecapItem[];
    classRecap: ClassRecapItem[];
    canManage?: boolean;
    records: LatenessRecordItem[];
}

export default function Rekap({
    filters,
    periodLabel,
    classrooms,
    stats,
    trend,
    studentRecap,
    classRecap,
    canManage = false,
    records,
}: Props) {
    const { auth } = usePage().props as any;
    const roleData = auth?.user?.role_data;
    const canRecordLateness = roleData?.main === 'admin' || (Array.isArray(roleData?.sub) && roleData.sub.includes('guru_piket'));

    const [range, setRange] = useState(filters.range);
    const [type, setType] = useState(filters.type);
    const [classroomId, setClassroomId] = useState<string>(filters.classroom_id ? String(filters.classroom_id) : '');
    const [searchQuery, setSearchQuery] = useState(filters.q);
    const [startDate, setStartDate] = useState(filters.start_date || '');
    const [endDate, setEndDate] = useState(filters.end_date || '');
    const [activeTab, setActiveTab] = useState<'siswa' | 'kelas' | 'detail'>('siswa');
    const [detailStudent, setDetailStudent] = useState<StudentRecapItem | null>(null);
    const [editingRecord, setEditingRecord] = useState<LatenessRecordItem | null>(null);
    const [editType, setEditType] = useState<'pagi' | 'istirahat'>('pagi');
    const [editArrivalTime, setEditArrivalTime] = useState('');
    const [editNotes, setEditNotes] = useState('');
    const [deletingRecord, setDeletingRecord] = useState<LatenessRecordItem | null>(null);
    const [processing, setProcessing] = useState(false);

    const openEditModal = (rec: LatenessRecordItem) => {
        setEditingRecord(rec);
        setEditType(rec.type);
        setEditArrivalTime(rec.arrival_time ? rec.arrival_time.replace(':', '.') : '');
        setEditNotes(rec.notes || '');
    };

    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRecord || processing) return;

        router.put(
            route('guru.piket.keterlambatan.update', editingRecord.id),
            {
                type: editType,
                arrival_time: editArrivalTime.trim() || null,
                notes: editNotes,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    setEditingRecord(null);
                    setDetailStudent(null);
                },
            }
        );
    };

    const handleDelete = () => {
        if (!deletingRecord || processing) return;

        router.delete(route('guru.piket.keterlambatan.destroy', deletingRecord.id), {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                setDeletingRecord(null);
                setDetailStudent(null);
            },
        });
    };

    const handleFilterSubmit = (newRange?: string) => {
        const targetRange = newRange ?? range;
        router.get(
            route('guru.piket.rekap'),
            {
                range: targetRange,
                type,
                classroom_id: classroomId,
                q: searchQuery,
                start_date: targetRange === 'custom' ? startDate : '',
                end_date: targetRange === 'custom' ? endDate : '',
            },
            { preserveState: true }
        );
    };

    const handleRangeTab = (key: string) => {
        setRange(key);
        handleFilterSubmit(key);
    };

    return (
        <AuthenticatedLayout header={canRecordLateness ? 'Guru Piket - Rekap Terlambat' : 'Rekap Terlambat'} activeSubRole={canRecordLateness ? 'guru_piket' : null}>
            <Head title="Rekap Keterlambatan - Siswa Terlambat" />

            <div className="p-5 lg:p-8 space-y-6">
                {canRecordLateness && (
                    <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                        <Link
                            href={route('guru.piket.keterlambatan')}
                            prefetch="mount"
                            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                        >
                            <span>Catat Keterlambatan</span>
                        </Link>
                        <Link
                            href={route('guru.piket.rekap')}
                            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-amber-500 text-white shadow-sm"
                        >
                            <span>Rekap Terlambat</span>
                        </Link>
                    </div>
                )}

                {/* ===== HEADER HALAMAN ===== */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-white border border-gray-100 shadow-sm animate-fade-in-up">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-xl font-bold text-gray-800">Rekap Keterlambatan Siswa</h1>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                                {periodLabel}
                            </span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">Pantau frekuensi dan rekapitulasi siswa terlambat per periode.</p>
                    </div>
                </div>

                {/* ===== FILTER BAR ===== */}
                <div className="p-5 rounded-2xl bg-white border border-gray-100 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-gray-500 mr-1">Periode:</span>
                            {[
                                { key: 'month', label: 'Bulan Ini' },
                                { key: 'today', label: 'Hari Ini' },
                                { key: 'week', label: 'Minggu Ini' },
                                { key: 'all', label: 'Semua' },
                                { key: 'custom', label: 'Rentang Kustom' },
                            ].map((tab) => (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => handleRangeTab(tab.key)}
                                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                                        range === tab.key
                                            ? 'bg-amber-600 text-white shadow-xs'
                                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {range === 'custom' && (
                        <div className="flex flex-wrap items-center gap-3 bg-amber-50/50 p-3 rounded-xl border border-amber-200/60">
                            <span className="text-xs font-bold text-amber-900">Dari:</span>
                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="rounded-xl border border-gray-300 bg-gray-100/90 text-xs py-2 px-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all text-gray-800"
                            />
                            <span className="text-xs font-bold text-amber-900">Sampai:</span>
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="rounded-xl border border-gray-300 bg-gray-100/90 text-xs py-2 px-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all text-gray-800"
                            />
                            <button
                                type="button"
                                onClick={() => handleFilterSubmit()}
                                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-xs transition-colors"
                            >
                                Terapkan
                            </button>
                        </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                            <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Jenis Keterlambatan</label>
                            <select
                                value={type}
                                onChange={(e) => {
                                    setType(e.target.value);
                                    setTimeout(() => handleFilterSubmit(), 0);
                                }}
                                className="w-full rounded-xl border border-gray-300 bg-gray-100/90 text-xs py-2 px-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all text-gray-800"
                            >
                                <option value="all">Semua Jenis (Pagi & Siang)</option>
                                <option value="pagi">Terlambat Pagi Saja</option>
                                <option value="istirahat">Terlambat Siang Saja</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Filter Kelas</label>
                            <select
                                value={classroomId}
                                onChange={(e) => {
                                    setClassroomId(e.target.value);
                                    setTimeout(() => handleFilterSubmit(), 0);
                                }}
                                className="w-full rounded-xl border border-gray-300 bg-gray-100/90 text-xs py-2 px-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all text-gray-800"
                            >
                                <option value="">Semua Kelas</option>
                                {classrooms.map((c) => (
                                    <option key={c.id} value={c.id}>Kelas {c.name}</option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">Cari Nama / NIS</label>
                            <div className="flex gap-2">
                                <input
                                    type="search"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && handleFilterSubmit()}
                                    placeholder="Cari..."
                                    className="w-full rounded-xl border border-gray-300 bg-gray-100/90 text-xs py-2 px-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all text-gray-800"
                                />
                                <button
                                    type="button"
                                    onClick={() => handleFilterSubmit()}
                                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                                >
                                    Cari
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ===== TAB REKAP ===== */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
                    <div className="border-b border-gray-100 flex items-center px-6 pt-4 gap-4">
                        <button
                            type="button"
                            onClick={() => setActiveTab('siswa')}
                            className={`pb-3 text-xs font-bold border-b-2 transition-all ${
                                activeTab === 'siswa'
                                    ? 'border-amber-600 text-amber-700'
                                    : 'border-transparent text-gray-400 hover:text-gray-600'
                            }`}
                        >
                            Rekap per Siswa ({studentRecap.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('kelas')}
                            className={`pb-3 text-xs font-bold border-b-2 transition-all ${
                                activeTab === 'kelas'
                                    ? 'border-amber-600 text-amber-700'
                                    : 'border-transparent text-gray-400 hover:text-gray-600'
                            }`}
                        >
                            Rekap per Kelas ({classRecap.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('detail')}
                            className={`pb-3 text-xs font-bold border-b-2 transition-all ${
                                activeTab === 'detail'
                                    ? 'border-amber-600 text-amber-700'
                                    : 'border-transparent text-gray-400 hover:text-gray-600'
                            }`}
                        >
                            Semua Riwayat ({records.length})
                        </button>
                    </div>

                    <div className="p-6">
                        {/* TAB 1: PER SISWA */}
                        {activeTab === 'siswa' && (
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                                            <th className="px-4 py-3 text-center w-12">No</th>
                                            <th className="px-4 py-3 text-left w-32">NIS</th>
                                            <th className="px-4 py-3 text-left">Nama Siswa</th>
                                            <th className="px-4 py-3 text-left w-28">Kelas</th>
                                            <th className="px-4 py-3 text-center w-24">Terlambat Pagi</th>
                                            <th className="px-4 py-3 text-center w-24">Terlambat Siang</th>
                                            <th className="px-4 py-3 text-center w-24">Total Kali</th>
                                            <th className="px-4 py-3 text-center w-36">Terakhir Terlambat</th>
                                            <th className="px-4 py-3 text-center w-28">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {studentRecap.length === 0 && (
                                            <tr>
                                                <td colSpan={9} className="px-4 py-8 text-center text-gray-400">
                                                    Tidak ada data keterlambatan siswa untuk filter ini.
                                                </td>
                                            </tr>
                                        )}
                                        {studentRecap.map((s, index) => (
                                            <tr key={s.id} className="hover:bg-slate-50/60">
                                                <td className="px-4 py-3 text-center text-gray-400 font-medium">{index + 1}.</td>
                                                <td className="px-4 py-3 text-gray-500 tabular-nums">{s.nis}</td>
                                                <td className="px-4 py-3 font-semibold text-gray-800">{s.name}</td>
                                                <td className="px-4 py-3 text-gray-600 font-medium">{s.classroom}</td>
                                                <td className="px-4 py-3 text-center font-bold text-amber-700">{s.pagi}</td>
                                                <td className="px-4 py-3 text-center font-bold text-orange-700">{s.siang}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-extrabold bg-rose-50 text-rose-700 border border-rose-200">
                                                        {s.total}× Telat
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-center text-gray-600 text-xs">
                                                    {s.last_date}{s.last_arrival_time ? ` (${s.last_arrival_time.replace(':', '.')})` : ''}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDetailStudent(s)}
                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                                                    >
                                                        Riwayat
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* TAB 2: PER KELAS */}
                        {activeTab === 'kelas' && (
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                                            <th className="px-4 py-3 text-center w-12">No</th>
                                            <th className="px-4 py-3 text-left">Nama Kelas</th>
                                            <th className="px-4 py-3 text-center w-32">Jumlah Siswa Terlambat</th>
                                            <th className="px-4 py-3 text-center w-32">Frekuensi Pagi</th>
                                            <th className="px-4 py-3 text-center w-32">Frekuensi Siang</th>
                                            <th className="px-4 py-3 text-center w-32">Total Terlambat</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {classRecap.length === 0 && (
                                            <tr>
                                                <td colSpan={6} className="px-4 py-8 text-center text-gray-400">
                                                    Tidak ada data kelas untuk filter ini.
                                                </td>
                                            </tr>
                                        )}
                                        {classRecap.map((c, index) => (
                                            <tr key={c.id} className="hover:bg-slate-50/60">
                                                <td className="px-4 py-3 text-center text-gray-400 font-medium">{index + 1}.</td>
                                                <td className="px-4 py-3 font-bold text-gray-800">Kelas {c.name}</td>
                                                <td className="px-4 py-3 text-center font-semibold text-gray-700">{c.students} siswa</td>
                                                <td className="px-4 py-3 text-center font-bold text-amber-700">{c.pagi}</td>
                                                <td className="px-4 py-3 text-center font-bold text-orange-700">{c.siang}</td>
                                                <td className="px-4 py-3 text-center font-black text-amber-900">{c.total} kali</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {/* TAB 3: DETAIL RIWAYAT */}
                        {activeTab === 'detail' && (
                            <div className="overflow-x-auto">
                                <table className="min-w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                                            <th className="px-4 py-3 text-center w-12">No</th>
                                            <th className="px-4 py-3 text-left w-36">Tanggal</th>
                                            <th className="px-4 py-3 text-left w-28">NIS</th>
                                            <th className="px-4 py-3 text-left min-w-[180px]">Nama Siswa</th>
                                            <th className="px-4 py-3 text-left w-24">Kelas</th>
                                            <th className="px-4 py-3 text-center w-36">Jenis Keterlambatan</th>
                                            <th className="px-4 py-3 text-center w-24">Jam Telat</th>
                                            <th className="px-4 py-3 text-center w-24">Total Telat</th>
                                            <th className="px-4 py-3 text-left min-w-[180px]">Keterangan</th>
                                            <th className="px-4 py-3 text-left w-32">Pencatat</th>
                                            {canManage && <th className="px-4 py-3 text-center w-28">Aksi</th>}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {records.length === 0 && (
                                            <tr>
                                                <td colSpan={canManage ? 11 : 10} className="px-4 py-8 text-center text-gray-400">
                                                    Belum ada catatan keterlambatan untuk filter ini.
                                                </td>
                                            </tr>
                                        )}
                                        {records.map((r, index) => (
                                            <tr key={r.id} className="hover:bg-slate-50/60">
                                                <td className="px-4 py-3 text-center text-gray-400 font-medium">{index + 1}.</td>
                                                <td className="px-4 py-3 font-medium text-gray-800">{r.date_label} ({r.time})</td>
                                                <td className="px-4 py-3 text-gray-500 tabular-nums">{r.nis}</td>
                                                <td className="px-4 py-3 font-semibold text-gray-800">{r.name}</td>
                                                <td className="px-4 py-3 text-gray-600 font-medium">{r.classroom}</td>
                                                <td className="px-4 py-3 text-center">
                                                    {r.type === 'pagi' ? (
                                                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                            Pagi
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                                                            Siang
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-center font-mono font-semibold text-gray-700">
                                                    {r.arrival_time ? r.arrival_time.replace(':', '.') : (r.late_minutes ? `${r.late_minutes} mnt` : '-')}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                        {r.student_total_count ?? 1}×
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-gray-600">{r.notes || '-'}</td>
                                                <td className="px-4 py-3 text-gray-500 text-xs">{r.by}</td>
                                                {canManage && (
                                                    <td className="px-4 py-3 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(r)}
                                                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors cursor-pointer"
                                                            >
                                                                Ubah
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setDeletingRecord(r)}
                                                                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors cursor-pointer"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ===== MODAL RIWAYAT PER SISWA ===== */}
            {detailStudent && (
                <div className="fixed inset-0 z-[55] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up">
                        <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-3">
                            <div>
                                <h3 className="text-base font-bold text-gray-800">
                                    Riwayat Terlambat: {detailStudent.name}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    NIS {detailStudent.nis} • Kelas {detailStudent.classroom} • Total{' '}
                                    <span className="font-bold text-rose-700">{detailStudent.total}× Telat</span> (Pagi {detailStudent.pagi}×, Siang {detailStudent.siang}×)
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setDetailStudent(null)}
                                className="w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-600 flex items-center justify-center text-sm font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-5 max-h-[65vh] overflow-y-auto">
                            <table className="min-w-full text-xs">
                                <thead>
                                    <tr className="bg-slate-50 text-[11px] font-bold uppercase text-slate-500 border-b border-gray-200">
                                        <th className="px-3 py-2 text-left">Tanggal</th>
                                        <th className="px-3 py-2 text-center">Jenis</th>
                                        <th className="px-3 py-2 text-center">Jam Telat</th>
                                        <th className="px-3 py-2 text-left">Keterangan</th>
                                        {canManage && <th className="px-3 py-2 text-center">Aksi</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-100">
                                    {detailStudent.history.map((h) => (
                                        <tr key={h.id} className="hover:bg-slate-50/70">
                                            <td className="px-3 py-2.5 text-gray-700 whitespace-nowrap">{h.date_label}</td>
                                            <td className="px-3 py-2.5 text-center">
                                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                                    h.type === 'pagi'
                                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                        : 'bg-orange-50 text-orange-800 border-orange-200'
                                                }`}>
                                                    {h.type === 'pagi' ? 'Pagi' : 'Siang'}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-center font-mono font-semibold text-gray-700">
                                                {h.arrival_time ? h.arrival_time.replace(':', '.') : (h.late_minutes ? `${h.late_minutes} mnt` : '-')}
                                            </td>
                                            <td className="px-3 py-2.5 text-gray-600">{h.notes || '-'}</td>
                                            {canManage && (
                                                <td className="px-3 py-2.5 text-center">
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(h)}
                                                            className="px-2 py-1 rounded-lg text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 cursor-pointer"
                                                        >
                                                            Ubah
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeletingRecord(h)}
                                                            className="px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 cursor-pointer"
                                                        >
                                                            Hapus
                                                        </button>
                                                    </div>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ===== MODAL EDIT KETERLAMBATAN ===== */}
            {editingRecord && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl animate-fade-in-up">
                        <h3 className="text-lg font-bold text-gray-800">Ubah Catatan Keterlambatan</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{editingRecord.name} • Kelas {editingRecord.classroom}</p>

                        <form onSubmit={handleUpdate} className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Jenis Keterlambatan</label>
                                <select
                                    value={editType}
                                    onChange={(e) => setEditType(e.target.value as 'pagi' | 'istirahat')}
                                    className="w-full rounded-xl border border-gray-300 bg-gray-50 text-sm text-gray-800 py-2.5 px-3.5 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                                >
                                    <option value="pagi">Terlambat Pagi (Jam Masuk)</option>
                                    <option value="istirahat">Terlambat Siang (Setelah Istirahat)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Jam Telat (Format 24 Jam)</label>
                                <SimpleTime24 value={editArrivalTime} onChange={setEditArrivalTime} />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Keterangan / Alasan</label>
                                <input
                                    type="text"
                                    maxLength={255}
                                    value={editNotes}
                                    onChange={(e) => setEditNotes(e.target.value)}
                                    placeholder="Keterangan atau alasan terlambat..."
                                    className="w-full rounded-xl border border-gray-300 bg-gray-50 text-sm text-gray-800 py-2.5 px-3.5 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                                />
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setEditingRecord(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===== MODAL KONFIRMASI HAPUS ===== */}
            {deletingRecord && (
                <div className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl space-y-4 animate-fade-in-up">
                        <h3 className="text-base font-bold text-gray-900">Hapus Catatan Keterlambatan?</h3>
                        <p className="text-xs text-gray-600">
                            Catatan keterlambatan <b>{deletingRecord.name}</b> ({deletingRecord.date_label}) akan dihapus dari sistem.
                        </p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeletingRecord(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 cursor-pointer"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={processing}
                                onClick={handleDelete}
                                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                            >
                                {processing ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
