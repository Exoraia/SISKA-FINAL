import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

// ───────────────────────────── Types ─────────────────────────────


interface AssignmentItem {
    id: number;
    teacher_id: number;
    teacher_name: string;
    teacher_nip: string | null;
    teacher_code: string | null;
    subject_id: number;
    subject_name: string;
    subject_code: string | null;
    subject_kkm: number | null;
    classroom_id: number;
    classroom_name: string;
    semester_name: string;
}

interface GroupedTeachingItem {
    teacher_id: number;
    teacher_name: string;
    teacher_nip: string | null;
    teacher_code: string | null;
    subject_id: number;
    subject_name: string;
    subject_code: string | null;
    subject_kkm: number | null;
    classrooms: { id: number; classroom_id: number; name: string }[];
}

interface TeacherOption {
    id: number;
    name: string;
    nip: string | null;
    code: string | null;
    role: string;
    is_piket: boolean;
    is_wali: boolean;
}

interface SubjectOption {
    id: number;
    name: string;
    code: string;
    kkm: number | null;
}

interface ClassroomOption {
    id: number;
    name: string;
    homeroom_teacher_id: number | null;
    homeroom_teacher_name: string | null;
    homeroom_teacher_code: string | null;
}

interface Props {
    assignments: AssignmentItem[];
    groupedTeaching: GroupedTeachingItem[];
    teachers: TeacherOption[];
    subjects: SubjectOption[];
    classrooms: ClassroomOption[];
    activeSemester: { id: number; name: string } | null;
    filters: {
        teacher_id: string;
        subject_id: string;
        classroom_id: string;
    };
}

// ───────────────────────────── Styling ─────────────────────────────

const CARD = 'rounded-2xl bg-white border border-gray-100 shadow-sm';
const INPUT = 'w-full h-[42px] rounded-xl border border-gray-300 bg-white text-sm text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 px-3.5 shadow-xs transition-all outline-none';
const LABEL = 'block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5';

export default function Guru({
    assignments = [],
    groupedTeaching = [],
    teachers = [],
    subjects = [],
    classrooms = [],
    activeSemester,
    filters,
}: Props) {
    const { errors } = usePage().props as any;

    // Map lookup cepat untuk sel matriks chart: `${classroom_id}_${subject_id}` -> AssignmentItem[]
    const assignmentMap = useMemo(() => {
        const map = new Map<string, AssignmentItem[]>();
        for (const a of assignments) {
            const key = `${a.classroom_id}_${a.subject_id}`;
            if (!map.has(key)) {
                map.set(key, []);
            }
            map.get(key)!.push(a);
        }
        return map;
    }, [assignments]);

    // Modal Tambah Penugasan Mapel
    const [showAddMapel, setShowAddMapel] = useState(false);
    const [isFromCell, setIsFromCell] = useState(false);
    const [formMapel, setFormMapel] = useState({
        user_id: '',
        subject_id: '',
        classroom_ids: [] as number[],
    });

    // Search Bar Guru Pengampu (Layar Penuh Penugasan)
    const [teacherSearch, setTeacherSearch] = useState('');
    const searchInputRef = useRef<HTMLInputElement>(null);

    // Auto-focus search input saat berpindah ke layar penuh penugasan
    useEffect(() => {
        if (showAddMapel) {
            const timer = setTimeout(() => {
                searchInputRef.current?.focus();
            }, 80);
            return () => clearTimeout(timer);
        }
    }, [showAddMapel]);

    // Keyboard shortcut: Escape untuk membatalkan dan kembali ke bagan matriks
    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape' && showAddMapel) {
                setShowAddMapel(false);
                setTeacherSearch('');
            }
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showAddMapel]);

    // Filter rekomendasi guru berdasarkan nama, kode, atau NIP
    const recommendedTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        if (!q) {
            return teachers;
        }
        return teachers.filter((t) => {
            const nameMatch = t.name.toLowerCase().includes(q);
            const codeMatch = t.code ? t.code.toLowerCase().includes(q) : false;
            const nipMatch = t.nip ? t.nip.includes(q) : false;
            return nameMatch || codeMatch || nipMatch;
        });
    }, [teachers, teacherSearch]);

    // Highlight helper untuk kata kunci yang dicari
    const highlightMatch = (text: string, query: string) => {
        if (!query.trim()) return text;
        const q = query.trim().toLowerCase();
        const idx = text.toLowerCase().indexOf(q);
        if (idx === -1) return text;
        const before = text.slice(0, idx);
        const match = text.slice(idx, idx + q.length);
        const after = text.slice(idx + q.length);
        return (
            <>
                {before}
                <mark className="bg-amber-200 text-amber-950 rounded-xs px-0.5 font-black">{match}</mark>
                {after}
            </>
        );
    };

    // Data mata pelajaran dan kelas terpilih untuk tampilan teks informatif
    const selectedSubject = useMemo(() => {
        return subjects.find((s) => String(s.id) === String(formMapel.subject_id));
    }, [subjects, formMapel.subject_id]);

    const selectedClassroom = useMemo(() => {
        if (formMapel.classroom_ids.length === 0) return null;
        return classrooms.find((c) => c.id === formMapel.classroom_ids[0]);
    }, [classrooms, formMapel.classroom_ids]);

    const selectedTeacher = useMemo(() => {
        return teachers.find((t) => String(t.id) === String(formMapel.user_id));
    }, [teachers, formMapel.user_id]);

    // Delete Assignment Modal
    const [deleteTarget, setDeleteTarget] = useState<AssignmentItem | null>(null);
    const [deletingAssignment, setDeletingAssignment] = useState(false);

    // Processing states
    const [saving, setSaving] = useState(false);

    // Handle submit tambah penugasan mapel
    const handleSaveMapel = (e: React.FormEvent) => {
        e.preventDefault();
        if (saving || !formMapel.user_id || !formMapel.subject_id || formMapel.classroom_ids.length === 0) return;

        setSaving(true);
        router.post(
            route('admin.guru.mapel.store'),
            {
                user_id: Number(formMapel.user_id),
                subject_id: Number(formMapel.subject_id),
                classroom_ids: formMapel.classroom_ids,
            },
            {
                preserveScroll: true,
                onFinish: () => setSaving(false),
                onSuccess: () => {
                    setShowAddMapel(false);
                    setFormMapel({ user_id: '', subject_id: '', classroom_ids: [] });
                    setTeacherSearch('');
                },
            },
        );
    };

    // Handle delete assignment
    const handleDeleteAssignment = (item: AssignmentItem) => {
        if (deletingAssignment) return;
        setDeletingAssignment(true);
        router.delete(route('admin.guru.mapel.destroy', item.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeletingAssignment(false);
                setDeleteTarget(null);
            },
            onError: () => {
                setDeletingAssignment(false);
            },
        });
    };

    // Toggle kelas di modal penugasan
    const toggleClassroomSelection = (classId: number) => {
        setFormMapel((prev) => {
            const exists = prev.classroom_ids.includes(classId);
            return {
                ...prev,
                classroom_ids: exists
                    ? prev.classroom_ids.filter((id) => id !== classId)
                    : [...prev.classroom_ids, classId],
            };
        });
    };

    // Pilih semua kelas
    const selectAllClassrooms = () => {
        setFormMapel((prev) => ({
            ...prev,
            classroom_ids: classrooms.map((c) => c.id),
        }));
    };

    // Kosongkan pilihan kelas
    const clearAllClassrooms = () => {
        setFormMapel((prev) => ({
            ...prev,
            classroom_ids: [],
        }));
    };

    return (
        <AuthenticatedLayout header="Kelola Guru">
            <Head title={showAddMapel ? 'Penugasan Guru Mapel' : 'Kelola Guru & Penugasan Mapel'} />

            <div className="p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
                {showAddMapel ? (
                    /* ============================================================== */
                    /* TAMPILAN 1 LAYAR PENUH: FORM PENUGASAN GURU MAPEL             */
                    /* ============================================================== */
                    <form onSubmit={handleSaveMapel} className="space-y-6 animate-fade-in">
                        {/* Header & Navigasi Kembali */}
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-gray-200">
                            <div className="flex items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddMapel(false);
                                        setTeacherSearch('');
                                    }}
                                    className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 hover:text-gray-900 transition-all shadow-2xs cursor-pointer group"
                                    title="Kembali ke bagan matriks"
                                >
                                    <span className="transition-transform group-hover:-translate-x-0.5 font-bold">←</span>
                                    <span>Kembali ke Bagan</span>
                                </button>
                                <div>
                                    <h1 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight flex items-center gap-2">

                                        <span>{isFromCell ? 'Tugaskan Guru Pengampu' : 'Tambah Penugasan Guru Mapel'}</span>
                                    </h1>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {isFromCell
                                            ? `Tentukan guru pengampu untuk mata pelajaran ${selectedSubject?.name || ''} di Kelas ${selectedClassroom?.name || ''}.`
                                            : 'Alokasikan guru mata pelajaran ke rombel kelas pada semester aktif.'}
                                    </p>
                                </div>
                            </div>

                            {selectedTeacher && (
                                <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs shadow-2xs">
                                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                                        ✓
                                    </span>
                                    <div>
                                        <p className="text-[10px] uppercase font-bold text-emerald-700">Guru Terpilih</p>
                                        <p className="text-xs font-extrabold text-emerald-950 truncate max-w-[220px]">
                                            {selectedTeacher.name}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setFormMapel((prev) => ({ ...prev, user_id: '' }))}
                                        className="text-gray-400 hover:text-rose-600 text-xs font-bold ml-1 p-1 cursor-pointer"
                                        title="Ganti guru"
                                    >
                                        ✕
                                    </button>
                                </div>
                            )}
                        </div>

                        {/* Parameter Penugasan (Mapel & Kelas) */}
                        {isFromCell ? (
                            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-2xs">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3 flex items-center gap-1.5">

                                    <span>Target Penugasan Terpilih</span>
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 block">
                                            Mata Pelajaran
                                        </span>
                                        <p className="text-base sm:text-lg font-black text-indigo-950 mt-1">
                                            {selectedSubject?.name || 'Mata Pelajaran'}
                                        </p>
                                        <div className="flex items-center gap-2 mt-2">
                                            {selectedSubject?.code && (
                                                <span className="px-2 py-0.5 rounded-lg text-xs font-mono font-bold bg-indigo-200/80 text-indigo-900">
                                                    {selectedSubject.code}
                                                </span>
                                            )}
                                            {selectedSubject?.kkm && (
                                                <span className="text-xs font-semibold text-indigo-700">
                                                    KKM: {selectedSubject.kkm}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 block">
                                            Rombel Kelas
                                        </span>
                                        <p className="text-base sm:text-lg font-black text-blue-950 mt-1">
                                            Kelas {selectedClassroom?.name || '-'}
                                        </p>
                                        {selectedClassroom?.homeroom_teacher_name ? (
                                            <p className="text-xs font-medium text-blue-800 mt-2 truncate">
                                                Wali Kelas: <strong>{selectedClassroom.homeroom_teacher_name}</strong>
                                            </p>
                                        ) : (
                                            <p className="text-xs text-blue-600/70 mt-2 italic">Belum ada wali kelas</p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-2xs space-y-5">
                                <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500 flex items-center gap-1.5">

                                    <span>Langkah 1: Tentukan Mata Pelajaran & Kelas</span>
                                </h2>

                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                    {/* Pilih Mata Pelajaran */}
                                    <div>
                                        <label htmlFor="penugasan-mapel" className="block text-xs font-bold uppercase tracking-wider text-gray-700 mb-1.5">
                                            Mata Pelajaran *
                                        </label>
                                        <select
                                            id="penugasan-mapel"
                                            value={formMapel.subject_id}
                                            onChange={(e) => setFormMapel({ ...formMapel, subject_id: e.target.value })}
                                            className="w-full rounded-2xl border border-gray-300 bg-gray-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-gray-800 outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 transition-all cursor-pointer"
                                            required
                                        >
                                            <option value="">-- Pilih Mata Pelajaran --</option>
                                            {subjects.map((s) => (
                                                <option key={s.id} value={s.id}>
                                                    {s.name} {s.code ? `(${s.code})` : ''} — KKM: {s.kkm ?? 75}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Pilih Kelas */}
                                    <div>
                                        <div className="flex items-center justify-between mb-1.5">
                                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-700">
                                                Kelas yang Diajar ({formMapel.classroom_ids.length} dipilih) *
                                            </label>
                                            <div className="flex items-center gap-2 text-xs">
                                                <button
                                                    type="button"
                                                    onClick={selectAllClassrooms}
                                                    className="text-indigo-600 font-bold hover:underline cursor-pointer"
                                                >
                                                    Pilih Semua
                                                </button>
                                                <span className="text-gray-300">•</span>
                                                <button
                                                    type="button"
                                                    onClick={clearAllClassrooms}
                                                    className="text-gray-500 hover:underline cursor-pointer"
                                                >
                                                    Reset
                                                </button>
                                            </div>
                                        </div>

                                        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 max-h-44 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-2">
                                            {classrooms.map((c) => {
                                                const selected = formMapel.classroom_ids.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleClassroomSelection(c.id)}
                                                        className={`py-2 px-2.5 rounded-xl text-xs font-bold transition-all border text-center cursor-pointer ${
                                                            selected
                                                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-100/60'
                                                        }`}
                                                    >
                                                        <span>Kelas {c.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Langkah 2: Pemilihan Guru Pengampu (Lega & Dilengkapi Filter Pencarian) */}
                        <div className="bg-white rounded-3xl p-5 sm:p-6 border border-gray-200 shadow-2xs space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2">
                                <div>
                                    <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                                        
                                        <span>{isFromCell ? 'Pilih Guru Pengampu *' : 'Langkah 2: Pilih Guru Pengampu *'}</span>
                                    </h2>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        Klik pada kartu guru untuk memilih guru pengampu. Gunakan kolom pencarian di bawah untuk memfilter secara instan.
                                    </p>
                                </div>

                                <div className="text-xs text-gray-500 font-medium">
                                    {selectedTeacher ? (
                                        <span className="font-bold text-emerald-600 flex items-center gap-1">
                                            ✓ 1 Guru Dipilih
                                        </span>
                                    ) : (
                                        <span className="text-amber-600 font-semibold">Belum ada guru yang dipilih</span>
                                    )}
                                </div>
                            </div>

                            {/* Search Filter Box */}
                            <div className="relative flex items-center">
                                <span className="absolute left-4 text-gray-400 text-base pointer-events-none">
                                    <svg className="w-4 h-4 text-gray-400" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" /></svg>
                                </span>
                                <input
                                    ref={searchInputRef}
                                    type="text"
                                    value={teacherSearch}
                                    onChange={(e) => setTeacherSearch(e.target.value)}
                                    placeholder="Ketik nama guru, NIP, atau kode guru (ketik langsung memfilter)..."
                                    className="w-full pl-11 pr-10 py-3 text-xs sm:text-sm rounded-2xl border border-gray-300 bg-gray-50/70 text-gray-900 placeholder-gray-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all font-medium"
                                />
                                {teacherSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setTeacherSearch('')}
                                        className="absolute right-3.5 w-6 h-6 rounded-full bg-gray-200 hover:bg-gray-300 text-gray-600 flex items-center justify-center text-xs font-bold transition-colors cursor-pointer"
                                        title="Bersihkan kata kunci"
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            <div className="flex items-center justify-between px-1 text-xs text-gray-500">
                                <span>
                                    Menampilkan <strong className="text-gray-800 font-bold">{recommendedTeachers.length}</strong> dari {teachers.length} guru
                                </span>
                                {teacherSearch && (
                                    <button
                                        type="button"
                                        onClick={() => setTeacherSearch('')}
                                        className="text-indigo-600 hover:text-indigo-800 font-bold hover:underline cursor-pointer"
                                    >
                                        Tampilkan Semua ({teachers.length})
                                    </button>
                                )}
                            </div>

                            {/* Grid Kartu Guru Pengampu (Lega & Responsif) */}
                            <div className="max-h-[50vh] overflow-y-auto pr-1">
                                {recommendedTeachers.length === 0 ? (
                                    <div className="py-12 text-center space-y-2 bg-gray-50/60 rounded-2xl border border-dashed border-gray-200">
                                        <svg className="w-8 h-8 text-gray-400 mx-auto" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" /></svg>
                                        <p className="text-sm font-bold text-gray-700">
                                            Tidak ada guru yang cocok
                                        </p>
                                        <p className="text-xs text-gray-400">
                                            Tidak ditemukan guru dengan kata kunci "{teacherSearch}"
                                        </p>
                                        <button
                                            type="button"
                                            onClick={() => setTeacherSearch('')}
                                            className="mt-2 px-4 py-2 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 transition-colors cursor-pointer"
                                        >
                                            Reset Filter Pencarian
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                        {recommendedTeachers.map((t) => {
                                            const isSelected = String(t.id) === String(formMapel.user_id);
                                            return (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() => setFormMapel((prev) => ({ ...prev, user_id: isSelected ? '' : String(t.id) }))}
                                                    className={`p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 cursor-pointer group/card ${
                                                        isSelected
                                                            ? 'bg-indigo-50/90 border-indigo-500 ring-2 ring-indigo-200 shadow-sm'
                                                            : 'bg-white border-gray-200 hover:border-indigo-300 hover:bg-gray-50/80 shadow-2xs'
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                                        <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 transition-colors ${
                                                            isSelected ? 'bg-indigo-600 text-white shadow-2xs' : 'bg-gray-100 text-gray-700 group-hover/card:bg-indigo-100 group-hover/card:text-indigo-700'
                                                        }`}>
                                                            {t.name.charAt(0)}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className={`text-xs font-bold truncate ${isSelected ? 'text-indigo-950 font-extrabold' : 'text-gray-900'}`}>
                                                                {highlightMatch(t.name, teacherSearch)}
                                                            </p>
                                                            <div className="flex items-center gap-1.5 text-[10px] text-gray-500 font-mono flex-wrap mt-0.5">
                                                                {t.nip ? (
                                                                    <span>NIP: {highlightMatch(t.nip, teacherSearch)}</span>
                                                                ) : (
                                                                    <span className="italic text-gray-400">Tanpa NIP</span>
                                                                )}
                                                                {t.code && (
                                                                    <span className="px-1 py-0.1 rounded bg-gray-100 text-gray-600 font-sans">
                                                                        {highlightMatch(t.code, teacherSearch)}
                                                                    </span>
                                                                )}
                                                                {t.is_wali && (
                                                                    <span className="px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-700 font-sans font-semibold">
                                                                        Wali Kelas
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="shrink-0">
                                                        {isSelected ? (
                                                            <span className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-2xs">
                                                                ✓
                                                            </span>
                                                        ) : (
                                                            <span className="w-6 h-6 rounded-full border border-gray-200 text-transparent group-hover/card:border-indigo-400 group-hover/card:text-indigo-400 flex items-center justify-center text-xs">
                                                                ○
                                                            </span>
                                                        )}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Sticky Action Footer Bar */}
                        <div className="sticky bottom-4 z-20 bg-white/95 backdrop-blur-md rounded-2xl p-4 border border-gray-200 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="text-xs text-gray-600">
                                {formMapel.user_id && formMapel.subject_id && formMapel.classroom_ids.length > 0 ? (
                                    <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                                        <span className="text-base leading-none">✓</span>
                                        <span>Siap disimpan: <strong>{selectedTeacher?.name}</strong> mengajar <strong>{selectedSubject?.name}</strong> di <strong>{formMapel.classroom_ids.length} rombel kelas</strong></span>
                                    </span>
                                ) : (
                                    <span className="text-gray-400 flex items-center gap-1">
                                        <svg className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>
                                        <span>Pilih Guru Pengampu, Mata Pelajaran, dan Kelas terlebih dahulu.</span>
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-3 justify-end">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setShowAddMapel(false);
                                        setTeacherSearch('');
                                    }}
                                    className="px-5 py-2.5 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors cursor-pointer"
                                >
                                    Batal
                                </button>

                                <button
                                    type="submit"
                                    disabled={saving || !formMapel.user_id || !formMapel.subject_id || formMapel.classroom_ids.length === 0}
                                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm hover:shadow-md cursor-pointer flex items-center gap-2"
                                    style={{ background: 'linear-gradient(135deg, #4f46e5, #4338ca)' }}
                                >
                                    {saving ? (
                                        <>
                                            <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                            </svg>
                                            <span>Menyimpan...</span>
                                        </>
                                    ) : (
                                        <span>Simpan Penugasan</span>
                                    )}
                                </button>
                            </div>
                        </div>
                    </form>
                ) : (
                    /* ============================================================== */
                    /* TAMPILAN UTAMA: BAGAN MATRIKS PENUGASAN MENGAJAR               */
                    /* ============================================================== */
                    <div className="space-y-5 animate-fade-in">
                        {/* Matriks Bagan Penugasan Mengajar (Kelas × Mapel) */}
                        <div className="rounded-2xl bg-white border border-gray-200 shadow-sm overflow-hidden flex flex-col">
                            {/* Bar Header Matriks */}
                            <div className="matrix-header-bar p-4 sm:p-5 border-b border-gray-200 bg-slate-50/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <svg className="w-5 h-5 text-indigo-600 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" /></svg>
                                        <h3 className="text-base font-bold text-gray-800">
                                            Bagan Matriks Penugasan Mengajar
                                        </h3>
                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-700">
                                            {assignments.length} Penugasan Terisi
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1">
                                        Kolom horizontal: <strong className="text-gray-700">Mata Pelajaran</strong> • Baris vertikal: <strong className="text-gray-700">Kelas yang Diajar</strong>. Klik tombol <strong>+</strong> pada sel kosong untuk menetapkan guru pengampu.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 shrink-0 self-start sm:self-auto">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (confirm('Salin seluruh penugasan guru mapel dari semester sebelumnya ke semester aktif?')) {
                                                router.post(route('admin.guru.mapel.copy-semester'), {}, { preserveScroll: true });
                                            }
                                        }}
                                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-indigo-800 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-all cursor-pointer"
                                    >
                                        
                                        <span>Salin Semester Lalu</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setIsFromCell(false);
                                            setFormMapel({
                                                user_id: '',
                                                subject_id: subjects[0]?.id ? String(subjects[0].id) : '',
                                                classroom_ids: classrooms[0]?.id ? [classrooms[0].id] : [],
                                            });
                                            setTeacherSearch('');
                                            setShowAddMapel(true);
                                        }}
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white transition-all shadow-sm hover:shadow-md hover:-translate-y-0.5 active:translate-y-0 cursor-pointer"
                                        style={{ background: 'linear-gradient(135deg, #4f46e5, #4338ca)' }}
                                    >
                                        <span className="text-base leading-none font-bold">+</span> Tambah Penugasan Mapel
                                    </button>
                                </div>
                            </div>

                            {/* BAGAN MATRIKS */}
                            <div className="overflow-x-auto max-h-[72vh] overflow-y-auto relative">
                                <table className="w-full border-collapse text-xs">
                                    <thead>
                                        <tr>
                                            {/* Top-Left Corner Cell */}
                                            <th className="matrix-th-corner sticky left-0 top-0 z-30 bg-rose-700 text-white font-extrabold text-xs text-center p-3.5 min-w-[130px] border-r-2 border-b-2 border-rose-800 shadow-sm">
                                                <div className="flex flex-col items-center justify-center leading-tight">
                                                    <span className="text-[10px] uppercase tracking-wider text-rose-200">Mata Pelajaran →</span>
                                                    <span className="text-xs font-black mt-0.5 text-white">KELAS ↓</span>
                                                </div>
                                            </th>

                                            {/* Horizontal Column Headers: Mata Pelajaran */}
                                            {subjects.map((s) => (
                                                <th
                                                    key={s.id}
                                                    className="matrix-th-subject sticky top-0 z-20 bg-indigo-700 text-white font-bold text-xs p-3 text-center min-w-[155px] max-w-[185px] border-r border-b-2 border-indigo-800 shadow-xs"
                                                >
                                                    <div className="space-y-1">
                                                        <p className="font-extrabold text-xs text-white leading-snug line-clamp-2" title={s.name}>
                                                            {s.name}
                                                        </p>
                                                        <div className="flex items-center justify-center gap-1">
                                                            {s.code && (
                                                                <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-800/80 text-indigo-100 border border-indigo-600/50">
                                                                    {s.code}
                                                                </span>
                                                            )}
                                                            {s.kkm && (
                                                                <span className="text-[10px] text-indigo-200 font-semibold">
                                                                    KKM: {s.kkm}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {classrooms.length === 0 ? (
                                            <tr>
                                                <td colSpan={subjects.length + 1} className="py-12 text-center text-gray-400">
                                                    Belum ada data kelas.
                                                </td>
                                            </tr>
                                        ) : (
                                            classrooms.map((c, rowIdx) => (
                                                <tr key={c.id} className="hover:bg-indigo-50/20 transition-colors">
                                                    {/* Vertical Row Header: Kelas */}
                                                    <th className="matrix-th-class sticky left-0 z-10 bg-blue-600 text-white font-bold text-xs p-3 min-w-[130px] text-left border-r-2 border-b border-blue-700 shadow-sm">
                                                        <div className="space-y-0.5">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className="w-5 h-5 rounded-md bg-blue-700/90 text-white text-[10px] flex items-center justify-center font-mono shrink-0 font-bold">
                                                                    {rowIdx + 1}
                                                                </span>
                                                                <span className="font-black text-xs text-white">
                                                                    Kelas {c.name}
                                                                </span>
                                                            </div>
                                                            {c.homeroom_teacher_name && (
                                                                <p className="text-[10px] text-blue-100 truncate max-w-[120px]" title={`Wali: ${c.homeroom_teacher_name}`}>
                                                                    Wali: {c.homeroom_teacher_name}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </th>

                                                    {/* Inner Matrix Cells: Guru Pengampu */}
                                                    {subjects.map((s) => {
                                                        const cellAssignments = assignmentMap.get(`${c.id}_${s.id}`) || [];

                                                        return (
                                                            <td
                                                                key={`${c.id}_${s.id}`}
                                                                className="matrix-cell border-r border-b border-gray-200 p-2 text-center align-middle min-w-[155px] max-w-[185px] bg-white hover:bg-slate-50 transition-colors"
                                                            >
                                                                {cellAssignments.length > 0 ? (
                                                                    <div className="space-y-1.5">
                                                                        {cellAssignments.map((a) => (
                                                                            <div
                                                                                key={a.id}
                                                                                className="matrix-assigned-card group/item p-2 rounded-xl bg-indigo-50/70 hover:bg-indigo-100/90 border border-indigo-200 text-left transition-all flex items-center justify-between gap-1 shadow-2xs"
                                                                            >
                                                                                <div className="min-w-0 flex-1">
                                                                                    <p className="teacher-name font-bold text-indigo-950 text-xs truncate" title={a.teacher_name}>
                                                                                        {a.teacher_name}
                                                                                    </p>
                                                                                </div>
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setDeleteTarget(a)}
                                                                                    title={`Hapus penugasan ${a.teacher_name}`}
                                                                                    className="opacity-40 group-hover/item:opacity-100 text-gray-400 hover:text-rose-600 hover:bg-white p-1 rounded-md text-xs font-bold transition-all shrink-0 leading-none cursor-pointer"
                                                                                >
                                                                                    ✕
                                                                                </button>
                                                                            </div>
                                                                        ))}

                                                                        <button
                                                                            type="button"
                                                                            onClick={() => {
                                                                                setIsFromCell(true);
                                                                                setFormMapel({
                                                                                    user_id: '',
                                                                                    subject_id: String(s.id),
                                                                                    classroom_ids: [c.id],
                                                                                });
                                                                                setTeacherSearch('');
                                                                                setShowAddMapel(true);
                                                                            }}
                                                                            title={`Tambah guru lain untuk ${s.name} di Kelas ${c.name}`}
                                                                            className="matrix-add-coteacher-btn w-full py-1 rounded-lg border border-dashed border-gray-200 hover:border-indigo-300 text-[10px] text-gray-400 hover:text-indigo-600 font-semibold transition-all cursor-pointer"
                                                                        >
                                                                            + Tambah Guru
                                                                        </button>
                                                                    </div>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setIsFromCell(true);
                                                                            setFormMapel({
                                                                                user_id: '',
                                                                                subject_id: String(s.id),
                                                                                classroom_ids: [c.id],
                                                                            });
                                                                            setTeacherSearch('');
                                                                            setShowAddMapel(true);
                                                                        }}
                                                                        title={`Tugaskan guru untuk ${s.name} di Kelas ${c.name}`}
                                                                        className="matrix-empty-btn w-full py-2.5 px-2 rounded-xl border border-dashed border-gray-300 hover:border-indigo-400 bg-gray-50/40 hover:bg-indigo-50/70 text-gray-400 hover:text-indigo-700 text-xs font-semibold transition-all flex items-center justify-center gap-1 group/btn cursor-pointer"
                                                                    >
                                                                        <span className="text-base font-bold leading-none text-gray-300 group-hover/btn:text-indigo-600">+</span>
                                                                        <span className="text-[11px] opacity-70 group-hover/btn:opacity-100">Tugaskan</span>
                                                                    </button>
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* ============================================================== */}
            {/* MODAL: KONFIRMASI HAPUS PENUGASAN                              */}
            {/* ============================================================== */}
            {deleteTarget && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                    onClick={() => setDeleteTarget(null)}
                >
                    <div
                        className="bg-white border border-gray-100 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-start gap-3">
                            <svg className="w-6 h-6 text-rose-600" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" /></svg>
                            <div>
                                <h3 className="text-base font-bold text-gray-800">Hapus Penugasan Mengajar?</h3>
                                <p className="text-xs text-gray-600 mt-1 leading-relaxed">
                                    Anda yakin ingin menghapus penugasan <strong>{deleteTarget.teacher_name}</strong> untuk mata pelajaran <strong>{deleteTarget.subject_name}</strong> di <strong>Kelas {deleteTarget.classroom_name}</strong>?
                                </p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                disabled={deletingAssignment}
                                onClick={() => setDeleteTarget(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                disabled={deletingAssignment}
                                onClick={() => handleDeleteAssignment(deleteTarget)}
                                className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                            >
                                {deletingAssignment ? (
                                    <>
                                        <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        <span>Menghapus...</span>
                                    </>
                                ) : (
                                    'Ya, Hapus'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
