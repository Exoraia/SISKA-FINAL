import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router } from '@inertiajs/react';
import React, { useState, useEffect, useTransition } from 'react';
import axios from 'axios';
import TabKelas, {
    ClassLevelOption,
    ClassProgramOption,
    ClassroomDetailItem,
    TeacherSimpleOption,
} from './Master/TabKelas';
import TabAnggota from './Master/TabAnggota';
import TabDisiplin, {
    DisciplineSettingsItem,
    ViolationTypeItem,
} from './Master/TabDisiplin';

// ───────────────────────────── Types ─────────────────────────────

interface MasterItem {
    id: string;
    raw_id: number;
    role: 'guru' | 'siswa' | 'staff';
    role_label: string;
    name: string;
    code: string;
    identity_number: string;
    academic_year: string;
    detail: string;
    subjects: string[];
    classroom: string | null;
    classroom_id?: number | null;
    enrollment_status?: 'aktif' | 'pindah_kelas' | 'pindah_sekolah' | 'lulus' | 'keluar' | null;
    gender?: string | null;
    nis?: string | null;
    nisn?: string | null;
    student_is_active?: boolean | null;
    student_status?: string | null;
    position: string | null;
}

interface PaginationResult {
    data: MasterItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number;
    to: number;
}

interface AcademicYearOption {
    id: number;
    name: string;
    is_active: boolean;
}

interface Counts {
    all: number;
    guru: number;
    siswa: number;
    staff: number;
}

interface Filters {
    academic_year_id: number;
    role: string;
    classroom_id?: number | string | null;
    search: string;
    per_page: number;
    page: number;
}

interface GradingRuleItem {
    id: number;
    code: string;
    name: string;
    weight: number;
}

interface ClassLevelItem {
    id: number;
    name: string;
}

interface SubjectStandardItem {
    id: number;
    code: string;
    name: string;
    default_kkm: number;
    level_kkms: Record<number, number>;
}

interface Props {
    items: PaginationResult;
    academic_years: AcademicYearOption[];
    selected_academic_year: AcademicYearOption | null;
    classrooms?: ClassroomDetailItem[];
    class_programs?: ClassProgramOption[];
    teachers?: TeacherSimpleOption[];
    counts: Counts;
    grading_rules?: GradingRuleItem[];
    class_levels?: ClassLevelOption[];
    subject_standards?: SubjectStandardItem[];
    violation_types?: ViolationTypeItem[];
    discipline_settings?: DisciplineSettingsItem;
    attitude_aspects?: Record<string, string>;
    filters: Filters;
}

// ── Types for Student Grades Modal ──

interface GradeItem {
    id: number;
    subject_name?: string;
    subject_code?: string;
    kkm?: number;
    type: string;
    label: string;
    score: number;
    max_score: number;
    is_under_kkm: boolean;
    date: string | null;
    notes: string | null;
    semester_id: number;
    semester_name: string;
    teacher_name: string | null;
}

interface SubjectGradesGroup {
    subject_id: number;
    subject_name: string;
    subject_code: string;
    kkm: number;
    average: number;
    is_passed: boolean;
    grades_count: number;
    grades: GradeItem[];
}

interface StudentGradesResponse {
    student: {
        id: number;
        name: string;
        nis: string;
        nisn: string | null;
        gender: string;
        classroom: string;
    };
    academic_year: {
        id: number;
        name: string;
    };
    semesters: {
        id: number;
        name: string;
        semester_number: number;
    }[];
    summary: {
        total_grades: number;
        average: number;
        highest: number;
        lowest: number;
        under_kkm_count: number;
        subjects_count: number;
    };
    by_subject: SubjectGradesGroup[];
    all_grades: GradeItem[];
}

// ───────────────────────────── Component ─────────────────────────────

export default function Master({
    items,
    academic_years = [],
    selected_academic_year,
    classrooms = [],
    class_programs = [],
    teachers = [],
    counts,
    grading_rules = [],
    class_levels = [],
    subject_standards = [],
    violation_types = [],
    discipline_settings = {
        points_alpha: 8,
        points_late_pagi: 6,
        points_late_istirahat: 3,
        sp_thresholds: [70, 59, 39],
        predicate_bands: { 'Sangat Baik': 90, Baik: 75, Cukup: 60 },
    },
    attitude_aspects = {},
    filters,
}: Props) {
    const [activeSection, setActiveSection] = useState<'direktori' | 'kelas' | 'anggota' | 'disiplin'>('direktori');
    const [targetClassroomForAnggota, setTargetClassroomForAnggota] = useState<number | null>(null);

    // Modal Tambah / Ubah Siswa
    const [showStudentModal, setShowStudentModal] = useState(false);
    const [editingStudent, setEditingStudent] = useState<MasterItem | null>(null);
    const [studentForm, setStudentForm] = useState({
        nis: '',
        nisn: '',
        name: '',
        gender: 'L' as 'L' | 'P',
        classroom_id: '',
    });
    const [savingStudent, setSavingStudent] = useState(false);

    // Modal Hapus Permanen / Arsipkan Siswa Tanpa Kelas (Berhenti / Pindah)
    const [archivingStudent, setArchivingStudent] = useState<MasterItem | null>(null);
    const [archiveStatus, setArchiveStatus] = useState<'keluar' | 'pindah_sekolah'>('keluar');
    const [archiveReason, setArchiveReason] = useState('');
    const [submittingArchive, setSubmittingArchive] = useState(false);

    const openArchiveStudent = (item: MasterItem) => {
        setArchivingStudent(item);
        setArchiveStatus('keluar');
        setArchiveReason('');
    };

    const handleSubmitArchive = (e: React.FormEvent) => {
        e.preventDefault();
        if (!archivingStudent || submittingArchive) return;

        router.post(
            route('admin.master.siswa.archive', archivingStudent.raw_id),
            {
                status: archiveStatus,
                reason: archiveReason.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingArchive(true),
                onFinish: () => setSubmittingArchive(false),
                onSuccess: () => setArchivingStudent(null),
            }
        );
    };

    const openCreateStudent = () => {
        setEditingStudent(null);
        setStudentForm({ nis: '', nisn: '', name: '', gender: 'L', classroom_id: '' });
        setShowStudentModal(true);
    };

    const openEditStudent = (item: MasterItem) => {
        setEditingStudent(item);
        setStudentForm({
            nis: item.nis || item.code || '',
            nisn: item.nisn || (item.identity_number !== item.code ? item.identity_number : '') || '',
            name: item.name,
            gender: (item.gender === 'P' ? 'P' : 'L'),
            classroom_id: item.classroom_id ? String(item.classroom_id) : '',
        });
        setShowStudentModal(true);
    };

    const handleSubmitStudent = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingStudent) return;

        if (editingStudent) {
            router.put(
                route('admin.master.siswa.update', editingStudent.raw_id),
                {
                    nis: studentForm.nis.trim(),
                    nisn: studentForm.nisn.trim() || null,
                    name: studentForm.name.trim(),
                    gender: studentForm.gender,
                },
                {
                    preserveScroll: true,
                    onStart: () => setSavingStudent(true),
                    onFinish: () => setSavingStudent(false),
                    onSuccess: () => setShowStudentModal(false),
                }
            );
        } else {
            router.post(
                route('admin.master.siswa.store'),
                {
                    nis: studentForm.nis.trim(),
                    nisn: studentForm.nisn.trim() || null,
                    name: studentForm.name.trim(),
                    gender: studentForm.gender,
                    classroom_id: studentForm.classroom_id ? Number(studentForm.classroom_id) : null,
                },
                {
                    preserveScroll: true,
                    onStart: () => setSavingStudent(true),
                    onFinish: () => setSavingStudent(false),
                    onSuccess: () => setShowStudentModal(false),
                }
            );
        }
    };

    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [selectedRows, setSelectedRows] = useState<string[]>([]);
    const [goToPageInput, setGoToPageInput] = useState('');
    const [isPending, startTransition] = useTransition();

    // Modal Bobot Penilaian Semester & KKM Tingkat
    const [showConfigModal, setShowConfigModal] = useState(false);
    const [configTab, setConfigTab] = useState<'bobot' | 'kkm'>('bobot');
    const [rulesForm, setRulesForm] = useState<GradingRuleItem[]>(grading_rules);
    const [standardsForm, setStandardsForm] = useState<SubjectStandardItem[]>(subject_standards);
    const [savingConfig, setSavingConfig] = useState(false);

    useEffect(() => {
        setRulesForm(grading_rules);
    }, [grading_rules]);

    useEffect(() => {
        setStandardsForm(subject_standards);
    }, [subject_standards]);

    const totalWeight = rulesForm.reduce((acc, r) => acc + (Number(r.weight) || 0), 0);

    const submitGradingRules = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingConfig) return;
        router.post(
            route('admin.master.grading-rules'),
            {
                rules: rulesForm.map((r) => ({ code: r.code, weight: Number(r.weight) || 0 })),
            },
            {
                preserveScroll: true,
                onStart: () => setSavingConfig(true),
                onFinish: () => setSavingConfig(false),
                onSuccess: () => setShowConfigModal(false),
            }
        );
    };

    const submitSubjectStandards = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingConfig) return;
        router.post(
            route('admin.master.subject-standards'),
            {
                academic_year_id: filters.academic_year_id,
                subjects: standardsForm.map((s) => ({
                    id: s.id,
                    default_kkm: Number(s.default_kkm) || 75,
                    level_kkms: s.level_kkms,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setSavingConfig(true),
                onFinish: () => setSavingConfig(false),
                onSuccess: () => setShowConfigModal(false),
            }
        );
    };

    // Student Grades Modal state
    const [showGradesModal, setShowGradesModal] = useState(false);
    const [selectedStudentForGrades, setSelectedStudentForGrades] = useState<{ id: number; name: string } | null>(null);
    const [gradesData, setGradesData] = useState<StudentGradesResponse | null>(null);
    const [loadingGrades, setLoadingGrades] = useState(false);
    const [gradesSemesterFilter, setGradesSemesterFilter] = useState<'all' | number>('all');
    const [gradesViewMode, setGradesViewMode] = useState<'subject' | 'list'>('subject');

    // Sync input when props change
    useEffect(() => {
        setSearchTerm(filters.search || '');
    }, [filters.search]);

    // Close modal on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showGradesModal) closeGradesModal();
                if (showConfigModal) setShowConfigModal(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showGradesModal, showConfigModal]);

    // Fetch student grades for the active academic year
    const openStudentGrades = async (studentId: number, studentName: string) => {
        setSelectedStudentForGrades({ id: studentId, name: studentName });
        setShowGradesModal(true);
        setLoadingGrades(true);
        setGradesData(null);
        setGradesSemesterFilter('all');

        try {
            const res = await axios.get(route('admin.master.student-grades', { student: studentId }), {
                params: {
                    academic_year_id: filters.academic_year_id,
                },
            });
            setGradesData(res.data);
        } catch (err) {
            console.error('Gagal mengambil nilai siswa:', err);
        } finally {
            setLoadingGrades(false);
        }
    };

    const closeGradesModal = () => {
        setShowGradesModal(false);
        setSelectedStudentForGrades(null);
        setGradesData(null);
    };

    // Navigate helper
    const updateParams = (newParams: Partial<Filters>) => {
        const merged: Record<string, any> = {
            academic_year_id: newParams.academic_year_id ?? filters.academic_year_id,
            role: newParams.role ?? filters.role,
            classroom_id: newParams.classroom_id !== undefined ? newParams.classroom_id : filters.classroom_id,
            search: newParams.search !== undefined ? newParams.search : searchTerm,
            per_page: newParams.per_page ?? filters.per_page,
            page: newParams.page ?? (newParams.academic_year_id || newParams.role || newParams.classroom_id !== undefined || newParams.search !== undefined ? 1 : filters.page),
        };

        // Clean default/empty params
        if (!merged.search) delete merged.search;
        if (merged.role === 'all') delete merged.role;
        if (!merged.classroom_id) delete merged.classroom_id;
        if (merged.page === 1) delete merged.page;
        if (merged.per_page === 10) delete merged.per_page;

        startTransition(() => {
            router.get(route('admin.master'), merged, {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            });
        });
    };

    // Debounce search
    useEffect(() => {
        if (searchTerm === (filters.search || '')) return;
        const timer = setTimeout(() => {
            updateParams({ search: searchTerm, page: 1 });
        }, 350);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    // Handle check all on current page
    const allIds = items.data.map((item) => item.id);
    const isAllSelected = allIds.length > 0 && allIds.every((id) => selectedRows.includes(id));

    const toggleSelectAll = () => {
        if (isAllSelected) {
            setSelectedRows((prev) => prev.filter((id) => !allIds.includes(id)));
        } else {
            setSelectedRows((prev) => Array.from(new Set([...prev, ...allIds])));
        }
    };

    const toggleSelectRow = (id: string) => {
        setSelectedRows((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleGoToPage = (e: React.FormEvent) => {
        e.preventDefault();
        const p = parseInt(goToPageInput, 10);
        if (!isNaN(p) && p >= 1 && p <= items.last_page) {
            updateParams({ page: p });
            setGoToPageInput('');
        }
    };

    // Pagination helper numbers
    const getPaginationRange = () => {
        const current = items.current_page;
        const last = items.last_page;
        const delta = 2;
        const range: (number | string)[] = [];

        for (let i = Math.max(2, current - delta); i <= Math.min(last - 1, current + delta); i++) {
            range.push(i);
        }

        if (current - delta > 2) {
            range.unshift('...');
        }
        if (current + delta < last - 1) {
            range.push('...');
        }

        range.unshift(1);
        if (last > 1) {
            range.push(last);
        }

        return range;
    };

    // Filter grades in modal by semester
    const filteredBySubject = gradesData?.by_subject.map((grp) => {
        if (gradesSemesterFilter === 'all') return grp;
        const filteredGrades = grp.grades.filter((g) => g.semester_id === gradesSemesterFilter);
        const avg = filteredGrades.length > 0
            ? Math.round((filteredGrades.reduce((sum, g) => sum + g.score, 0) / filteredGrades.length) * 10) / 10
            : 0;
        return {
            ...grp,
            grades: filteredGrades,
            grades_count: filteredGrades.length,
            average: avg,
            is_passed: avg >= grp.kkm,
        };
    }).filter((grp) => grp.grades_count > 0) || [];

    const filteredAllGrades = gradesData?.all_grades.filter((g) => {
        if (gradesSemesterFilter === 'all') return true;
        return g.semester_id === gradesSemesterFilter;
    }) || [];

    return (
        <AuthenticatedLayout header="Data Master" activeSubRole="admin">
            <Head title="Data Master - Administrator" />

            <div className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
                {/* ── Header Utama ── */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                            Data Master
                        </h1>
                        <p className="text-xs text-gray-500 font-medium mt-1">
                            Direktori seluruh civitas sekolah (guru, siswa, dan staf) untuk Tahun Ajaran <strong>{selected_academic_year?.name ?? '-'}</strong>.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            onClick={openCreateStudent}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-2xs cursor-pointer"
                        >
                            <span>+ Tambah Siswa</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('kelas')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-2xs cursor-pointer"
                        >
                            <span>+ Kelola Kelas</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowConfigModal(true)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors shadow-2xs cursor-pointer"
                        >
                            
                            <span>Bobot & KKM</span>
                        </button>
                    </div>
                </div>

                {/* ── Navigasi 5 Pilar Master Data Inti ── */}
                <div className="bg-white p-2 rounded-2xl border border-gray-200 shadow-2xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                        <button
                            type="button"
                            onClick={() => setActiveSection('direktori')}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                activeSection === 'direktori'
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            1. Data Siswa & Guru ({counts?.all?.toLocaleString() ?? 0})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('kelas')}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                activeSection === 'kelas'
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            2. Kelola Kelas & Kurikulum ({classrooms.length})
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('anggota')}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                activeSection === 'anggota'
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            3. Mapping Anggota Kelas
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveSection('disiplin')}
                            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                                activeSection === 'disiplin'
                                    ? 'bg-slate-900 text-white shadow-xs'
                                    : 'text-gray-600 hover:bg-gray-100'
                            }`}
                        >
                            5. Aturan Poin &amp; Pelanggaran ({violation_types.length})
                        </button>
                    </div>
                    <div className="flex items-center gap-2 pr-1">
                        <Link
                            href={route('admin.guru')}
                            className="px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                        >
                            4. Mapping Guru Mapel &rarr;
                        </Link>
                    </div>
                </div>

                {activeSection === 'kelas' && (
                    <TabKelas
                        academicYearId={filters.academic_year_id}
                        academicYearName={selected_academic_year?.name ?? '-'}
                        classrooms={classrooms}
                        classLevels={class_levels}
                        classPrograms={class_programs}
                        teachers={teachers}
                        onManageMembers={(cId) => {
                            setTargetClassroomForAnggota(cId);
                            setActiveSection('anggota');
                        }}
                    />
                )}

                {activeSection === 'anggota' && (
                    <TabAnggota
                        classrooms={classrooms}
                        initialClassroomId={targetClassroomForAnggota}
                    />
                )}

                {activeSection === 'disiplin' && (
                    <TabDisiplin
                        violationTypes={violation_types}
                        disciplineSettings={discipline_settings}
                        attitudeAspects={attitude_aspects}
                    />
                )}

                {activeSection === 'direktori' && (
                    <>

                {/* ── Filter Bar Terpadu (Peran, Pencarian, Periode) ── */}
                <div className="bg-white p-3 sm:p-4 rounded-2xl border border-gray-200 shadow-2xs space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        {/* Tab Peran */}
                        <div className="inline-flex items-center p-1 rounded-xl bg-gray-100/90 gap-1 flex-wrap">
                            <button
                                id="filter-role-all"
                                onClick={() => updateParams({ role: 'all', page: 1 })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    filters.role === 'all'
                                        ? 'bg-white text-gray-900 shadow-xs'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Semua ({counts?.all?.toLocaleString() ?? 0})
                            </button>
                            <button
                                id="filter-role-guru"
                                onClick={() => updateParams({ role: 'guru', page: 1 })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    filters.role === 'guru'
                                        ? 'bg-white text-indigo-700 shadow-xs'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Guru ({counts?.guru?.toLocaleString() ?? 0})
                            </button>
                            <button
                                id="filter-role-siswa"
                                onClick={() => updateParams({ role: 'siswa', page: 1 })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    filters.role === 'siswa'
                                        ? 'bg-white text-emerald-700 shadow-xs'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Siswa ({counts?.siswa?.toLocaleString() ?? 0})
                            </button>
                            <button
                                id="filter-role-staff"
                                onClick={() => updateParams({ role: 'staff', page: 1 })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                                    filters.role === 'staff'
                                        ? 'bg-white text-purple-700 shadow-xs'
                                        : 'text-gray-600 hover:text-gray-900'
                                }`}
                            >
                                Staf ({counts?.staff?.toLocaleString() ?? 0})
                            </button>
                        </div>

                        {/* Kontrol Pencarian, Tahun Ajaran & Jumlah Data */}
                        <div className="flex flex-wrap items-center gap-2">
                            {/* Kotak Pencarian */}
                            <div className="relative flex-1 sm:w-64">
                                <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400 text-xs">
                                    <svg className="w-4 h-4 text-gray-400" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" /></svg>
                                </span>
                                <input
                                    id="master-search-input"
                                    type="text"
                                    placeholder="Cari nama, NIS, NIP..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-8 pr-7 py-2 text-xs rounded-xl border border-gray-200 bg-white text-gray-800 placeholder-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all outline-none"
                                />
                                {searchTerm && (
                                    <button
                                        onClick={() => {
                                            setSearchTerm('');
                                            updateParams({ search: '', page: 1 });
                                        }}
                                        className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-gray-400 hover:text-gray-600 text-xs"
                                        title="Hapus pencarian"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            {/* Dropdown Tahun Ajaran */}
                            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
                                <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">Tahun:</span>
                                <select
                                    id="academic-year-select"
                                    value={filters.academic_year_id}
                                    onChange={(e) => updateParams({ academic_year_id: Number(e.target.value), page: 1 })}
                                    className="text-xs font-bold text-gray-800 bg-transparent border-0 p-0 pr-5 focus:ring-0 cursor-pointer outline-none"
                                >
                                    {academic_years.map((year) => (
                                        <option key={year.id} value={year.id}>
                                            {year.name} {year.is_active ? '★' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Dropdown Kelas (Mapping siswa per kelas) */}
                            <div className="flex items-center gap-1.5 bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5">
                                <span className="text-[11px] font-medium text-gray-500 whitespace-nowrap">Kelas:</span>
                                <select
                                    id="classroom-select"
                                    value={filters.classroom_id ?? ''}
                                    onChange={(e) => {
                                        const raw = e.target.value;
                                        const nextVal = raw === 'unassigned' ? 'unassigned' : raw ? Number(raw) : null;
                                        updateParams({ classroom_id: nextVal, role: raw ? 'siswa' : filters.role, page: 1 });
                                    }}
                                    className="text-xs font-bold text-gray-800 bg-transparent border-0 p-0 pr-5 focus:ring-0 cursor-pointer outline-none"
                                >
                                    <option value="">Semua Kelas</option>
                                    <option value="unassigned">Tanpa Kelas / Berhenti &amp; Pindah</option>
                                    {classrooms.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            Kelas {c.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Dropdown Baris per Halaman */}
                            <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5">
                                <select
                                    id="per-page-select"
                                    value={filters.per_page}
                                    onChange={(e) => updateParams({ per_page: Number(e.target.value), page: 1 })}
                                    className="text-xs font-bold text-gray-800 bg-transparent border-0 p-0 pr-4 focus:ring-0 cursor-pointer outline-none"
                                >
                                    <option value={10}>10 / hal</option>
                                    <option value={25}>25 / hal</option>
                                    <option value={50}>50 / hal</option>
                                    <option value={100}>100 / hal</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>

                {/* ── Tabel Data Master (Bersih, Lega, Tanpa Kolom Redundan) ── */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 bg-gray-50/80 text-gray-600 text-[11px] font-bold uppercase tracking-wider">
                                    <th className="py-3.5 px-5 w-44">Identitas (NIS / NIP)</th>
                                    <th className="py-3.5 px-5">Nama Lengkap</th>
                                    <th className="py-3.5 px-4 text-center w-28">Peran</th>
                                    <th className="py-3.5 px-5">Penugasan / Kelas</th>
                                    <th className="py-3.5 px-5 text-right w-44">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                                {items.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-16 text-center text-gray-400">
                                            <div className="mx-auto mb-2 w-10 h-10 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center" aria-hidden="true"><svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" /></svg></div>
                                            <p className="font-semibold text-gray-600">Tidak ada data ditemukan</p>
                                            <p className="text-xs text-gray-400 mt-0.5">
                                                Coba sesuaikan kata kunci pencarian atau filter peran di atas.
                                            </p>
                                        </td>
                                    </tr>
                                ) : (
                                    items.data.map((item) => {
                                        const isSiswa = item.role === 'siswa';

                                        return (
                                            <tr
                                                key={item.id}
                                                onClick={() => {
                                                    if (isSiswa) {
                                                        openStudentGrades(item.raw_id, item.name);
                                                    }
                                                }}
                                                className={`transition-colors ${
                                                    isSiswa
                                                        ? 'hover:bg-emerald-50/40 cursor-pointer group'
                                                        : 'hover:bg-gray-50/70'
                                                }`}
                                                title={isSiswa ? `Klik baris untuk melihat riwayat nilai ${item.name}` : undefined}
                                            >
                                                {/* Nomor Induk / Identitas */}
                                                <td className="py-4 px-5 whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-mono font-semibold text-gray-800 text-xs">
                                                            {item.identity_number || item.code || '-'}
                                                        </span>
                                                        {item.code && item.code !== item.identity_number && (
                                                            <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-gray-100 text-gray-600 border border-gray-200">
                                                                {item.code}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Nama Lengkap & Avatar */}
                                                <td className="py-4 px-5">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold uppercase shrink-0 ${
                                                                item.role === 'guru'
                                                                    ? 'bg-indigo-100 text-indigo-700'
                                                                    : item.role === 'siswa'
                                                                    ? 'bg-emerald-100 text-emerald-700'
                                                                    : 'bg-purple-100 text-purple-700'
                                                            }`}
                                                        >
                                                            {item.name.slice(0, 2)}
                                                        </div>
                                                        <div>
                                                            <div className={`font-semibold text-sm ${
                                                                isSiswa
                                                                    ? 'text-gray-900 group-hover:text-emerald-700'
                                                                    : 'text-gray-900'
                                                            }`}>
                                                                {item.name}
                                                            </div>
                                                            {isSiswa && (
                                                                <span className="text-[11px] text-emerald-600 font-medium">
                                                                    Klik untuk riwayat nilai &rarr;
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Peran / Role */}
                                                <td className="py-4 px-4 text-center whitespace-nowrap">
                                                    {item.role === 'guru' && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>
                                                            Guru
                                                        </span>
                                                    )}
                                                    {item.role === 'siswa' && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                            Siswa
                                                        </span>
                                                    )}
                                                    {item.role === 'staff' && (
                                                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-700 border border-purple-200">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-purple-500"></span>
                                                            Staf
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Penugasan / Kelas */}
                                                <td className="py-4 px-5">
                                                    {item.role === 'guru' && (
                                                        <div className="flex flex-wrap gap-1.5 max-w-lg">
                                                            {item.subjects && item.subjects.length > 0 ? (
                                                                item.subjects.map((mapel, idx) => (
                                                                    <span
                                                                        key={idx}
                                                                        className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-indigo-50/80 text-indigo-800 border border-indigo-200"
                                                                    >
                                                                        {mapel}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="text-xs text-gray-400 italic">
                                                                    Belum ada mata pelajaran
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}

                                                    {item.role === 'siswa' && (
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            {item.student_is_active === false ? (
                                                                <>
                                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                        {item.student_status === 'pindah_sekolah'
                                                                            ? 'Pindah Sekolah'
                                                                            : item.student_status === 'lulus'
                                                                            ? 'Lulus'
                                                                            : 'Berhenti / Keluar'}
                                                                    </span>
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                                                        Arsip Riwayat
                                                                    </span>
                                                                </>
                                                            ) : !item.classroom_id ? (
                                                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                    Belum Masuk Kelas
                                                                </span>
                                                            ) : (
                                                                <>
                                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                        Kelas {item.classroom}
                                                                    </span>
                                                                    {item.enrollment_status && item.enrollment_status !== 'aktif' && (
                                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase">
                                                                            {item.enrollment_status.replace('_', ' ')}
                                                                        </span>
                                                                    )}
                                                                </>
                                                            )}
                                                        </div>
                                                    )}

                                                    {item.role === 'staff' && (
                                                        <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-800">
                                                            {item.position || 'Staf Sekolah'}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Aksi */}
                                                <td className="py-4 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                    {isSiswa ? (
                                                        <div className="inline-flex items-center justify-end gap-1.5">
                                                            {item.student_is_active !== false && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openEditStudent(item)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors cursor-pointer"
                                                                >
                                                                    <span>Ubah</span>
                                                                </button>
                                                            )}
                                                            <button
                                                                type="button"
                                                                onClick={() => openStudentGrades(item.raw_id, item.name)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                                                                title="Lihat Rapor & Nilai Siswa"
                                                            >
                                                                <span>Lihat Nilai</span>
                                                            </button>
                                                            {item.student_is_active !== false && !item.classroom_id && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openArchiveStudent(item)}
                                                                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                                                                    title="Hapus permanen dari daftar siswa aktif (tetap tersimpan di Master Data sebagai siswa berhenti/pindah)"
                                                                >
                                                                    <span>Hapus Permanen</span>
                                                                </button>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <span className="text-gray-300 font-mono">-</span>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* ── Footer & Pagination ── */}
                    <div className="px-5 py-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white">
                        {/* Ringkasan Jumlah Data */}
                        <div className="text-xs text-gray-500 font-medium">
                            Menampilkan <strong className="text-gray-800">{items.from}</strong> –{' '}
                            <strong className="text-gray-800">{items.to}</strong> dari{' '}
                            <strong className="text-gray-800">{items.total.toLocaleString()}</strong> data
                        </div>

                        {/* Pagination Numbers and Quick Jump */}
                        <div className="flex flex-wrap items-center gap-3">
                            {/* Page buttons */}
                            <div className="inline-flex items-center gap-1">
                                {/* Previous button */}
                                <button
                                    onClick={() => updateParams({ page: items.current_page - 1 })}
                                    disabled={items.current_page <= 1}
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                                        items.current_page <= 1
                                            ? 'text-gray-300 cursor-not-allowed'
                                            : 'text-gray-600 hover:bg-gray-100'
                                    }`}
                                    title="Halaman Sebelumnya"
                                >
                                    ‹
                                </button>

                                {/* Page numbers */}
                                {getPaginationRange().map((p, idx) => {
                                    if (p === '...') {
                                        return (
                                            <span
                                                key={`ellipsis-${idx}`}
                                                className="w-7 h-8 flex items-center justify-center text-xs text-gray-400 font-semibold"
                                            >
                                                ...
                                            </span>
                                        );
                                    }

                                    const isCurrent = p === items.current_page;
                                    return (
                                        <button
                                            key={`page-${p}`}
                                            onClick={() => updateParams({ page: Number(p) })}
                                            className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-bold transition-all ${
                                                isCurrent
                                                    ? 'bg-blue-600 text-white shadow-xs'
                                                    : 'text-gray-600 hover:bg-gray-100'
                                            }`}
                                        >
                                            {p}
                                        </button>
                                    );
                                })}

                                {/* Next button */}
                                <button
                                    onClick={() => updateParams({ page: items.current_page + 1 })}
                                    disabled={items.current_page >= items.last_page}
                                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors ${
                                        items.current_page >= items.last_page
                                            ? 'text-gray-300 cursor-not-allowed'
                                            : 'text-gray-600 hover:bg-gray-100'
                                    }`}
                                    title="Halaman Berikutnya"
                                >
                                    ›
                                </button>
                            </div>

                            {/* Go to page form */}
                            <form
                                onSubmit={handleGoToPage}
                                className="hidden sm:flex items-center gap-1.5 text-xs text-gray-500 pl-2 border-l border-gray-200"
                            >
                                <span>Go to page</span>
                                <input
                                    type="number"
                                    min={1}
                                    max={items.last_page}
                                    value={goToPageInput}
                                    onChange={(e) => setGoToPageInput(e.target.value)}
                                    placeholder={String(items.current_page)}
                                    className="w-12 h-7 px-1.5 text-center text-xs rounded-md border border-gray-200 bg-white text-gray-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-200 outline-none"
                                />
                                <button
                                    type="submit"
                                    className="text-xs font-bold text-gray-700 hover:text-blue-600 px-1 py-1"
                                >
                                    Go ›
                                </button>
                            </form>
                        </div>
                    </div>
                </div>
                    </>
                )}
            </div>

            {/* ── MODAL TAMBAH / UBAH SISWA ── */}
            {showStudentModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-2xs"
                    onClick={() => setShowStudentModal(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="text-base font-bold">
                                {editingStudent ? `Ubah Data Siswa` : 'Tambah Siswa Baru'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowStudentModal(false)}
                                className="text-slate-300 hover:text-white font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitStudent} className="p-6 space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1">
                                        NIS *
                                    </label>
                                    <input
                                        type="text"
                                        value={studentForm.nis}
                                        onChange={(e) => setStudentForm({ ...studentForm, nis: e.target.value })}
                                        placeholder="Contoh: 2026001"
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono font-bold"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1">
                                        NISN (Opsional)
                                    </label>
                                    <input
                                        type="text"
                                        value={studentForm.nisn}
                                        onChange={(e) => setStudentForm({ ...studentForm, nisn: e.target.value })}
                                        placeholder="Contoh: 0081234567"
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold uppercase text-gray-600 mb-1">
                                    Nama Lengkap Siswa *
                                </label>
                                <input
                                    type="text"
                                    value={studentForm.name}
                                    onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                                    placeholder="Nama lengkap siswa"
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold"
                                    required
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1">
                                        Jenis Kelamin *
                                    </label>
                                    <select
                                        value={studentForm.gender}
                                        onChange={(e) =>
                                            setStudentForm({
                                                ...studentForm,
                                                gender: e.target.value as 'L' | 'P',
                                            })
                                        }
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold"
                                    >
                                        <option value="L">Laki-laki (L)</option>
                                        <option value="P">Perempuan (P)</option>
                                    </select>
                                </div>

                                {!editingStudent && (
                                    <div>
                                        <label className="block font-bold uppercase text-gray-600 mb-1">
                                            Kelas Awal (Opsional)
                                        </label>
                                        <select
                                            value={studentForm.classroom_id}
                                            onChange={(e) =>
                                                setStudentForm({ ...studentForm, classroom_id: e.target.value })
                                            }
                                            className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold"
                                        >
                                            <option value="">-- Belum Masuk Kelas --</option>
                                            {classrooms.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    Kelas {c.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowStudentModal(false)}
                                    className="px-4 py-2 rounded-xl font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingStudent}
                                    className="px-4 py-2 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {savingStudent ? 'Menyimpan...' : editingStudent ? 'Simpan Perubahan' : 'Tambah Siswa'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── MODAL HAPUS PERMANEN / ARSIP SISWA BERHENTI / PINDAH ── */}
            {archivingStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Hapus Permanen dari Siswa Aktif</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {archivingStudent.name} (NIS: {archivingStudent.nis || archivingStudent.code || '-'})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setArchivingStudent(null)}
                                className="cursor-pointer w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitArchive} className="p-5 space-y-4 text-xs">
                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
                                Siswa ini akan <b>dinonaktifkan permanen</b> dan tidak lagi muncul di daftar siswa aktif maupun kandidat anggota kelas. Namun data siswa serta riwayat nilai/pelanggarannya <b>tetap tersimpan di Master Data</b> sebagai siswa berhenti atau pindah.
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1.5">Status Akhir Siswa *</label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setArchiveStatus('keluar')}
                                        className={`cursor-pointer p-3 rounded-xl border text-left transition-all ${
                                            archiveStatus === 'keluar'
                                                ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-900'
                                                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                        }`}
                                    >
                                        <p className="font-extrabold">Berhenti / Keluar</p>
                                        <p className="text-[11px] opacity-75 mt-0.5">Mengundurkan diri / berhenti sekolah</p>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setArchiveStatus('pindah_sekolah')}
                                        className={`cursor-pointer p-3 rounded-xl border text-left transition-all ${
                                            archiveStatus === 'pindah_sekolah'
                                                ? 'bg-rose-50 border-rose-500 ring-2 ring-rose-500/20 text-rose-900'
                                                : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                                        }`}
                                    >
                                        <p className="font-extrabold">Pindah Sekolah</p>
                                        <p className="text-[11px] opacity-75 mt-0.5">Mutasi keluar ke sekolah lain</p>
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label className="block font-bold text-gray-700 mb-1.5">Keterangan / Alasan (Opsional)</label>
                                <textarea
                                    rows={2}
                                    maxLength={500}
                                    value={archiveReason}
                                    onChange={(e) => setArchiveReason(e.target.value)}
                                    placeholder="Misal: Pindah mengikuti orang tua ke luar kota..."
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 outline-none"
                                />
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setArchivingStudent(null)}
                                    className="cursor-pointer px-4 py-2 rounded-xl font-bold text-gray-600 hover:bg-gray-100"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingArchive}
                                    className="cursor-pointer px-4 py-2 rounded-xl font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50"
                                >
                                    {submittingArchive ? 'Memproses...' : 'Hapus Permanen (Arsipkan)'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ── MODAL NILAI SISWA (KHUSUS TAHUN AJARAN INI) ── */}
            {showGradesModal && (
                <div className="fixed inset-0 z-50 overflow-y-auto">
                    {/* Backdrop */}
                    <div
                        className="fixed inset-0 bg-gray-900/60 backdrop-blur-xs transition-opacity"
                        onClick={closeGradesModal}
                    />

                    <div className="flex min-h-full items-center justify-center p-3 sm:p-4 lg:p-6">
                        <div
                            className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden transform transition-all flex flex-col max-h-[92vh]"
                            onClick={(e) => e.stopPropagation()}
                        >
                            {/* Modal Header */}
                            <div className="bg-gradient-to-r from-emerald-600 to-teal-700 text-white p-5 sm:p-6 shrink-0 relative overflow-hidden">
                                <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />

                                <div className="flex items-start justify-between gap-4 relative z-10">
                                    <div className="flex items-center gap-3.5">
                                        <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-sm border border-white/30 flex items-center justify-center text-white text-lg font-black uppercase shadow-xs">
                                            {selectedStudentForGrades?.name.slice(0, 2) || 'SI'}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white">
                                                    {gradesData?.student?.name || selectedStudentForGrades?.name}
                                                </h3>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-emerald-400/30 text-emerald-100 border border-emerald-300/30">
                                                    Siswa
                                                </span>
                                            </div>
                                            <p className="text-xs text-emerald-100/90 font-medium mt-0.5 flex flex-wrap items-center gap-2">
                                                <span>NIS: {gradesData?.student?.nis || '-'}</span>
                                                {gradesData?.student?.nisn && <span>• NISN: {gradesData.student.nisn}</span>}
                                                <span>• Kelas: {gradesData?.student?.classroom || '-'}</span>
                                            </p>
                                        </div>
                                    </div>

                                    {/* Close Button */}
                                    <button
                                        onClick={closeGradesModal}
                                        className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition-colors cursor-pointer"
                                        title="Tutup (Esc)"
                                    >
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>

                                {/* Banner Keterangan Khusus Tahun Ajaran Ini */}
                                <div className="mt-4 pt-3 border-t border-white/20 flex flex-wrap items-center justify-between text-xs text-emerald-100 gap-2">
                                    <div className="flex items-center gap-1.5 font-medium">
                                        <svg className="w-4 h-4 text-emerald-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <span>
                                            Riwayat Nilai Sepanjang Tahun Ajaran:{' '}
                                            <strong className="text-white underline decoration-emerald-300 underline-offset-2">
                                                {gradesData?.academic_year?.name || selected_academic_year?.name}
                                            </strong>
                                        </span>
                                    </div>
                                    <span className="text-[11px] bg-black/20 px-2.5 py-0.5 rounded-full font-semibold border border-white/10">
                                        Khusus Tahun Ajaran Terpilih
                                    </span>
                                </div>
                            </div>

                            {/* Modal Body */}
                            <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-gray-50/50">
                                {loadingGrades ? (
                                    <div className="py-20 flex flex-col items-center justify-center text-center">
                                        <div className="w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
                                        <p className="text-sm font-bold text-gray-700">Memuat data nilai siswa...</p>
                                        <p className="text-xs text-gray-400 mt-0.5">
                                            Mengambil riwayat nilai sepanjang tahun ajaran {selected_academic_year?.name}.
                                        </p>
                                    </div>
                                ) : !gradesData || gradesData.summary.total_grades === 0 ? (
                                    <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center my-6 shadow-2xs">
                                        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-50 flex items-center justify-center text-2xl mb-3 text-emerald-600">
                                            <svg className="w-5 h-5 text-slate-600" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" /></svg>
                                        </div>
                                        <h4 className="text-base font-bold text-gray-800">
                                            Belum Ada Nilai di Tahun Ajaran Ini
                                        </h4>
                                        <p className="text-xs text-gray-500 max-w-md mx-auto mt-1 leading-relaxed">
                                            Siswa <strong>{selectedStudentForGrades?.name}</strong> belum memiliki catatan tugas,
                                            ulangan harian, PTS, atau PAS pada Tahun Ajaran{' '}
                                            <strong>{gradesData?.academic_year?.name || selected_academic_year?.name}</strong>.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        {/* 4 Summary Stats Cards */}
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                            {/* Rata-Rata Nilai */}
                                            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
                                                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                                                    Rata-Rata Nilai
                                                </div>
                                                <div className="text-2xl font-black text-gray-900 flex items-baseline gap-1">
                                                    <span>{gradesData.summary.average}</span>
                                                    <span className="text-xs font-semibold text-gray-400">/ 100</span>
                                                </div>
                                                <div className="text-[11px] text-emerald-600 font-semibold mt-1 flex items-center gap-1">
                                                    <span>★ Dari {gradesData.summary.subjects_count} Mata Pelajaran</span>
                                                </div>
                                            </div>

                                            {/* Total Penilaian */}
                                            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
                                                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                                                    Total Penilaian
                                                </div>
                                                <div className="text-2xl font-black text-blue-600">
                                                    {gradesData.summary.total_grades}
                                                </div>
                                                <div className="text-[11px] text-gray-400 font-medium mt-1">
                                                    Tugas, UH, PTS & PAS
                                                </div>
                                            </div>

                                            {/* Tertinggi / Terendah */}
                                            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
                                                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                                                    Rentang Nilai
                                                </div>
                                                <div className="text-sm font-bold text-gray-800 space-y-0.5 mt-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-gray-400">Tertinggi:</span>
                                                        <span className="font-extrabold text-emerald-600">{gradesData.summary.highest}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-xs">
                                                        <span className="text-gray-400">Terendah:</span>
                                                        <span className="font-extrabold text-rose-600">{gradesData.summary.lowest}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Di Bawah KKM */}
                                            <div className="bg-white p-3.5 rounded-2xl border border-gray-200 shadow-2xs">
                                                <div className="text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                                                    Di Bawah KKM
                                                </div>
                                                <div className={`text-2xl font-black ${
                                                    gradesData.summary.under_kkm_count > 0 ? 'text-amber-600' : 'text-emerald-600'
                                                }`}>
                                                    {gradesData.summary.under_kkm_count}
                                                </div>
                                                <div className="text-[11px] text-gray-400 font-medium mt-1">
                                                    {gradesData.summary.under_kkm_count > 0 ? 'Perlu perbaikan nilai' : 'Semua nilai tuntas'}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Filter Semester & View Mode Bar */}
                                        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-gray-200 shadow-2xs">
                                            {/* Semester Filter Tabs */}
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider px-2">
                                                    Semester:
                                                </span>
                                                <button
                                                    onClick={() => setGradesSemesterFilter('all')}
                                                    className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                                                        gradesSemesterFilter === 'all'
                                                            ? 'bg-emerald-600 text-white shadow-2xs'
                                                            : 'text-gray-600 hover:bg-gray-100'
                                                    }`}
                                                >
                                                    Sepanjang Tahun (Semua)
                                                </button>
                                                {gradesData.semesters.map((sem) => (
                                                    <button
                                                        key={sem.id}
                                                        onClick={() => setGradesSemesterFilter(sem.id)}
                                                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                                                            gradesSemesterFilter === sem.id
                                                                ? 'bg-emerald-600 text-white shadow-2xs'
                                                                : 'text-gray-600 hover:bg-gray-100'
                                                        }`}
                                                    >
                                                        {sem.name}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* View Mode Toggle: Subject vs Chronological List */}
                                            <div className="flex items-center bg-gray-100 p-0.5 rounded-xl border border-gray-200">
                                                <button
                                                    onClick={() => setGradesViewMode('subject')}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                                        gradesViewMode === 'subject'
                                                            ? 'bg-white text-gray-800 shadow-2xs'
                                                            : 'text-gray-500 hover:text-gray-800'
                                                    }`}
                                                >
                                                    Per Mata Pelajaran
                                                </button>
                                                <button
                                                    onClick={() => setGradesViewMode('list')}
                                                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                                        gradesViewMode === 'list'
                                                            ? 'bg-white text-gray-800 shadow-2xs'
                                                            : 'text-gray-500 hover:text-gray-800'
                                                    }`}
                                                >
                                                    Daftar Lengkap ({filteredAllGrades.length})
                                                </button>
                                            </div>
                                        </div>

                                        {/* View Mode: Grouped By Subject */}
                                        {gradesViewMode === 'subject' ? (
                                            <div className="space-y-4">
                                                {filteredBySubject.length === 0 ? (
                                                    <div className="bg-white rounded-2xl border border-gray-200 p-6 text-center text-gray-400 text-xs">
                                                        Tidak ada penilaian untuk semester yang dipilih.
                                                    </div>
                                                ) : (
                                                    filteredBySubject.map((subjectGroup) => (
                                                        <div
                                                            key={subjectGroup.subject_id}
                                                            className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden"
                                                        >
                                                            {/* Subject Header Card */}
                                                            <div className="px-5 py-3.5 bg-gray-50/80 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                                                                <div className="flex items-center gap-2.5">
                                                                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                                                                    <h5 className="text-sm font-bold text-gray-900">
                                                                        {subjectGroup.subject_name}
                                                                    </h5>
                                                                    <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-600 text-[10px] font-mono border border-gray-200">
                                                                        {subjectGroup.subject_code}
                                                                    </span>
                                                                    <span className="text-xs text-gray-400 font-medium">
                                                                        (KKM: {subjectGroup.kkm})
                                                                    </span>
                                                                </div>

                                                                <div className="flex items-center gap-2">
                                                                    <span className="text-xs text-gray-500 font-medium">
                                                                        Rata-rata:
                                                                    </span>
                                                                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${
                                                                        subjectGroup.is_passed
                                                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                            : 'bg-rose-50 text-rose-700 border-rose-200'
                                                                    }`}>
                                                                        {subjectGroup.average} {subjectGroup.is_passed ? '✓ Tuntas' : '✗ Di Bawah KKM'}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {/* Grades Table for this subject */}
                                                            <div className="overflow-x-auto">
                                                                <table className="w-full text-left text-xs">
                                                                    <thead>
                                                                        <tr className="border-b border-gray-100 text-[10px] uppercase font-bold text-gray-400 bg-gray-50/30">
                                                                            <th className="py-2.5 px-4">Jenis Penilaian</th>
                                                                            <th className="py-2.5 px-3">Semester</th>
                                                                            <th className="py-2.5 px-3">Tanggal</th>
                                                                            <th className="py-2.5 px-3">Guru Penilai</th>
                                                                            <th className="py-2.5 px-3 text-right">Nilai / Maks</th>
                                                                            <th className="py-2.5 px-4 text-center">Status</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-gray-100">
                                                                        {subjectGroup.grades.map((g) => (
                                                                            <tr key={g.id} className="hover:bg-gray-50/60 transition-colors">
                                                                                <td className="py-2.5 px-4 font-bold text-gray-800">
                                                                                    <div className="flex items-center gap-2">
                                                                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                                                                            g.type === 'tugas' ? 'bg-blue-100 text-blue-700' :
                                                                                            g.type === 'uh' ? 'bg-indigo-100 text-indigo-700' :
                                                                                            g.type === 'pts' ? 'bg-amber-100 text-amber-700' :
                                                                                            'bg-purple-100 text-purple-700'
                                                                                        }`}>
                                                                                            {g.type}
                                                                                        </span>
                                                                                        <span>{g.label}</span>
                                                                                    </div>
                                                                                </td>
                                                                                <td className="py-2.5 px-3 text-gray-600">
                                                                                    {g.semester_name}
                                                                                </td>
                                                                                <td className="py-2.5 px-3 text-gray-500 font-mono text-[11px]">
                                                                                    {g.date || '-'}
                                                                                </td>
                                                                                <td className="py-2.5 px-3 text-gray-600">
                                                                                    {g.teacher_name || '-'}
                                                                                </td>
                                                                                <td className="py-2.5 px-3 text-right font-mono font-extrabold text-sm">
                                                                                    <span className={g.is_under_kkm ? 'text-rose-600' : 'text-gray-900'}>
                                                                                        {g.score}
                                                                                    </span>
                                                                                    <span className="text-gray-400 font-normal text-xs"> / {g.max_score}</span>
                                                                                </td>
                                                                                <td className="py-2.5 px-4 text-center">
                                                                                    {g.is_under_kkm ? (
                                                                                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                                            Di Bawah KKM
                                                                                        </span>
                                                                                    ) : (
                                                                                        <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                                            Tuntas
                                                                                        </span>
                                                                                    )}
                                                                                </td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    ))
                                                )}
                                            </div>
                                        ) : (
                                            /* View Mode: Chronological All Grades List */
                                            <div className="bg-white rounded-2xl border border-gray-200 shadow-2xs overflow-hidden">
                                                <div className="overflow-x-auto">
                                                    <table className="w-full text-left text-xs">
                                                        <thead>
                                                            <tr className="border-b border-gray-100 text-[10px] uppercase font-bold text-gray-400 bg-gray-50/50">
                                                                <th className="py-3 px-4">Mata Pelajaran</th>
                                                                <th className="py-3 px-3">Jenis & Label</th>
                                                                <th className="py-3 px-3">Semester</th>
                                                                <th className="py-3 px-3">Tanggal</th>
                                                                <th className="py-3 px-3">Guru</th>
                                                                <th className="py-3 px-3 text-right">Nilai</th>
                                                                <th className="py-3 px-4 text-center">Status</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-gray-100">
                                                            {filteredAllGrades.map((g) => (
                                                                <tr key={g.id} className="hover:bg-gray-50/60 transition-colors">
                                                                    <td className="py-2.5 px-4 font-bold text-gray-900">
                                                                        {g.subject_name}
                                                                    </td>
                                                                    <td className="py-2.5 px-3">
                                                                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase mr-1.5 ${
                                                                            g.type === 'tugas' ? 'bg-blue-100 text-blue-700' :
                                                                            g.type === 'uh' ? 'bg-indigo-100 text-indigo-700' :
                                                                            g.type === 'pts' ? 'bg-amber-100 text-amber-700' :
                                                                            'bg-purple-100 text-purple-700'
                                                                        }`}>
                                                                            {g.type}
                                                                        </span>
                                                                        <span className="font-semibold text-gray-700">{g.label}</span>
                                                                    </td>
                                                                    <td className="py-2.5 px-3 text-gray-600">{g.semester_name}</td>
                                                                    <td className="py-2.5 px-3 font-mono text-[11px] text-gray-500">{g.date || '-'}</td>
                                                                    <td className="py-2.5 px-3 text-gray-600">{g.teacher_name || '-'}</td>
                                                                    <td className="py-2.5 px-3 text-right font-mono font-extrabold text-sm">
                                                                        <span className={g.is_under_kkm ? 'text-rose-600' : 'text-gray-900'}>
                                                                            {g.score}
                                                                        </span>
                                                                        <span className="text-gray-400 font-normal text-xs"> / {g.max_score}</span>
                                                                    </td>
                                                                    <td className="py-2.5 px-4 text-center">
                                                                        {g.is_under_kkm ? (
                                                                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                                Di Bawah KKM
                                                                            </span>
                                                                        ) : (
                                                                            <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                                                Tuntas
                                                                            </span>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            {/* Modal Footer */}
                            <div className="px-6 py-4 bg-white border-t border-gray-100 flex items-center justify-between shrink-0">
                                <span className="text-xs text-gray-400">
                                    Menampilkan nilai khusus Tahun Ajaran <strong>{gradesData?.academic_year?.name || selected_academic_year?.name}</strong>.
                                </span>
                                <button
                                    onClick={closeGradesModal}
                                    className="px-5 py-2 rounded-xl text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}



            {/* Modal Pengaturan Bobot Penilaian Semester & KKM Tingkat (M2 3NF) */}
            {showConfigModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
                    <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[90vh] flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Pengaturan Akademik: Bobot Nilai & KKM Tingkat</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Konfigurasi perhitungan nilai akhir rapor (Tahun Ajaran {selected_academic_year?.name})
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Tutup modal pengaturan akademik"
                                onClick={() => setShowConfigModal(false)}
                                className="text-gray-400 hover:text-gray-600 text-lg leading-none px-2 py-1"
                            >
                                ×
                            </button>
                        </div>

                        <div className="px-6 pt-4 border-b border-gray-100 flex gap-2">
                            <button
                                type="button"
                                onClick={() => setConfigTab('bobot')}
                                className={`px-4 py-2 rounded-t-xl text-xs font-bold border-b-2 transition-colors ${
                                    configTab === 'bobot'
                                        ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                                        : 'border-transparent text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                Bobot Komponen Penilaian Semester
                            </button>
                            <button
                                type="button"
                                onClick={() => setConfigTab('kkm')}
                                className={`px-4 py-2 rounded-t-xl text-xs font-bold border-b-2 transition-colors ${
                                    configTab === 'kkm'
                                        ? 'border-indigo-600 text-indigo-700 bg-indigo-50/50'
                                        : 'border-transparent text-gray-500 hover:text-gray-800'
                                }`}
                            >
                                Standar KKM Per Tingkat (X, XI, XII)
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto flex-1">
                            {configTab === 'bobot' ? (
                                <form onSubmit={submitGradingRules} className="space-y-4">
                                    <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800 flex items-center justify-between">
                                        <span>Atur persentase bobot tiap jenis penilaian untuk perhitungan nilai akhir otomatis.</span>
                                        <span className={`font-extrabold px-2.5 py-1 rounded-lg ${totalWeight === 100 ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                                            Total Bobot: {totalWeight}%
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        {rulesForm.map((r, idx) => (
                                            <div key={r.code} className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 flex items-center justify-between gap-3">
                                                <div>
                                                    <p className="text-sm font-bold text-gray-800">{r.name}</p>
                                                    <p className="text-xs text-gray-500 uppercase font-mono">Kode: {r.code}</p>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100}
                                                        aria-label={`Bobot ${r.name}`}
                                                        value={r.weight}
                                                        onChange={(e) => {
                                                            const next = [...rulesForm];
                                                            next[idx] = { ...r, weight: Number(e.target.value) };
                                                            setRulesForm(next);
                                                        }}
                                                        className="w-20 h-10 text-center font-bold rounded-xl border border-gray-300 bg-white text-sm text-gray-900"
                                                    />
                                                    <span className="text-xs font-bold text-gray-600">%</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                        <button type="button" onClick={() => setShowConfigModal(false)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">
                                            Tutup
                                        </button>
                                        <button type="submit" disabled={savingConfig} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                                            {savingConfig ? 'Menyimpan...' : 'Simpan Bobot Semester'}
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <form onSubmit={submitSubjectStandards} className="space-y-4">
                                    <div className="overflow-x-auto rounded-xl border border-gray-200 max-h-80">
                                        <table className="min-w-full text-xs">
                                            <thead>
                                                <tr className="bg-gray-100 text-gray-600 font-bold uppercase border-b border-gray-200">
                                                    <th className="py-2.5 px-3 text-left">Mata Pelajaran</th>
                                                    <th className="py-2.5 px-3 text-center w-28">KKM Default</th>
                                                    {class_levels.map((cl) => (
                                                        <th key={cl.id} className="py-2.5 px-3 text-center w-28">Tingkat {cl.name}</th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {standardsForm.map((sub, sIdx) => (
                                                    <tr key={sub.id} className="hover:bg-gray-50">
                                                        <td className="py-2 px-3 font-semibold text-gray-800">
                                                            {sub.name} <span className="text-gray-400 font-mono">({sub.code})</span>
                                                        </td>
                                                        <td className="py-2 px-3 text-center">
                                                            <input
                                                                type="number"
                                                                min={0}
                                                                max={100}
                                                                aria-label={`KKM default ${sub.name}`}
                                                                value={sub.default_kkm}
                                                                onChange={(e) => {
                                                                    const next = [...standardsForm];
                                                                    next[sIdx] = { ...sub, default_kkm: Number(e.target.value) };
                                                                    setStandardsForm(next);
                                                                }}
                                                                className="w-20 h-9 text-center font-bold rounded-lg border border-gray-300 bg-white text-xs"
                                                            />
                                                        </td>
                                                        {class_levels.map((cl) => (
                                                            <td key={cl.id} className="py-2 px-3 text-center">
                                                                <input
                                                                    type="number"
                                                                    min={0}
                                                                    max={100}
                                                                    aria-label={`KKM ${sub.name} tingkat ${cl.name}`}
                                                                    value={sub.level_kkms[cl.id] ?? sub.default_kkm}
                                                                    onChange={(e) => {
                                                                        const next = [...standardsForm];
                                                                        next[sIdx] = {
                                                                            ...sub,
                                                                            level_kkms: {
                                                                                ...sub.level_kkms,
                                                                                [cl.id]: Number(e.target.value),
                                                                            },
                                                                        };
                                                                        setStandardsForm(next);
                                                                    }}
                                                                    className="w-20 h-9 text-center font-bold rounded-lg border border-indigo-200 bg-indigo-50/40 text-xs"
                                                                />
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                                        <button type="button" onClick={() => setShowConfigModal(false)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">
                                            Tutup
                                        </button>
                                        <button type="submit" disabled={savingConfig} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                                            {savingConfig ? 'Menyimpan...' : 'Simpan Standar KKM'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Riwayat Aktivitas & Audit Sistem telah dipindahkan ke halaman tersendiri: /admin/audit */}
        </AuthenticatedLayout>
    );
}
