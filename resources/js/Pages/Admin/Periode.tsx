import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import React, { useEffect, useState } from 'react';

// ───────────────────────────── Types ─────────────────────────────

interface SemesterItem {
    id: number;
    name: string;
    semester_number: number;
    is_active: boolean;
    assignments_count?: number;
}

interface AcademicYearItem {
    id: number;
    name: string;
    cohorts: string[];
    start_date: string | null;
    end_date: string | null;
    start_date_formatted: string;
    end_date_formatted: string;
    is_active: boolean;
    created_at_formatted: string;
    created_at_diff: string;
    stats: {
        students_count: number;
        classrooms_count: number;
        teachers_count: number;
        semesters_count: number;
    };
    semesters: SemesterItem[];
}

interface Props {
    academic_years: AcademicYearItem[];
    active_year: AcademicYearItem | null;
    previous_years: { id: number; name: string }[];
}

// ───────────────────────────── Component ─────────────────────────────

export default function Periode({ academic_years = [], active_year, previous_years = [] }: Props) {
    const { errors } = usePage().props as any;

    // Modal states
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState<AcademicYearItem | null>(null);
    const [showSetActiveModal, setShowSetActiveModal] = useState<AcademicYearItem | null>(null);
    const [showSetSemesterModal, setShowSetSemesterModal] = useState<{
        semester: SemesterItem;
        academicYear: AcademicYearItem;
    } | null>(null);
    const [copyAssignments, setCopyAssignments] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showCreateModal) setShowCreateModal(false);
                if (showDeleteModal) setShowDeleteModal(null);
                if (showSetActiveModal) setShowSetActiveModal(null);
                if (showSetSemesterModal) setShowSetSemesterModal(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showCreateModal, showDeleteModal, showSetActiveModal, showSetSemesterModal]);

    // Form state
    const [form, setForm] = useState({
        name: '',
        start_date: '',
        end_date: '',
        cohort_1: '',
        cohort_2: '',
        cohort_3: '',
        import_source: 'clone_previous', // 'none' | 'clone_previous' | 'upload_file'
        source_academic_year_id: previous_years[0]?.id ? String(previous_years[0].id) : '',
        clone_classrooms: true,
        clone_teachers: true,
        clone_students_mode: 'promote', // 'promote' | 'same' | 'none'
        new_students_file: null as File | null,
        has_new_teachers: false,
        new_teachers_file: null as File | null,
        file: null as File | null,
        set_as_active: false,
    });

    const resetForm = () => {
        setForm({
            name: '',
            start_date: '',
            end_date: '',
            cohort_1: '',
            cohort_2: '',
            cohort_3: '',
            import_source: previous_years.length > 0 ? 'clone_previous' : 'none',
            source_academic_year_id: previous_years[0]?.id ? String(previous_years[0].id) : '',
            clone_classrooms: true,
            clone_teachers: true,
            clone_students_mode: 'promote',
            new_students_file: null,
            has_new_teachers: false,
            new_teachers_file: null,
            file: null,
            set_as_active: false,
        });
    };

    // Auto calculate name when dates change
    const handleStartDateChange = (val: string) => {
        setForm((prev) => {
            const next = { ...prev, start_date: val };
            if (val) {
                const year = parseInt(val.split('-')[0], 10);
                if (!isNaN(year)) {
                    if (!prev.name) next.name = `${year}/${year + 1}`;
                    if (!prev.end_date) next.end_date = `${year + 1}-06-30`;
                    if (!prev.cohort_1) next.cohort_1 = String(year);
                    if (!prev.cohort_2) next.cohort_2 = String(year - 1);
                    if (!prev.cohort_3) next.cohort_3 = String(year - 2);
                }
            }
            return next;
        });
    };

    const handleCreateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        const formData = new FormData();
        formData.append('name', form.name);
        formData.append('start_date', form.start_date);
        formData.append('end_date', form.end_date);
        formData.append('cohort_1', form.cohort_1);
        formData.append('cohort_2', form.cohort_2);
        formData.append('cohort_3', form.cohort_3);
        formData.append('import_source', form.import_source);
        if (form.source_academic_year_id) formData.append('source_academic_year_id', form.source_academic_year_id);
        formData.append('clone_classrooms', form.clone_classrooms ? '1' : '0');
        formData.append('clone_teachers', form.clone_teachers ? '1' : '0');
        formData.append('clone_students_mode', form.clone_students_mode);
        if (form.new_students_file) formData.append('new_students_file', form.new_students_file);
        formData.append('has_new_teachers', form.has_new_teachers ? '1' : '0');
        if (form.new_teachers_file) formData.append('new_teachers_file', form.new_teachers_file);
        if (form.file) formData.append('file', form.file);
        formData.append('set_as_active', form.set_as_active ? '1' : '0');

        router.post(route('admin.periode.store'), formData, {
            onSuccess: () => {
                setShowCreateModal(false);
                resetForm();
            },
            onFinish: () => setIsSubmitting(false),
        });
    };

    const handleSetActive = (item: AcademicYearItem) => {
        router.post(route('admin.periode.setActive', { academicYear: item.id }), {}, {
            onSuccess: () => setShowSetActiveModal(null),
        });
    };

    const handleSetActiveSemester = (semesterId: number, copy: boolean) => {
        setIsSubmitting(true);
        router.post(
            route('admin.periode.semester.setActive', { semester: semesterId }),
            { copy_assignments: copy },
            {
                onSuccess: () => setShowSetSemesterModal(null),
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    const handleDelete = (item: AcademicYearItem) => {
        router.delete(route('admin.periode.destroy', { academicYear: item.id }), {
            onSuccess: () => setShowDeleteModal(null),
        });
    };

    return (
        <AuthenticatedLayout header="Periode Akademik" activeSubRole="admin">
            <Head title="Periode Akademik - Administrator" />

            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
                {errors?.error && (
                    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center justify-between shadow-2xs">
                        <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                            <span>{errors.error}</span>
                        </div>
                    </div>
                )}

                {/* ── Top Header Bar ── */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight flex items-center gap-2">
                            <span>Periode Akademik</span>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                {academic_years.length} Terdaftar
                            </span>
                        </h1>
                        <p className="text-xs text-gray-500 font-medium mt-0.5 flex items-center gap-1.5">
                            <span>Beranda</span>
                            <span>•</span>
                            <span>Pengaturan Sistem</span>
                            <span>•</span>
                            <span className="text-blue-600 font-semibold">Periode Akademik & Master Data</span>
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => {
                                resetForm();
                                setShowCreateModal(true);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs hover:shadow-sm transition-all cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4.5v15m7.5-7.5h-15" />
                            </svg>
                            <span>Tambah Periode Baru</span>
                        </button>
                    </div>
                </div>

                {/* ── On-Going Period Banner Overview ── */}
                {active_year && (
                    <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-800 text-white p-6 shadow-md border border-blue-600">
                        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />

                        <div className="relative z-10 space-y-4">
                            <div className="space-y-2">
                                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-extrabold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 backdrop-blur-xs">
                                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                    <span>PERIODE UTAMA SAAT INI (ON-GOING)</span>
                                </div>
                                <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                                    Tahun Ajaran {active_year.name}
                                </h2>
                                <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-blue-200">
                                    <span className="flex items-center gap-1.5 font-medium">
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        {active_year.start_date_formatted} s/d {active_year.end_date_formatted}
                                    </span>
                                    <span>•</span>
                                    <span>Dibuat: {active_year.created_at_formatted}</span>
                                </div>
                            </div>

                            {/* Semester Switcher Widget */}
                            <div className="pt-4 border-t border-white/20 flex flex-wrap items-center gap-3">
                                <span className="text-xs font-black tracking-wide text-blue-200 uppercase">
                                    Semester Aktif:
                                </span>
                                <div className="flex flex-wrap items-center gap-2">
                                    {active_year.semesters.map((sem) => {
                                        const isActive = sem.is_active;
                                        if (isActive) {
                                            return (
                                                <div
                                                    key={sem.id}
                                                    className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border bg-white text-blue-950 border-white font-extrabold shadow-sm"
                                                >
                                                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                                                    <span className="text-xs font-bold">Semester {sem.name}</span>
                                                    <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded-md font-black tracking-wider">
                                                        AKTIF
                                                    </span>
                                                </div>
                                            );
                                        }

                                        return (
                                            <button
                                                key={sem.id}
                                                type="button"
                                                onClick={() => {
                                                    setCopyAssignments(true);
                                                    setShowSetSemesterModal({ semester: sem, academicYear: active_year });
                                                }}
                                                className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl border bg-white/10 hover:bg-white/20 text-white border-white/25 transition-all cursor-pointer"
                                                title={`Ganti ke Semester ${sem.name}`}
                                            >
                                                <span className="w-2 h-2 rounded-full bg-white/40" />
                                                <span className="text-xs font-bold">Semester {sem.name}</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* ── List of All Academic Years (Overview Cards) ── */}
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-900">
                            Daftar Seluruh Periode Akademik
                        </h3>
                        <span className="text-xs text-gray-500">
                            Menampilkan seluruh periode yang pernah dibuat di sistem
                        </span>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                        {academic_years.map((year) => {
                            const isCurrentActive = year.is_active;

                            return (
                                <div
                                    key={year.id}
                                    className={`bg-white rounded-3xl border transition-all p-5 sm:p-6 shadow-xs ${isCurrentActive
                                            ? 'border-blue-300 ring-2 ring-blue-500/10'
                                            : 'border-gray-200 hover:border-gray-300'
                                        }`}
                                >
                                    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
                                        {/* Left info: Name, status, dates, cohorts */}
                                        <div className="space-y-3 flex-1">
                                            <div className="flex flex-wrap items-center gap-3">
                                                <h4 className="text-xl font-extrabold text-gray-900 tracking-tight">
                                                    Tahun Ajaran {year.name}
                                                </h4>

                                                {isCurrentActive ? (
                                                    <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                                                        On-Going (Periode Aktif)
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                                                        Arsip / Non-Aktif
                                                    </span>
                                                )}

                                                {/* Overview: Kapan periode dibuat */}
                                                <span className="text-xs text-gray-500 font-medium bg-gray-50 px-2.5 py-0.5 rounded-md border border-gray-200">
                                                    Dibuat: <strong>{year.created_at_formatted}</strong> ({year.created_at_diff})
                                                </span>
                                            </div>

                                            {/* Details: Tanggal & 3 Angkatan */}
                                            <div className="flex flex-wrap items-center gap-y-2 gap-x-4 text-xs text-gray-600">
                                                <div className="flex items-center gap-1.5 font-medium">
                                                    <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                    </svg>
                                                    <span>
                                                        Periode: <strong>{year.start_date_formatted}</strong> s/d <strong>{year.end_date_formatted}</strong>
                                                    </span>
                                                </div>

                                                <div className="flex items-center gap-1.5 font-medium">
                                                    <span className="text-gray-400">Angkatan Aktif:</span>
                                                    {year.cohorts && year.cohorts.length > 0 ? (
                                                        <div className="flex items-center gap-1">
                                                            {year.cohorts.map((c, idx) => (
                                                                <span
                                                                    key={idx}
                                                                    className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-bold text-[11px] border border-indigo-200"
                                                                >
                                                                    Angkatan {c}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-400 italic">3 Angkatan Standar</span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Mini stats badges */}
                                            <div className="flex flex-wrap items-center gap-3 pt-1">
                                                <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                                    <span><strong>{year.stats.students_count.toLocaleString()}</strong> Siswa</span>
                                                </div>
                                                <span className="text-gray-300">•</span>
                                                <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                                    <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                                    <span><strong>{year.stats.classrooms_count}</strong> Kelas</span>
                                                </div>
                                                <span className="text-gray-300">•</span>
                                                <div className="flex items-center gap-1.5 text-xs text-gray-600 font-medium">
                                                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                                    <span><strong>{year.stats.teachers_count}</strong> Guru</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right actions: Set Active, View Master Data, Delete */}
                                        <div className="flex flex-wrap items-center gap-2 pt-3 lg:pt-0 border-t lg:border-t-0 border-gray-100">
                                            {/* Link to Master Data */}
                                            <Link
                                                href={route('admin.master', { academic_year_id: year.id })}
                                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-gray-50 hover:bg-gray-100 border border-gray-200 transition-colors"
                                                title="Lihat seluruh data master siswa, guru, dan rombel periode ini"
                                            >
                                                <span>Master Data</span>
                                            </Link>

                                            {/* Set Active Button */}
                                            {!isCurrentActive ? (
                                                <button
                                                    onClick={() => setShowSetActiveModal(year)}
                                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-all cursor-pointer shadow-2xs"
                                                    title="Tentukan periode ini sebagai acuan utama seluruh sistem"
                                                >
                                                    <span>★ Jadikan On-Going</span>
                                                </button>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-100/70 border border-emerald-200">
                                                    ✓ Periode Utama
                                                </span>
                                            )}

                                            {/* Delete Button (Only for inactive periods) */}
                                            {!isCurrentActive && (
                                                <button
                                                    onClick={() => setShowDeleteModal(year)}
                                                    className="inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 border border-rose-200 hover:border-rose-300 transition-colors cursor-pointer"
                                                    title="Hapus periode akademik ini"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                    </svg>
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* ── MODAL: FORM TAMBAH PERIODE AKADEMIK BARU ── */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity" onClick={() => !isSubmitting && setShowCreateModal(false)} />

                    <div className="flex min-h-full items-center justify-center p-3 sm:p-4 lg:p-6">
                        <div
                            className="relative w-full max-w-3xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all flex flex-col max-h-[92vh]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white p-5 sm:p-6 shrink-0 flex items-center justify-between">
                                <div>
                                    <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white flex items-center gap-2">
                                        <span>Tambah Periode Akademik Baru</span>
                                    </h3>
                                    <p className="text-xs text-blue-100 mt-0.5">
                                        Isi tanggal periode, 3 angkatan, dan tentukan sumber import master data utama.
                                    </p>
                                </div>
                                <button
                                    onClick={() => !isSubmitting && setShowCreateModal(false)}
                                    className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Modal Form */}
                            <form onSubmit={handleCreateSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 text-xs">
                                {/* Section 1: Periode & Tanggal */}
                                <div className="space-y-4">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-2 flex items-center gap-1.5">
                                        <span>1. Informasi & Tanggal Periode Akademik</span>
                                    </h4>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Nama Tahun Ajaran <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Contoh: 2022/2023"
                                                value={form.name}
                                                onChange={(e) => setForm({ ...form, name: e.target.value })}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Tanggal Mulai <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={form.start_date}
                                                onChange={(e) => handleStartDateChange(e.target.value)}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Tanggal Selesai <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="date"
                                                required
                                                value={form.end_date}
                                                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Section 2: 3 Angkatan */}
                                <div className="space-y-4">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-2 flex items-center justify-between">
                                        <span>2. Isi 3 Angkatan Siswa Terdaftar</span>
                                        <span className="text-[11px] font-semibold text-blue-600 lowercase">
                                            (wajib diisi 3 angkatan)
                                        </span>
                                    </h4>

                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200">
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Angkatan Kelas 10 <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Contoh: 20"
                                                value={form.cohort_1}
                                                onChange={(e) => setForm({ ...form, cohort_1: e.target.value })}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                            <span className="text-[10px] text-gray-400 mt-1 block">Tingkat Kelas 10</span>
                                        </div>

                                        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200">
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Angkatan Kelas 11 <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Contoh: 19"
                                                value={form.cohort_2}
                                                onChange={(e) => setForm({ ...form, cohort_2: e.target.value })}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                            <span className="text-[10px] text-gray-400 mt-1 block">Tingkat Kelas 11</span>
                                        </div>

                                        <div className="bg-gray-50 p-3 rounded-2xl border border-gray-200">
                                            <label className="block text-xs font-bold text-gray-700 mb-1">
                                                Angkatan Kelas 12 <span className="text-rose-500">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                required
                                                placeholder="Contoh: 18"
                                                value={form.cohort_3}
                                                onChange={(e) => setForm({ ...form, cohort_3: e.target.value })}
                                                className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs text-gray-800 focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                                            />
                                            <span className="text-[10px] text-gray-400 mt-1 block">Tingkat Kelas 12</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Section 3: Import & Proses Master Data */}
                                <div className="space-y-4">
                                    <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 border-b border-gray-100 pb-2 flex items-center justify-between">
                                        <span>3. Import & Proses Master Data Periode Ini</span>
                                        <span className="text-[11px] font-semibold text-emerald-600">
                                            (akan menjadi data utama periode)
                                        </span>
                                    </h4>

                                    {/* Tab pilihan sumber import */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                        {/* Opsi 1: Salin dari periode sebelumnya */}
                                        <div
                                            onClick={() => setForm({ ...form, import_source: 'clone_previous' })}
                                            className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${form.import_source === 'clone_previous'
                                                    ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                                                }`}
                                        >
                                            <div className="font-bold text-gray-900 flex items-center gap-1.5 mb-1">
                                                
                                                <span>Salin Periode Sebelumnya</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 leading-snug">
                                                Salin kelas, guru, dan otomatis naikkan kelas siswa dari tahun ajaran sebelumnya.
                                            </p>
                                        </div>

                                        {/* Opsi 2: Upload CSV */}
                                        <div
                                            onClick={() => setForm({ ...form, import_source: 'upload_file' })}
                                            className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${form.import_source === 'upload_file'
                                                    ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                                                }`}
                                        >
                                            <div className="font-bold text-gray-900 flex items-center gap-1.5 mb-1">
                                                
                                                <span>Upload File CSV</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 leading-snug">
                                                Unggah file CSV berisi data siswa dan penempatan kelas secara langsung.
                                            </p>
                                        </div>

                                        {/* Opsi 3: Standar Rombel */}
                                        <div
                                            onClick={() => setForm({ ...form, import_source: 'none' })}
                                            className={`p-3.5 rounded-2xl border cursor-pointer transition-all ${form.import_source === 'none'
                                                    ? 'border-blue-500 bg-blue-50/60 ring-2 ring-blue-500/20'
                                                    : 'border-gray-200 hover:border-gray-300 bg-white'
                                                }`}
                                        >
                                            <div className="font-bold text-gray-900 flex items-center gap-1.5 mb-1">
                                                
                                                <span>Inisialisasi 27 Rombel</span>
                                            </div>
                                            <p className="text-[11px] text-gray-500 leading-snug">
                                                Buat 27 kelas standar (X A-I, XI A-I, XII A-I) siap diisi manual nantinya.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Detail Konfigurasi Opsi Salin dari Periode Sebelumnya */}
                                    {form.import_source === 'clone_previous' && (
                                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
                                            <div>
                                                <label className="block text-xs font-bold text-gray-700 mb-1">
                                                    Pilih Periode Sumber yang Disalin:
                                                </label>
                                                <select
                                                    value={form.source_academic_year_id}
                                                    onChange={(e) => setForm({ ...form, source_academic_year_id: e.target.value })}
                                                    className="w-full px-3 py-2 rounded-xl border border-gray-300 bg-white text-xs text-gray-800 outline-none"
                                                >
                                                    {previous_years.map((y) => (
                                                        <option key={y.id} value={y.id}>
                                                            Tahun Ajaran {y.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>

                                            {/* Salin & Tambah Penugasan Guru */}
                                            <div className="space-y-2.5 pt-2 border-t border-gray-200">
                                                <div>
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.clone_teachers}
                                                            onChange={(e) => setForm({ ...form, clone_teachers: e.target.checked })}
                                                            className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <span className="text-xs font-semibold text-gray-800">
                                                            Salin Penugasan Mata Pelajaran Guru Lama (Teacher Subjects)
                                                        </span>
                                                    </label>
                                                    <p className="text-[11px] text-gray-500 pl-6 mt-0.5">
                                                        Guru lama tetap dipertahankan dan <strong>tidak akan terduplikasi</strong>.
                                                    </p>
                                                </div>

                                                {/* Sub-opsi: Tambah Guru Baru */}
                                                <div className="pl-6 pt-1 space-y-2">
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                        <input
                                                            type="checkbox"
                                                            checked={form.has_new_teachers}
                                                            onChange={(e) => setForm({ ...form, has_new_teachers: e.target.checked })}
                                                            className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500"
                                                        />
                                                        <span className="text-xs font-semibold text-gray-800">
                                                            Ada Tambahan Guru Baru yang Masuk (Upload CSV Guru Baru)
                                                        </span>
                                                    </label>

                                                    {form.has_new_teachers && (
                                                        <div className="p-3 bg-white rounded-xl border border-indigo-200 space-y-2 shadow-2xs">
                                                            <div className="flex items-center justify-between">
                                                                <span className="text-[11px] font-bold text-gray-700">
                                                                    Unggah Berkas CSV Guru Baru:
                                                                </span>
                                                                <a
                                                                    href={route('admin.periode.template.guru-baru')}
                                                                    className="text-[11px] font-bold text-indigo-700 hover:text-indigo-800 underline"
                                                                >
                                                                    Unduh Template CSV Guru Baru
                                                                </a>
                                                            </div>
                                                            <input
                                                                type="file"
                                                                accept=".csv,.txt"
                                                                onChange={(e) => setForm({ ...form, new_teachers_file: e.target.files?.[0] || null })}
                                                                className="w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 file:cursor-pointer"
                                                            />
                                                            <p className="text-[10px] text-gray-400">
                                                                Format: <code>nip,nama,email,kode,mapel,kelas</code>. Sistem otomatis mencocokkan NIP/Email agar <strong>bebas pendobelan data</strong>.
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Penempatan Siswa */}
                                            <div className="space-y-2 pt-2 border-t border-gray-200">
                                                <label className="block text-xs font-bold text-gray-700">
                                                    Penempatan Siswa pada Periode Baru:
                                                </label>
                                                <div className="space-y-1.5 pl-1">
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="clone_students_mode"
                                                            value="promote"
                                                            checked={form.clone_students_mode === 'promote'}
                                                            onChange={(e) => setForm({ ...form, clone_students_mode: e.target.value })}
                                                            className="text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <span className="text-xs text-gray-700 font-medium">
                                                            <strong>Kenaikan Kelas Otomatis</strong> (Siswa X naik ke XI, XI naik ke XII, XII lulus)
                                                        </span>
                                                    </label>
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="clone_students_mode"
                                                            value="same"
                                                            checked={form.clone_students_mode === 'same'}
                                                            onChange={(e) => setForm({ ...form, clone_students_mode: e.target.value })}
                                                            className="text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <span className="text-xs text-gray-700 font-medium">
                                                            Salin Siswa ke Rombel yang Sama
                                                        </span>
                                                    </label>
                                                    <label className="flex items-center gap-2 cursor-pointer">
                                                        <input
                                                            type="radio"
                                                            name="clone_students_mode"
                                                            value="none"
                                                            checked={form.clone_students_mode === 'none'}
                                                            onChange={(e) => setForm({ ...form, clone_students_mode: e.target.value })}
                                                            className="text-blue-600 focus:ring-blue-500"
                                                        />
                                                        <span className="text-xs text-gray-700 font-medium">
                                                            Kosongkan Rombel (Data Siswa baru diinput manual nanti)
                                                        </span>
                                                    </label>
                                                </div>

                                                {/* Sub-opsi: Input Siswa Baru (Kelas 10) saat Kenaikan Kelas Otomatis */}
                                                {form.clone_students_mode === 'promote' && (
                                                    <div className="mt-2.5 p-3.5 rounded-xl bg-white border border-emerald-200 shadow-2xs space-y-2.5">
                                                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
                                                            <div className="flex items-center gap-2">
                                                                
                                                                <div>
                                                                    <h5 className="font-bold text-gray-900 text-xs">
                                                                        Input Data Siswa Baru (Kelas 10)
                                                                    </h5>
                                                                    <p className="text-[11px] text-gray-500">
                                                                        Siswa lama otomatis naik kelas. Unggah berkas CSV untuk langsung mengisi rombel Kelas 10.
                                                                    </p>
                                                                </div>
                                                            </div>
                                                            <a
                                                                href={route('admin.periode.template.siswa-baru')}
                                                                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1 rounded-lg border border-emerald-200 transition-colors whitespace-nowrap self-start sm:self-center"
                                                            >
                                                                Unduh Template CSV Siswa Baru
                                                            </a>
                                                        </div>

                                                        <div>
                                                            <input
                                                                type="file"
                                                                accept=".csv,.txt"
                                                                onChange={(e) => setForm({ ...form, new_students_file: e.target.files?.[0] || null })}
                                                                className="w-full text-xs text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 file:cursor-pointer"
                                                            />
                                                            <p className="text-[10px] text-gray-400 mt-1">
                                                                Format kolom: <code>nis,nama,kelas,gender</code> (misal: <code>22-5001,Aditya Pratama,X A,L</code>). Bersifat opsional, dapat diisi nanti melalui Data Master.
                                                            </p>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Callout Proteksi Anti-Duplikasi Data */}
                                            <div className="p-3.5 rounded-xl bg-white border border-gray-200 shadow-2xs flex items-start gap-2.5 mt-2">
                                                <svg className="w-5 h-5 text-emerald-700 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
                                                <div className="space-y-1">
                                                    <h5 className="font-bold text-gray-900 text-xs">
                                                        Jaminan Integritas & Bebas Pendobelan Data
                                                    </h5>
                                                    <p className="text-[11px] text-gray-500 leading-relaxed">
                                                        Sistem menggunakan proteksi unik di tingkat database:
                                                    </p>
                                                    <ul className="text-[11px] text-gray-500 space-y-0.5 list-disc list-inside">
                                                        <li><strong className="text-gray-700">Guru</strong>: Dicocokkan via NIP & Email unik. Guru lama tetap ada dan <strong>tidak akan digandakan</strong>. Guru baru otomatis ditambahkan tanpa menimpa guru lama.</li>
                                                        <li><strong className="text-gray-700">Siswa</strong>: Dicocokkan via NIS unik. Setiap siswa dibatasi maksimal 1 kelas per tahun ajaran, sehingga <strong>mustahil terjadi dobel rombel</strong>.</li>
                                                    </ul>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* Detail Konfigurasi Opsi Upload File CSV */}
                                    {form.import_source === 'upload_file' && (
                                        <div className="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <label className="block text-xs font-bold text-gray-700">
                                                    Pilih File CSV Master Data:
                                                </label>
                                                <a
                                                    href={route('admin.periode.template')}
                                                    className="text-xs font-bold text-blue-600 hover:text-blue-800 underline"
                                                >
                                                    Unduh Template CSV
                                                </a>
                                            </div>

                                            <input
                                                type="file"
                                                accept=".csv,.txt"
                                                required
                                                onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
                                                className="w-full text-xs text-gray-600 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer"
                                            />
                                            <p className="text-[10px] text-gray-400">
                                                Format kolom CSV: <code>nis,nama,kelas,gender</code>.
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {/* Section 4: Set as Active (On-Going) directly */}
                                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            id="set_as_active"
                                            checked={form.set_as_active}
                                            onChange={(e) => setForm({ ...form, set_as_active: e.target.checked })}
                                            className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                        />
                                        <label htmlFor="set_as_active" className="text-xs font-bold text-emerald-900 cursor-pointer">
                                            Langsung jadikan periode ini sebagai Periode Utama (On-Going) setelah dibuat
                                        </label>
                                    </div>
                                    <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-100/80 px-2 py-0.5 rounded-md">
                                        Rekomendasi
                                    </span>
                                </div>

                                {/* Form Footer Buttons */}
                                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                                    <button
                                        type="button"
                                        disabled={isSubmitting}
                                        onClick={() => setShowCreateModal(false)}
                                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                                    >
                                        Batal
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                                    >
                                        {isSubmitting ? (
                                            <>
                                                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                                <span>Memproses Master Data...</span>
                                            </>
                                        ) : (
                                            <span>Simpan & Proses Periode Akademik</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL KONFIRMASI JADIKAN ON-GOING ── */}
            {showSetActiveModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity" onClick={() => setShowSetActiveModal(null)} />

                    <div className="flex min-h-full items-center justify-center p-4">
                        <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-4">
                            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center text-2xl mx-auto">
                                <svg className="w-5 h-5 text-emerald-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>

                            <div className="text-center space-y-1">
                                <h4 className="text-lg font-bold text-gray-900">
                                    Jadikan Periode Utama (On-Going)?
                                </h4>
                                <p className="text-xs text-gray-500 leading-relaxed">
                                    Anda akan menjadikan <strong className="text-gray-800">Tahun Ajaran {showSetActiveModal.name}</strong> sebagai periode akademik yang sedang berjalan.
                                    Seluruh sistem (Dashboard, Absensi, Nilai, dll.) otomatis menggunakan data master periode ini.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    onClick={() => setShowSetActiveModal(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={() => handleSetActive(showSetActiveModal)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
                                >
                                    Ya, Jadikan On-Going
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL KONFIRMASI HAPUS PERIODE ── */}
            {showDeleteModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity" onClick={() => setShowDeleteModal(null)} />

                    <div className="flex min-h-full items-center justify-center p-4">
                        <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-gray-100 space-y-4">
                            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center text-2xl mx-auto">
                                <svg className="w-5 h-5 text-amber-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                            </div>

                            <div className="text-center space-y-1">
                                <h4 className="text-lg font-bold text-gray-900">
                                    Hapus Periode Akademik {showDeleteModal.name}?
                                </h4>
                                <p className="text-xs text-gray-500 leading-relaxed">
                                    Tindakan ini akan menghapus periode akademik ini beserta rombel, semester, dan data penempatan kelas yang terikat pada periode ini.
                                    Tindakan ini tidak dapat dibatalkan.
                                </p>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-2">
                                <button
                                    onClick={() => setShowDeleteModal(null)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    onClick={() => handleDelete(showDeleteModal)}
                                    className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-xs transition-all cursor-pointer"
                                >
                                    Ya, Hapus Periode
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ── MODAL KONFIRMASI GANTI SEMESTER AKTIF ── */}
            {showSetSemesterModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity" onClick={() => setShowSetSemesterModal(null)} />

                    <div className="flex min-h-full items-center justify-center p-4">
                        <div className="relative w-full max-w-lg bg-white rounded-3xl p-6 sm:p-7 shadow-2xl border border-gray-100 space-y-5">
                            <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 border border-indigo-100 flex items-center justify-center text-2xl mx-auto">
                                <svg className="w-5 h-5 text-blue-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" /></svg>
                            </div>

                            <div className="text-center space-y-1.5">
                                <h4 className="text-lg font-extrabold text-gray-900">
                                    Ganti ke Semester {showSetSemesterModal.semester.name}?
                                </h4>
                                <p className="text-xs text-gray-500 leading-relaxed max-w-md mx-auto">
                                    Anda akan mengaktifkan <strong className="text-gray-800">Semester {showSetSemesterModal.semester.name}</strong> untuk <strong className="text-gray-800">Tahun Ajaran {showSetSemesterModal.academicYear.name}</strong> sebagai semester On-Going di seluruh sistem.
                                </p>
                            </div>

                            {/* Info Box */}
                            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-3">
                                <div className="flex items-start gap-2.5">
                                    
                                    <div className="leading-relaxed text-slate-700">
                                        <strong className="text-slate-900 font-bold">Pemisahan Data Semester:</strong> Penugasan guru mapel di semester sebelumnya ({showSetSemesterModal.semester.name === 'Ganjil' ? 'Genap' : 'Ganjil'}) tetap tersimpan aman sebagai arsip, dan sistem langsung beralih ke Semester {showSetSemesterModal.semester.name}.
                                    </div>
                                </div>

                                {showSetSemesterModal.semester.assignments_count !== undefined && showSetSemesterModal.semester.assignments_count > 0 ? (
                                    <div className="flex items-center gap-2 text-emerald-800 bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                                        <svg className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                        <span>
                                            Semester {showSetSemesterModal.semester.name} telah memiliki <strong className="font-bold text-emerald-900">{showSetSemesterModal.semester.assignments_count} penugasan mapel</strong> tersimpan.
                                        </span>
                                    </div>
                                ) : (
                                    <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-indigo-50/90 border border-indigo-200 transition-all">
                                        <input
                                            id="copy_assignments"
                                            type="checkbox"
                                            checked={copyAssignments}
                                            onChange={(e) => setCopyAssignments(e.target.checked)}
                                            className="mt-0.5 w-4 h-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                                        />
                                        <label htmlFor="copy_assignments" className="text-xs leading-relaxed cursor-pointer select-none">
                                            <strong className="text-indigo-950 font-bold block text-xs">
                                                Salin Penugasan Guru Mapel dari Semester Sebelumnya
                                            </strong>
                                            <span className="block text-[11px] text-indigo-800 mt-1 leading-normal">
                                                Daftar guru yang mengajar mapel per kelas akan diduplikasi otomatis ke Semester {showSetSemesterModal.semester.name}, sehingga Anda tidak perlu menginput ulang daftar guru.
                                            </span>
                                        </label>
                                    </div>
                                )}
                            </div>

                            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => setShowSetSemesterModal(null)}
                                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Batal
                                </button>
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => handleSetActiveSemester(showSetSemesterModal.semester.id, copyAssignments)}
                                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50"
                                >
                                    {isSubmitting ? (
                                        <>
                                            <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                            <span>Mengaktifkan Semester...</span>
                                        </>
                                    ) : (
                                        <span>Ya, Aktifkan Semester {showSetSemesterModal.semester.name}</span>
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
