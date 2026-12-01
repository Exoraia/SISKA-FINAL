import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import React, { useEffect, useState } from 'react';

interface ClassroomOption {
    id: number;
    name: string;
}

interface TeacherOption {
    id: number;
    name: string;
}

interface StudentSearchResult {
    id: number;
    nis: string;
    name: string;
    classroom: string;
    recorded: string[]; // ['pagi', 'istirahat']
}

interface LatenessRecord {
    id: number;
    type: 'pagi' | 'istirahat';
    student_id: number;
    nis: string;
    name: string;
    classroom: string;
    duty_teacher_id?: number | null;
    late_minutes: number | null;
    arrival_time: string | null;
    student_total_count?: number;
    notes: string | null;
    time: string;
    by: string;
}

interface DynamicRow {
    tempId: string;
    student: StudentSearchResult | null;
    type: 'pagi' | 'istirahat';
    arrivalTime: string;
    notes: string;
}

interface Props {
    date: {
        value: string;
        label: string;
        is_today: boolean;
        max: string;
    };
    semesterReady: boolean;
    classrooms: ClassroomOption[];
    teachers: TeacherOption[];
    currentTeacherId?: number;
    records: LatenessRecord[];
}

const QUICK_REASONS = ['Macet', 'Bangun kesiangan', 'Ban bocor / Kendaraan', 'Hujan deras', 'Keperluan keluarga'];

function formatTime24Input(raw: string): string {
    const cleaned = raw.replace(/[^\d.:]/g, '').replace(':', '.');
    if (/^\d{4}$/.test(cleaned)) {
        return `${cleaned.slice(0, 2)}.${cleaned.slice(2, 4)}`;
    }
    return cleaned.slice(0, 5);
}

function finalizeTime24Input(raw: string): string {
    const cleaned = formatTime24Input(raw).trim();
    const match = cleaned.match(/^(\d{1,2})\.(\d{2})$/);
    if (!match) return cleaned;
    return `${match[1].padStart(2, '0')}.${match[2]}`;
}

const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES_60 = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const QUICK_TIMES = ['07.05', '07.15', '07.30', '07.45', '08.00', '12.30'];

function Time24Picker({
    value,
    onChange,
    compact = true,
}: {
    value: string;
    onChange: (val: string) => void;
    compact?: boolean;
}) {
    const match = value.match(/^(\d{2})[:.](\d{2})$/);
    const hour = match ? match[1] : '';
    const minute = match ? match[2] : '';

    const handleHourChange = (nextHour: string) => {
        if (!nextHour) {
            onChange('');
            return;
        }
        onChange(`${nextHour}.${minute || '00'}`);
    };

    const handleMinuteChange = (nextMinute: string) => {
        if (!nextMinute) {
            onChange('');
            return;
        }
        onChange(`${hour || '07'}.${nextMinute}`);
    };

    const selectCls = compact
        ? 'bg-transparent border-0 text-xs font-mono font-semibold text-gray-800 py-1.5 pl-1.5 pr-4 focus:outline-none focus:ring-0 cursor-pointer'
        : 'bg-transparent border-0 text-sm font-mono font-semibold text-gray-800 py-2 pl-2.5 pr-5 focus:outline-none focus:ring-0 cursor-pointer';

    return (
        <div
            className={`inline-flex items-center justify-center rounded-xl border border-gray-300 bg-white focus-within:border-amber-500 focus-within:ring-2 focus-within:ring-amber-500/20 shadow-xs ${
                compact ? 'h-[38px] w-full px-1' : 'w-full px-2 py-0.5 bg-gray-50 focus-within:bg-white'
            }`}
        >
            <select
                aria-label="Jam (24 jam)"
                value={hour}
                onChange={(e) => handleHourChange(e.target.value)}
                className={selectCls}
            >
                <option value="">--</option>
                {HOURS_24.map((h) => (
                    <option key={h} value={h}>
                        {h}
                    </option>
                ))}
            </select>
            <span className="font-mono font-bold text-gray-500 px-0.5 select-none">.</span>
            <select
                aria-label="Menit"
                value={minute}
                onChange={(e) => handleMinuteChange(e.target.value)}
                className={selectCls}
            >
                <option value="">--</option>
                {MINUTES_60.map((m) => (
                    <option key={m} value={m}>
                        {m}
                    </option>
                ))}
            </select>
        </div>
    );
}

export default function Keterlambatan({ date, semesterReady, classrooms, teachers = [], currentTeacherId, records }: Props) {
    const { errors, auth } = usePage().props as any;

    // Filter & form header state
    const [selectedDate, setSelectedDate] = useState(date.value);
    const currentTeacherName = teachers.find((t) => t.id === currentTeacherId)?.name || auth?.user?.name || 'Guru Piket';
    const [defaultType, setDefaultType] = useState<'pagi' | 'istirahat'>('pagi');

    // Multi-row table state
    const createNewRow = (student: StudentSearchResult | null = null): DynamicRow => ({
        tempId: 'row-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        student,
        type: defaultType,
        arrivalTime: '',
        notes: '',
    });

    const [rows, setRows] = useState<DynamicRow[]>([createNewRow()]);
    const [activeRowSearchId, setActiveRowSearchId] = useState<string | null>(null);
    const [rowSearchQuery, setRowSearchQuery] = useState('');
    const [rowSearchResults, setRowSearchResults] = useState<StudentSearchResult[]>([]);
    const [rowSearching, setRowSearching] = useState(false);

    const [processing, setProcessing] = useState(false);

    // Modal Edit & Delete
    const [editingRecord, setEditingRecord] = useState<LatenessRecord | null>(null);
    const [deletingRecord, setDeletingRecord] = useState<LatenessRecord | null>(null);
    const [editType, setEditType] = useState<'pagi' | 'istirahat'>('pagi');
    const [editArrivalTime, setEditArrivalTime] = useState<string>('');
    const [editNotes, setEditNotes] = useState('');
    const [editTeacherId, setEditTeacherId] = useState<string>('');

    // Table search & Pagination state (max 5 items per page)
    const [tableSearch, setTableSearch] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 5;

    useEffect(() => {
        setCurrentPage(1);
    }, [date.value, records.length]);

    const filteredRecords = records.filter((r) => {
        if (!tableSearch.trim()) return true;
        const q = tableSearch.toLowerCase();
        return (
            (r.name && r.name.toLowerCase().includes(q)) ||
            (r.nis && r.nis.toLowerCase().includes(q)) ||
            (r.classroom && r.classroom.toLowerCase().includes(q)) ||
            (r.notes && r.notes.toLowerCase().includes(q)) ||
            (r.by && r.by.toLowerCase().includes(q))
        );
    });

    const totalPages = Math.ceil(filteredRecords.length / ITEMS_PER_PAGE) || 1;
    const paginatedRecords = filteredRecords.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    // Inline row live search
    useEffect(() => {
        if (!rowSearchQuery.trim()) {
            setRowSearchResults([]);
            return;
        }

        const timer = setTimeout(() => {
            setRowSearching(true);
            fetch(route('guru.piket.keterlambatan.students', {
                q: rowSearchQuery,
                date: selectedDate,
            }))
                .then((res) => res.json())
                .then((data) => {
                    setRowSearchResults(data.students || []);
                })
                .catch(() => setRowSearchResults([]))
                .finally(() => setRowSearching(false));
        }, 300);

        return () => clearTimeout(timer);
    }, [rowSearchQuery, selectedDate]);

    useEffect(() => {
        setSelectedDate(date.value);
    }, [date.value]);

    useEffect(() => {
        if (window.location.search.includes('date=')) {
            window.history.replaceState({}, '', window.location.pathname);
        }
    }, []);

    const handleDateFilterChange = (newDate: string) => {
        setSelectedDate(newDate);
        router.get(
            route('guru.piket.keterlambatan'),
            { date: newDate },
            {
                preserveState: true,
                preserveScroll: true,
                onSuccess: () => {
                    if (window.history.replaceState) {
                        window.history.replaceState({}, '', route('guru.piket.keterlambatan'));
                    }
                },
            }
        );
    };

    // Tambah baris kosong manual
    const handleAddManualRow = () => {
        setRows((prev) => [...prev, createNewRow()]);
    };

    // Hapus satu baris
    const handleRemoveRow = (tempId: string) => {
        setRows((prev) => {
            const next = prev.filter((r) => r.tempId !== tempId);
            return next.length > 0 ? next : [createNewRow()];
        });
    };

    // Update field pada baris tertentu
    const handleUpdateRow = (tempId: string, updates: Partial<DynamicRow>) => {
        setRows((prev) =>
            prev.map((r) => (r.tempId === tempId ? { ...r, ...updates } : r))
        );
    };

    // Kosongkan seluruh tabel input
    const handleResetRows = () => {
        if (rows.some((r) => r.student !== null || r.notes.trim())) {
            if (!confirm('Apakah Anda yakin ingin mengosongkan seluruh baris input?')) {
                return;
            }
        }
        setRows([createNewRow()]);
    };

    // Submit batch
    const handleSubmitBatch = (e: React.FormEvent) => {
        e.preventDefault();
        const validRows = rows.filter((r) => r.student !== null);

        if (validRows.length === 0) {
            alert('Silakan pilih minimal 1 siswa terlebih dahulu sebelum menyimpan.');
            return;
        }

        router.post(
            route('guru.piket.keterlambatan.store'),
            {
                date: selectedDate,
                duty_teacher_id: currentTeacherId || (auth?.user?.id ?? null),
                entries: validRows.map((r) => ({
                    student_id: r.student!.id,
                    type: r.type,
                    arrival_time: r.arrivalTime.trim() || null,
                    notes: r.notes.trim() || null,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    setRows([createNewRow()]);
                },
            }
        );
    };

    // Modal Update & Delete
    const handleUpdate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingRecord || processing) return;

        router.put(
            route('guru.piket.keterlambatan.update', editingRecord.id),
            {
                type: editType,
                duty_teacher_id: editTeacherId ? parseInt(editTeacherId, 10) : null,
                arrival_time: editArrivalTime.trim() || null,
                notes: editNotes,
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => {
                    setProcessing(false);
                    setEditingRecord(null);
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
            },
        });
    };

    const openEditModal = (rec: LatenessRecord) => {
        setEditingRecord(rec);
        setEditType(rec.type);
        setEditArrivalTime(rec.arrival_time ? rec.arrival_time.replace(':', '.') : '');
        setEditNotes(rec.notes || '');
        setEditTeacherId(rec.duty_teacher_id ? String(rec.duty_teacher_id) : '');
    };

    const validRowCount = rows.filter((r) => r.student !== null).length;
    const morningCount = rows.filter((r) => r.student !== null && r.type === 'pagi').length;
    const recessCount = rows.filter((r) => r.student !== null && r.type === 'istirahat').length;

    return (
        <AuthenticatedLayout header="Guru Piket - Catat Keterlambatan" activeSubRole="guru_piket">
            <Head title="Guru Piket - Catat Keterlambatan" />

            <div className="p-5 lg:p-8 space-y-6">
                {/* Navigation Tabs (gaya Wali Kelas) */}
                <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                    <Link
                        href={route('guru.piket.keterlambatan')}
                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-amber-500 text-white shadow-sm"
                    >
                        <span>Catat Keterlambatan</span>
                    </Link>
                    <Link
                        href={route('guru.piket.rekap')}
                        prefetch="mount"
                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                    >
                        <span>Rekap Terlambat</span>
                    </Link>
                </div>
                {Object.keys(errors).length > 0 && (
                    <div className="px-5 py-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1 animate-fade-in-up">
                        {Object.values(errors).map((err, i) => (
                            <p key={i} className="text-sm font-semibold">{String(err)}</p>
                        ))}
                    </div>
                )}

                {/* ===== CARD FORM UTAMA (MULTI-ROW DINAMIS) ===== */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden animate-fade-in-up">
                    {/* Header Card Form */}
                    <div className="p-6 border-b border-gray-100 bg-slate-50/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h2 className="text-base font-bold text-gray-800">Form Laporan Keterlambatan Siswa</h2>
                            <p className="text-xs text-gray-500 mt-1">
                                Catat siswa yang terlambat masuk sekolah (pagi) atau setelah istirahat (siang). Mendukung penambahan banyak baris tanpa batas.
                            </p>
                        </div>

                        {/* Counter badge */}
                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-200">
                                <span>{validRowCount} Siswa Siap Disimpan</span>
                            </span>
                            {morningCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-amber-100/70 text-amber-800">
                                    {morningCount} Pagi
                                </span>
                            )}
                            {recessCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-orange-100/70 text-orange-800">
                                    {recessCount} Siang
                                </span>
                            )}
                        </div>
                    </div>

                    <form onSubmit={handleSubmitBatch} className="p-6 space-y-6">
                        {/* 1. Pengaturan Header (Tanggal, Guru Piket, Default Jenis) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200/80">
                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                    Tanggal Keterlambatan
                                </label>
                                <input
                                    type="date"
                                    value={selectedDate}
                                    max={date.max}
                                    onChange={(e) => handleDateFilterChange(e.target.value)}
                                    className="w-full h-[44px] rounded-xl border border-gray-300 bg-white text-sm text-gray-800 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 px-3.5 shadow-xs transition-all cursor-pointer font-medium"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                    Guru Piket Bertugas
                                </label>
                                <div className="w-full h-[44px] rounded-xl border border-gray-200 bg-gray-100/90 text-sm font-semibold text-gray-800 px-3.5 flex items-center justify-between shadow-2xs select-none">
                                    <span className="font-bold text-gray-900 truncate">{currentTeacherName}</span>
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-200/80 px-2 py-0.5 rounded-md shrink-0">
                                        Akun Anda
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                                    Jenis Terlambat Bawaan
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setDefaultType('pagi')}
                                        className={`h-[44px] px-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1 ${defaultType === 'pagi'
                                                ? 'bg-amber-100/80 border-amber-400 text-amber-950 shadow-xs'
                                                : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        <span>Terlambat Pagi</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setDefaultType('istirahat')}
                                        className={`h-[44px] px-2 rounded-xl text-xs font-bold border transition-all flex items-center justify-center gap-1 ${defaultType === 'istirahat'
                                                ? 'bg-orange-100/80 border-orange-400 text-orange-950 shadow-xs'
                                                : 'bg-white border-gray-300 text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        <span>Terlambat Siang</span>
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* TABEL DINAMIS MULTI-ROW (Bisa tambah tanpa batas) */}
                        <div className="space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                                    <span>Daftar Siswa Terlambat</span>
                                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                                        {rows.length} Baris
                                    </span>
                                </h3>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={handleAddManualRow}
                                        className="px-3 py-1.5 rounded-xl text-xs font-bold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-300 transition-colors flex items-center gap-1.5"
                                    >
                                        <span>+</span>
                                        <span>Tambah Baris</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={handleResetRows}
                                        className="px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                                    >
                                        Kosongkan
                                    </button>
                                </div>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-2xs min-h-[320px]">
                                <table className="min-w-full text-sm">
                                    <thead>
                                        <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-600 border-b border-gray-200">
                                            <th className="px-3 py-3 text-center w-10">No</th>
                                            <th className="px-4 py-3 text-left min-w-[280px]">Siswa (Nama & Kelas)</th>
                                            <th className="px-3 py-3 text-center min-w-[185px] w-48">Jenis Terlambat</th>
                                            <th className="px-3 py-3 text-center w-32">Jam Telat</th>
                                            <th className="px-4 py-3 text-left min-w-[260px]">Keterangan / Alasan</th>
                                            <th className="px-3 py-3 text-center w-14">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 bg-white">
                                        {rows.map((row, index) => (
                                            <tr key={row.tempId} className="hover:bg-slate-50/70 transition-colors">
                                                <td className="px-3 py-3 text-center text-gray-400 font-bold text-xs">
                                                    {index + 1}.
                                                </td>

                                                {/* Kolom Siswa */}
                                                <td className="px-4 py-3">
                                                    {row.student ? (
                                                        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-amber-50/70 border border-amber-200/90">
                                                            <div className="min-w-0">
                                                                <p className="font-bold text-xs text-gray-900 truncate">
                                                                    {row.student.name}
                                                                </p>
                                                                <p className="text-[11px] text-gray-500">
                                                                    NIS: {row.student.nis} • Kelas <span className="font-semibold text-amber-900">{row.student.classroom}</span>
                                                                </p>
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={() => {
                                                                    handleUpdateRow(row.tempId, { student: null });
                                                                    setActiveRowSearchId(row.tempId);
                                                                    setRowSearchQuery('');
                                                                }}
                                                                className="px-2 py-1 rounded text-[10px] font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 transition-colors"
                                                            >
                                                                Ganti
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="relative">
                                                            <input
                                                                type="search"
                                                                placeholder="Cari siswa untuk baris ini..."
                                                                value={activeRowSearchId === row.tempId ? rowSearchQuery : ''}
                                                                onFocus={() => {
                                                                    setActiveRowSearchId(row.tempId);
                                                                    setRowSearchQuery('');
                                                                }}
                                                                onChange={(e) => {
                                                                    setActiveRowSearchId(row.tempId);
                                                                    setRowSearchQuery(e.target.value);
                                                                }}
                                                                className="w-full h-[38px] rounded-xl border border-gray-300 bg-gray-50 text-xs text-gray-800 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 px-3 shadow-xs"
                                                            />
                                                            {activeRowSearchId === row.tempId && (rowSearchResults.length > 0 || (rowSearchQuery && !rowSearching)) && (
                                                                <div className="absolute left-0 w-full min-w-[280px] top-11 z-30 max-h-56 overflow-y-auto rounded-xl border border-amber-300 bg-white shadow-xl divide-y divide-gray-100">
                                                                    {rowSearchResults.length === 0 ? (
                                                                        <p className="p-3 text-xs text-gray-500 text-center">Siswa tidak ditemukan.</p>
                                                                    ) : (
                                                                        rowSearchResults.map((s) => (
                                                                            <div
                                                                                key={s.id}
                                                                                onClick={() => {
                                                                                    handleUpdateRow(row.tempId, { student: s });
                                                                                    setActiveRowSearchId(null);
                                                                                    setRowSearchQuery('');
                                                                                }}
                                                                                className="p-2.5 hover:bg-amber-50 cursor-pointer flex items-center justify-between text-xs"
                                                                            >
                                                                                <span className="font-semibold text-gray-800">
                                                                                    {s.name} <span className="text-[11px] text-gray-500">({s.classroom})</span>
                                                                                </span>
                                                                                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-600 text-white">
                                                                                    Pilih
                                                                                </span>
                                                                            </div>
                                                                        ))
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Kolom Jenis Keterlambatan */}
                                                <td className="px-3 py-3 min-w-[185px]">
                                                    <select
                                                        value={row.type}
                                                        onChange={(e) => handleUpdateRow(row.tempId, { type: e.target.value as 'pagi' | 'istirahat' })}
                                                        className={`w-full h-[38px] rounded-xl text-xs font-bold border px-3 shadow-2xs transition-colors whitespace-nowrap ${row.type === 'pagi'
                                                                ? 'bg-amber-50/90 border-amber-300 text-amber-950 focus:border-amber-500'
                                                                : 'bg-orange-50/90 border-orange-300 text-orange-950 focus:border-orange-500'
                                                            }`}
                                                    >
                                                        <option value="pagi">Terlambat Pagi</option>
                                                        <option value="istirahat">Terlambat Siang</option>
                                                    </select>
                                                </td>

                                                {/* Kolom Jam Telat (Opsional, Format 24 Jam + Dropdown) */}
                                                <td className="px-3 py-3">
                                                    <Time24Picker
                                                        value={row.arrivalTime}
                                                        onChange={(val) => handleUpdateRow(row.tempId, { arrivalTime: val })}
                                                    />
                                                </td>

                                                {/* Kolom Keterangan / Alasan */}
                                                <td className="px-4 py-3 space-y-1.5">
                                                    <input
                                                        type="text"
                                                        maxLength={255}
                                                        value={row.notes}
                                                        onChange={(e) => handleUpdateRow(row.tempId, { notes: e.target.value })}
                                                        placeholder="Alasan (macet, kesiangan, ban bocor, dll)..."
                                                        className="w-full h-[38px] rounded-xl border border-gray-300 bg-white text-xs text-gray-800 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 px-3 shadow-xs"
                                                    />
                                                    {/* Quick reason suggestions */}
                                                    <div className="flex items-center gap-1 flex-wrap">
                                                        {QUICK_REASONS.map((reason) => (
                                                            <button
                                                                key={reason}
                                                                type="button"
                                                                onClick={() => handleUpdateRow(row.tempId, { notes: reason })}
                                                                className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                                                            >
                                                                {reason}
                                                            </button>
                                                        ))}
                                                    </div>
                                                </td>

                                                {/* Kolom Aksi Hapus Baris */}
                                                <td className="px-3 py-3 text-center">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveRow(row.tempId)}
                                                        title="Hapus baris ini"
                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors mx-auto"
                                                    >
                                                        Hapus
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* Submit Action Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-end gap-4 pt-3 border-t border-gray-100">
                            <button
                                type="submit"
                                disabled={validRowCount === 0 || processing}
                                className="px-8 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 inline-flex items-center justify-center gap-2 shadow-sm"
                                style={{
                                    background: validRowCount > 0 ? 'linear-gradient(135deg, #d97706, #b45309)' : '#cbd5e1',
                                }}
                            >
                                {processing ? (
                                    <span>Menyimpan Masal…</span>
                                ) : (
                                    <span>Simpan Keterlambatan ({validRowCount} Siswa)</span>
                                )}
                            </button>
                        </div>
                    </form>
                </div>

                {/* ===== TABEL RIWAYAT KETERLAMBATAN TERSIMPAN ===== */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm animate-fade-in-up p-6 space-y-4">
                    {/* Header Tabel & Fitur Pencarian */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-gray-100">
                        <div>
                            <div className="flex items-center gap-2">
                                <h2 className="text-base font-bold text-gray-800">
                                    Daftar Riwayat Keterlambatan Tersimpan
                                </h2>
                                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200">
                                    {filteredRecords.length}
                                </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                                Rekapitulasi pencatatan tanggal <span className="font-semibold text-gray-800">{date.label}</span>
                            </p>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="relative w-full sm:w-64">
                                <input
                                    type="search"
                                    value={tableSearch}
                                    onChange={(e) => {
                                        setTableSearch(e.target.value);
                                        setCurrentPage(1);
                                    }}
                                    placeholder="Cari nama, NIS, kelas..."
                                    className="w-full h-[40px] rounded-xl border border-gray-300 bg-gray-50 text-xs text-gray-800 pl-9 pr-3 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                                />
                                <svg className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" />
                                </svg>
                            </div>
                        </div>
                    </div>

                    {/* Table Records */}
                    <div className="overflow-x-auto rounded-xl border border-gray-200 shadow-2xs">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-gray-200">
                                    <th className="px-4 py-3 text-center w-12">No</th>
                                    <th className="px-4 py-3 text-center w-24">Waktu</th>
                                    <th className="px-4 py-3 text-left w-32">NIS</th>
                                    <th className="px-4 py-3 text-left min-w-[180px]">Nama Siswa</th>
                                    <th className="px-4 py-3 text-left w-24">Kelas</th>
                                    <th className="px-4 py-3 text-center w-36">Jenis Terlambat</th>
                                    <th className="px-4 py-3 text-center w-28">Jam Telat</th>
                                    <th className="px-4 py-3 text-center w-24">Total Telat</th>
                                    <th className="px-4 py-3 text-left min-w-[200px]">Keterangan</th>
                                    <th className="px-4 py-3 text-left min-w-[150px]">Guru Pelapor</th>
                                    <th className="px-4 py-3 text-center w-28">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 bg-white">
                                {paginatedRecords.length === 0 ? (
                                    <tr>
                                        <td colSpan={11} className="px-4 py-12 text-center text-gray-400 text-sm">
                                            {tableSearch.trim()
                                                ? 'Tidak ada siswa yang cocok dengan kata kunci pencarian.'
                                                : 'Belum ada pencatatan keterlambatan untuk tanggal ini.'}
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedRecords.map((rec, index) => (
                                        <tr key={rec.id} className="hover:bg-amber-50/30 transition-colors">
                                            <td className="px-4 py-3 text-center text-gray-400 font-medium">
                                                {(currentPage - 1) * ITEMS_PER_PAGE + index + 1}.
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono text-xs font-bold text-gray-600">
                                                {rec.time}
                                            </td>
                                            <td className="px-4 py-3 text-gray-500 tabular-nums">{rec.nis}</td>
                                            <td className="px-4 py-3 font-semibold text-gray-800">{rec.name}</td>
                                            <td className="px-4 py-3 text-gray-600 font-medium">{rec.classroom}</td>
                                            <td className="px-4 py-3 text-center">
                                                {rec.type === 'pagi' ? (
                                                    <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                        Pagi
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-orange-50 text-orange-800 border border-orange-200">
                                                        Siang
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-center font-mono text-gray-700 font-semibold">
                                                {rec.arrival_time ? rec.arrival_time.replace(':', '.') : (rec.late_minutes ? `${rec.late_minutes} mnt` : '-')}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                    {rec.student_total_count ?? 1}×
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-gray-600">{rec.notes || '-'}</td>
                                            <td className="px-4 py-3 text-gray-700 font-medium text-xs">
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                                                    {rec.by || '-'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(rec)}
                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors"
                                                    >
                                                        Ubah
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingRecord(rec)}
                                                        className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
                                                    >
                                                        Hapus
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    {totalPages > 1 && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                            <p className="text-xs text-gray-500 font-medium">
                                Menampilkan <span className="font-bold text-gray-800">{(currentPage - 1) * ITEMS_PER_PAGE + 1}</span> - <span className="font-bold text-gray-800">{Math.min(currentPage * ITEMS_PER_PAGE, filteredRecords.length)}</span> dari <span className="font-bold text-gray-800">{filteredRecords.length}</span> data
                            </p>

                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    disabled={currentPage === 1}
                                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                    ← Sebelumnya
                                </button>

                                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                                    <button
                                        key={pageNum}
                                        type="button"
                                        onClick={() => setCurrentPage(pageNum)}
                                        className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${currentPage === pageNum
                                                ? 'bg-amber-600 text-white shadow-xs'
                                                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                            }`}
                                    >
                                        {pageNum}
                                    </button>
                                ))}

                                <button
                                    type="button"
                                    disabled={currentPage === totalPages}
                                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                                >
                                    Selanjutnya →
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ===== MODAL EDIT ===== */}
            {editingRecord && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl animate-fade-in-up">
                        <h3 className="text-lg font-bold text-gray-800">Ubah Catatan Keterlambatan</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{editingRecord.name} • Kelas {editingRecord.classroom}</p>

                        <form onSubmit={handleUpdate} className="mt-4 space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Guru Pelapor</label>
                                <div className="w-full rounded-xl border border-gray-200 bg-gray-100/90 text-sm font-semibold text-gray-800 py-2.5 px-3.5 shadow-2xs select-none flex items-center justify-between">
                                    <span className="font-bold text-gray-900">{editingRecord.by || 'Guru Piket'}</span>
                                    <span className="text-[10px] font-bold text-slate-500 bg-slate-200/80 px-2 py-0.5 rounded-md">
                                        Pencatat
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Jenis Keterlambatan</label>
                                <select
                                    value={editType}
                                    onChange={(e) => setEditType(e.target.value as 'pagi' | 'istirahat')}
                                    className="w-full rounded-xl border border-gray-300 bg-gray-50 text-sm text-gray-800 py-2.5 px-3.5 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                                >
                                    <option value="pagi">Terlambat Pagi (Jam Masuk)</option>
                                    <option value="istirahat">Terlambat Siang (Setelah Istirahat)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Jam Telat — Format 24 Jam (Contoh: 07.58 / 13.15)</label>
                                <Time24Picker
                                    value={editArrivalTime}
                                    onChange={setEditArrivalTime}
                                    compact={false}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-600 mb-1">Keterangan / Alasan</label>
                                <input
                                    type="text"
                                    maxLength={255}
                                    value={editNotes}
                                    onChange={(e) => setEditNotes(e.target.value)}
                                    placeholder="Keterangan atau alasan terlambat..."
                                    className="w-full rounded-xl border border-gray-300 bg-gray-50 text-sm text-gray-800 py-2.5 px-3.5 shadow-xs focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 transition-all"
                                />
                            </div>

                            <div className="flex justify-end gap-3 pt-3">
                                <button
                                    type="button"
                                    onClick={() => setEditingRecord(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700"
                                >
                                    {processing ? 'Memperbarui…' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ===== MODAL HAPUS ===== */}
            {deletingRecord && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl animate-fade-in-up">
                        <h3 className="text-lg font-bold text-gray-800">Hapus Pencatatan?</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Catatan keterlambatan <span className="font-semibold text-gray-800">{deletingRecord.name}</span> akan dihapus dari sistem.
                        </p>

                        <div className="flex justify-end gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => setDeletingRecord(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={processing}
                                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700"
                            >
                                {processing ? 'Menghapus…' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
