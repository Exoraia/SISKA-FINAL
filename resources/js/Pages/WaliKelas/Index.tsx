import ReasonDrawer, { StudentDisciplineSummary } from '@/Components/ReasonDrawer';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

interface SubjectGrade {
    subject_id: number;
    subject_name: string;
    subject_code: string;
    kkm: number;
    average: number;
    is_under_kkm: boolean;
    count: number;
}

interface StudentItem {
    id: number;
    nis: string | null;
    nisn: string | null;
    name: string;
    gender: string;
    phone: string | null;
    attendances: {
        sakit: number;
        izin: number;
        alpa: number;
        total_absen: number;
        details?: {
            date: string;
            date_formatted: string;
            status: string;
            notes?: string | null;
        }[];
    };
    attitude: {
        average: number | null;
        predicate: string | null;
        suggested_predicate?: string;
        suggested_score?: number;
        aspects: Record<string, number | null>;
        manual_aspects?: Record<string, boolean>;
        suggested_aspects?: Record<string, { score?: number; suggested?: string }>;
        evaluated_count: number;
    };
    academics: {
        average: number | null;
        graded_subjects_count: number;
        under_kkm_count: number;
        is_tuntas: boolean;
        subjects: SubjectGrade[];
    };
    violations?: {
        count: number;
        total_points: number;
        points_left?: number;
        sp_level?: number | null;
        sp_label?: string | null;
    };
    discipline?: StudentDisciplineSummary;
    all_history?: {
        id: string;
        date: string;
        date_formatted: string;
        source: string;
        source_label: string;
        aspect_label: string;
        label: string;
        notes?: string | null;
        by?: string;
        points: number;
        is_active: boolean;
        validity_label: string;
        clean_date_label?: string;
        period_label: string;
    }[];
    sp_print_status?: {
        count: number;
        sp_level: number | null;
        nomor_surat: string | null;
        printed_at: string | null;
    } | null;
}

interface ClassroomInfo {
    id: number;
    name: string;
    homeroom_teacher_name: string | null;
    is_grades_locked?: boolean;
}

interface AttendanceStats {
    total_students: number;
    male_count: number;
    female_count: number;
    sakit: number;
    izin: number;
    alpa: number;
}

interface SikapStats {
    total_assessed: number;
    avg_score: number;
    predicate: string;
}

interface LaporanStats {
    avg_class: number;
    highest: number;
    lowest: number;
    tuntas_count: number;
    total_students: number;
}

interface PelanggaranStats {
    total_laporan: number;
    ringan: number;
    sedang: number;
    berat: number;
    total_points: number;
    total_students_with_violations: number;
}

interface TopPelanggaranStudent {
    student_id: number;
    name: string;
    nis: string;
    classroom: string;
    score: number;
    count: number;
}

interface PelanggaranRecord {
    id: number;
    student_id: number;
    nis: string;
    name: string;
    classroom: string;
    violation_type_id: number;
    type: string;
    category: 'ringan' | 'sedang' | 'berat' | null;
    aspect?: string;
    validity_period?: 'semester' | '1_tahun' | string;
    validity_label?: string;
    score: number;
    subject_name?: string | null;
    date: string;
    date_label: string;
    description: string | null;
    evidence_url?: string | null;
    by: string;
}

interface KeterlambatanRecord {
    id: number;
    student_id: number;
    nis: string;
    name: string;
    classroom: string;
    type: 'pagi' | 'istirahat';
    type_label: string;
    late_minutes: number | null;
    arrival_time?: string | null;
    date: string;
    date_label: string;
    notes: string | null;
    duty_teacher_name: string;
}

interface KeterlambatanStats {
    total_records: number;
    pagi_count: number;
    istirahat_count: number;
    students_count: number;
}

interface DailyAbsenceItem {
    id: number;
    student_id: number;
    student_name: string;
    student_nis: string;
    date: string;
    date_formatted: string;
    status: string;
    notes: string | null;
}

interface Props {
    activeTab: 'siswa' | 'kehadiran' | 'sikap' | 'pelanggaran' | 'keterlambatan' | 'sp' | 'laporan';
    classroom: ClassroomInfo | null;
    students: StudentItem[];
    attendanceStats: AttendanceStats;
    sikapStats?: SikapStats;
    laporanStats?: LaporanStats;
    pelanggaranStats?: PelanggaranStats;
    topPelanggaranStudents?: TopPelanggaranStudent[];
    pelanggaranRecords?: PelanggaranRecord[];
    keterlambatanRecords?: KeterlambatanRecord[];
    keterlambatanStats?: KeterlambatanStats;
    dailyAbsences?: DailyAbsenceItem[];
    disciplineSettings?: {
        sp_thresholds?: number[];
    };
    aspects?: Record<string, string>;
    allClassrooms?: { id: number; name: string }[];
}

export default function Index({
    activeTab: initialTab = 'siswa',
    classroom,
    students = [],
    attendanceStats,
    sikapStats = { total_assessed: 0, avg_score: 0, predicate: 'Belum Ada Penilaian' },
    laporanStats = { avg_class: 0, highest: 0, lowest: 0, tuntas_count: 0, total_students: 0 },
    pelanggaranStats = {
        total_laporan: 0,
        ringan: 0,
        sedang: 0,
        berat: 0,
        total_points: 0,
        total_students_with_violations: 0,
    },
    topPelanggaranStudents = [],
    pelanggaranRecords = [],
    keterlambatanRecords = [],
    keterlambatanStats = {
        total_records: 0,
        pagi_count: 0,
        istirahat_count: 0,
        students_count: 0,
    },
    dailyAbsences = [],
    aspects = {
        disiplin: 'Disiplin',
        kejujuran: 'Jujur',
        sopan_santun: 'Santun',
        peduli: 'Peduli',
        tanggung_jawab: 'Tanggung Jawab',
        responsif: 'Responsif',
        proaktif: 'Proaktif',
        hubungan_sosial: 'Hubungan Sosial',
    },
    allClassrooms = [],
    disciplineSettings,
}: Props) {
    const { errors } = usePage().props as any;
    const [activeTab, setActiveTab] = useState<Props['activeTab']>(initialTab);
    useEffect(() => {
        setActiveTab(initialTab);
    }, [initialTab]);
    const [search, setSearch] = useState('');
    const [selectedStudentForReport, setSelectedStudentForReport] = useState<StudentItem | null>(null);
    const [selectedStudentForViolations, setSelectedStudentForViolations] = useState<StudentItem | null>(null);
    const [historyFilter, setHistoryFilter] = useState<'all' | 'pelanggaran' | 'alpha' | 'piket'>('all');
    const [spModalStudent, setSpModalStudent] = useState<StudentItem | null>(null);
    const [letterType, setLetterType] = useState<'sp' | 'panggilan'>('sp');
    const [spFilterLevel, setSpFilterLevel] = useState<'all_sp' | '1' | '2' | '3' | 'all_students'>('all_sp');
    const [spLevelOverride, setSpLevelOverride] = useState<1 | 2 | 3>(1);
    const [includePrevSp, setIncludePrevSp] = useState(false);
    const [nomorSuratUrut, setNomorSuratUrut] = useState('');
    const [nomorSuratManualMode, setNomorSuratManualMode] = useState(false);
    const [nomorSurat, setNomorSurat] = useState('');
    const [customNarrative, setCustomNarrative] = useState('');
    const [teacherToMeet, setTeacherToMeet] = useState('');
    const [callDate, setCallDate] = useState(() => {
        const d = new Date();
        d.setDate(d.getDate() + 1);
        return d.toISOString().slice(0, 10);
    });
    const [callTime, setCallTime] = useState('09.30 WIB');
    const [callPlace, setCallPlace] = useState('Kantor Guru SMA Kristen Immanuel');
    const [callAgenda, setCallAgenda] = useState('Pembinaan Siswa dan Penyerahan Surat Peringatan (SP)');
    const [wakaName, setWakaName] = useState('');
    const [drawerStudent, setDrawerStudent] = useState<StudentItem | null>(null);

    const resolveClassroomGradeRoman = (className?: string | null): string => {
        const raw = (className ?? '').trim().toUpperCase();
        const romanMatch = raw.match(/\b(XII|XI|X)\b/) || raw.match(/^(XII|XI|X)/);
        if (romanMatch) return romanMatch[1];
        if (raw.startsWith('12')) return 'XII';
        if (raw.startsWith('11')) return 'XI';
        if (raw.startsWith('10')) return 'X';
        return 'XI';
    };

    const nomorSuratSuffix = `/${letterType === 'panggilan' ? 'O' : 'SP'}/SMA-K-IM/${resolveClassroomGradeRoman(classroom?.name)}/${new Date().getFullYear()}`;
    const resolvedNomorSurat = nomorSuratManualMode
        ? nomorSurat.trim()
        : nomorSuratUrut.trim()
            ? `${nomorSuratUrut.trim()}${nomorSuratSuffix}`
            : '';

    const openSpModal = (student: StudentItem) => {
        const lvl = student.discipline?.sp_level;
        const resolvedLevel: 1 | 2 | 3 = lvl === 3 ? 3 : lvl === 2 ? 2 : 1;
        const roman = resolvedLevel === 3 ? 'III' : resolvedLevel === 2 ? 'II' : 'I';
        setLetterType('sp');
        setSpLevelOverride(resolvedLevel);
        setIncludePrevSp(false);
        setNomorSuratUrut('');
        setNomorSuratManualMode(false);
        setNomorSurat('');
        setCustomNarrative('');
        setTeacherToMeet(classroom?.homeroom_teacher_name ?? '');
        setCallAgenda(`Pemanggilan Orang Tua/Wali dan Penyerahan Surat Peringatan ${roman} (SP ${roman})`);
        setSpModalStudent(student);
    };
    const [latenessTypeFilter, setLatenessTypeFilter] = useState<'all' | 'pagi' | 'istirahat'>('all');
    const [bulkAspect, setBulkAspect] = useState<string>('disiplin');
    const [bulkScore, setBulkScore] = useState<number>(3);
    const [attStudentId, setAttStudentId] = useState<number | ''>('');
    const [attDate, setAttDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
    const [attStatus, setAttStatus] = useState<'hadir' | 'sakit' | 'izin' | 'alpha'>('sakit');
    const [attNotes, setAttNotes] = useState<string>('');
    const [pelanggaranCat, setPelanggaranCat] = useState('');
    const [pelanggaranPage, setPelanggaranPage] = useState(1);
    const [previewViolationPhoto, setPreviewViolationPhoto] = useState<PelanggaranRecord | null>(null);
    const [submittingAction, setSubmittingAction] = useState(false);
    const [showPrintModal, setShowPrintModal] = useState(false);
    const [showPdfExportMenu, setShowPdfExportMenu] = useState(false);
    const [historyModalStudent, setHistoryModalStudent] = useState<StudentItem | null>(null);
    const [attendanceModalStudent, setAttendanceModalStudent] = useState<StudentItem | null>(null);
    const [allHistoryFilter, setAllHistoryFilter] = useState<'all' | 'active' | 'expired'>('all');
    const [overrideModal, setOverrideModal] = useState<{
        student: StudentItem;
        aspectKey: string;
        newScore: number;
        suggestedScore: number;
    } | null>(null);
    const [overrideReasonInput, setOverrideReasonInput] = useState('');
    const [pointDeductionInput, setPointDeductionInput] = useState<number>(0);
    const [selectedPrintStudentIds, setSelectedPrintStudentIds] = useState<number[]>([]);
    const [printStudentSearch, setPrintStudentSearch] = useState('');
    type ExportDocType =
        | 'laporan_sikap_bermasalah'
        | 'laporan_sikap_semua'
        | 'laporan_sikap_pilih'
        | 'rapor_nilai'
        | 'leger_kelas';
    type ExportFormatType = 'print' | 'pdf' | 'csv';
    const [exportDocType, setExportDocType] = useState<ExportDocType>('laporan_sikap_bermasalah');
    const [exportFormat, setExportFormat] = useState<ExportFormatType>('print');

    const EXPORT_FORMAT_OPTIONS: Record<ExportDocType, { value: ExportFormatType; label: string }[]> = {
        laporan_sikap_bermasalah: [
            { value: 'print', label: 'Cetak Langsung (Print)' },
            { value: 'pdf', label: 'Export PDF' },
            { value: 'csv', label: 'Export CSV (Excel)' },
        ],
        laporan_sikap_semua: [
            { value: 'print', label: 'Cetak Langsung (Print)' },
            { value: 'pdf', label: 'Export PDF' },
            { value: 'csv', label: 'Export CSV (Excel)' },
        ],
        laporan_sikap_pilih: [
            { value: 'print', label: 'Pilih Siswa & Cetak' },
        ],
        rapor_nilai: [
            { value: 'print', label: 'Cetak / PDF Rapor' },
        ],
        leger_kelas: [
            { value: 'csv', label: 'Unduh CSV (Excel)' },
        ],
    };

    const handleChangeExportDocType = (nextDoc: ExportDocType) => {
        setExportDocType(nextDoc);
        const validFormats = EXPORT_FORMAT_OPTIONS[nextDoc];
        if (!validFormats.some((f) => f.value === exportFormat)) {
            setExportFormat(validFormats[0].value);
        }
    };

    const handleExecuteExport = () => {
        if (!classroom) return;

        if (exportDocType === 'laporan_sikap_pilih') {
            openPrintModal();
            return;
        }

        if (exportDocType === 'laporan_sikap_bermasalah') {
            if (exportFormat === 'print') {
                window.open(
                    route('guru.wali-kelas.laporan.pdf', {
                        classroom_id: classroom.id,
                        filter: 'bermasalah',
                        print: 1,
                    }),
                    '_blank',
                    'noopener,noreferrer'
                );
            } else if (exportFormat === 'pdf') {
                window.location.href = route('guru.wali-kelas.laporan.pdf', {
                    classroom_id: classroom.id,
                    filter: 'bermasalah',
                });
            } else {
                window.location.href = route('guru.wali-kelas.laporan.excel', {
                    classroom_id: classroom.id,
                });
            }
            return;
        }

        if (exportDocType === 'laporan_sikap_semua') {
            if (exportFormat === 'print') {
                window.open(
                    route('guru.wali-kelas.laporan.pdf', {
                        classroom_id: classroom.id,
                        print: 1,
                    }),
                    '_blank',
                    'noopener,noreferrer'
                );
            } else if (exportFormat === 'pdf') {
                window.location.href = route('guru.wali-kelas.laporan.pdf', {
                    classroom_id: classroom.id,
                });
            } else {
                window.location.href = route('guru.wali-kelas.laporan.excel', {
                    classroom_id: classroom.id,
                });
            }
            return;
        }

        if (exportDocType === 'rapor_nilai') {
            window.open(
                route('guru.wali-kelas.rapor-nilai.pdf', {
                    classroom_id: classroom.id,
                }),
                '_blank',
                'noopener,noreferrer'
            );
            return;
        }

        if (exportDocType === 'leger_kelas') {
            exportLegerCSV();
        }
    };

    const VIOLATION_PAGE_SIZE = 8;

    const isStudentProblematic = (s: StudentItem) =>
        (s.discipline?.total_deductions ?? 0) > 0 ||
        s.attitude?.predicate === 'Cukup';

    const openPrintModal = () => {
        const violatingIds = students
            .filter(isStudentProblematic)
            .map((s) => s.id);
        setSelectedPrintStudentIds(violatingIds.length > 0 ? violatingIds : students.map((s) => s.id));
        setPrintStudentSearch('');
        setShowPrintModal(true);
    };

    const togglePrintStudent = (id: number) => {
        setSelectedPrintStudentIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const submitAttendanceUpdate = (payload: { student_id: number; date: string; status: 'hadir' | 'sakit' | 'izin' | 'alpha'; notes?: string }) => {
        if (!classroom || submittingAction) return;
        router.post(
            route('guru.wali-kelas.kehadiran.store'),
            {
                classroom_id: classroom.id,
                ...payload,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingAction(true),
                onSuccess: () => {
                    setAttNotes('');
                },
                onFinish: () => setSubmittingAction(false),
            }
        );
    };

    const resetStudentAttitude = (student: StudentItem) => {
        if (!classroom || submittingAction) return;
        router.post(
            route('guru.wali-kelas.sikap.bulk'),
            {
                classroom_id: classroom.id,
                student_id: student.id,
                aspect: 'all',
                use_suggested: true,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingAction(true),
                onFinish: () => setSubmittingAction(false),
            }
        );
    };

    const scoreToPredicateLabel = (score: number) =>
        score === 4 ? 'Sangat Baik' : score === 3 ? 'Baik' : 'Cukup';

    const submitSingleAspectChange = (
        studentId: number,
        aspectKey: string,
        score: number,
        overrideReason: string | null,
        pointDeduction: number = 0
    ) => {
        if (!classroom || submittingAction) return;
        router.post(
            route('guru.wali-kelas.sikap.bulk'),
            {
                classroom_id: classroom.id,
                student_id: studentId,
                aspect: aspectKey,
                score: score,
                override_reason: overrideReason,
                point_deduction: pointDeduction,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingAction(true),
                onSuccess: () => {
                    setOverrideModal(null);
                    setOverrideReasonInput('');
                    setPointDeductionInput(0);
                },
                onFinish: () => setSubmittingAction(false),
            }
        );
    };

    const handleSingleAspectChange = (student: StudentItem, aspectKey: string, newScore: number) => {
        if (!classroom || submittingAction) return;
        const suggestedScore =
            student.discipline?.aspects?.[aspectKey]?.score ??
            student.attitude?.suggested_aspects?.[aspectKey]?.score ??
            4;

        if (newScore !== suggestedScore) {
            setOverrideReasonInput('');
            setPointDeductionInput(0);
            setOverrideModal({
                student,
                aspectKey,
                newScore,
                suggestedScore,
            });
            return;
        }

        submitSingleAspectChange(student.id, aspectKey, newScore, null, 0);
    };

    const getDisciplineBadge = (totalDeducted: number, spLevel?: number | null, spLabel?: string | null) => {
        const points = Math.max(0, 100 - totalDeducted);
        if (spLevel === 3) {
            return {
                points,
                title: `${spLabel || 'SP 3'} (Kategori Aspek <= 39)`,
                className: 'bg-rose-50 text-rose-700 border-rose-300',
            };
        }
        if (spLevel === 2) {
            return {
                points,
                title: `${spLabel || 'SP 2'} (Kategori Aspek 40-59)`,
                className: 'bg-orange-50 text-orange-700 border-orange-300',
            };
        }
        if (spLevel === 1) {
            return {
                points,
                title: `${spLabel || 'SP 1'} (Kategori Aspek 60-70)`,
                className: 'bg-amber-50 text-amber-700 border-amber-300',
            };
        }
        return {
            points,
            title: 'Tertib / Bebas SP (Semua aspek > 70)',
            className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        };
    };

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (selectedStudentForReport) setSelectedStudentForReport(null);
                if (selectedStudentForViolations) setSelectedStudentForViolations(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectedStudentForReport, selectedStudentForViolations]);

    const toggleLockGrades = () => {
        if (!classroom || submittingAction) return;
        const nextLock = !classroom.is_grades_locked;
        router.post(
            route('guru.wali-kelas.lock-grades'),
            {
                classroom_id: classroom.id,
                lock: nextLock,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingAction(true),
                onFinish: () => setSubmittingAction(false),
            }
        );
    };

    const exportLegerCSV = () => {
        if (!students.length || !classroom) return;
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const head = [
            'No',
            'NIS',
            'NISN',
            'Nama Siswa',
            'Gender',
            'Sakit',
            'Izin',
            'Alpa',
            'Rata-rata Sikap',
            'Predikat Sikap',
            'Mapel Dinilai',
            'Rata-rata Nilai Akademik',
            'Mapel Di Bawah KKM',
            'Status Ketuntasan',
        ];
        const lines = [head.join(',')];
        students.forEach((s, i) => {
            lines.push(
                [
                    i + 1,
                    s.nis ?? '',
                    s.nisn ?? '',
                    s.name,
                    s.gender,
                    s.attendances.sakit,
                    s.attendances.izin,
                    s.attendances.alpa,
                    s.attitude.average ?? '',
                    s.attitude.predicate ?? '',
                    s.academics.graded_subjects_count,
                    s.academics.average ?? '',
                    s.academics.under_kkm_count,
                    s.academics.is_tuntas ? 'Tuntas' : 'Perlu Bimbingan',
                ]
                    .map(esc)
                    .join(',')
            );
        });
        const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `leger-rapor-kelas-${classroom.name}.csv`.replace(/\s+/g, '-');
        a.click();
        URL.revokeObjectURL(url);
    };

    const filteredStudents = useMemo(() => {
        if (!search.trim()) return students;
        const q = search.toLowerCase();
        return students.filter(
            (s) =>
                s.name.toLowerCase().includes(q) ||
                (s.nis && s.nis.toLowerCase().includes(q)) ||
                (s.nisn && s.nisn.toLowerCase().includes(q)),
        );
    }, [students, search]);

    const filteredViolations = useMemo(() => {
        const q = search.trim().toLowerCase();
        return pelanggaranRecords.filter((r) => {
            if (pelanggaranCat && r.category !== pelanggaranCat) return false;
            if (!q) return true;
            return [r.name, r.nis, r.type, r.description, r.by].some((v) => v && v.toLowerCase().includes(q));
        });
    }, [pelanggaranRecords, search, pelanggaranCat]);

    const totalPelanggaranPages = Math.max(1, Math.ceil(filteredViolations.length / VIOLATION_PAGE_SIZE));
    const paginatedViolations = filteredViolations.slice((pelanggaranPage - 1) * VIOLATION_PAGE_SIZE, pelanggaranPage * VIOLATION_PAGE_SIZE);

    const exportPelanggaranCSV = () => {
        if (!filteredViolations.length) return;
        const header = ['No', 'Tanggal', 'NIS', 'Nama Siswa', 'Kelas', 'Jenis Pelanggaran', 'Kategori', 'Poin', 'Keterangan'];
        const rows = filteredViolations.map((r, i) => [
            i + 1,
            r.date,
            r.nis,
            `"${r.name.replace(/"/g, '""')}"`,
            r.classroom,
            `"${(r.type || '').replace(/"/g, '""')}"`,
            r.category || '',
            r.score,
            `"${(r.description || '').replace(/"/g, '""')}"`,
        ]);
        const csv = [header.join(','), ...rows.map((row) => row.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `rekap-pelanggaran-kelas-${classroom?.name ?? 'binaan'}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const tabs = [
        { id: 'siswa', label: 'Daftar Siswa', route: 'guru.wali-kelas.siswa' },
        { id: 'kehadiran', label: 'Rekap Kehadiran', route: 'guru.wali-kelas.kehadiran' },
        { id: 'keterlambatan', label: 'Rekap Keterlambatan', route: 'guru.wali-kelas.keterlambatan' },
        { id: 'pelanggaran', label: 'Catatan Pelanggaran', route: 'guru.wali-kelas.pelanggaran' },
        { id: 'sikap', label: 'Penilaian Sikap', route: 'guru.wali-kelas.sikap' },
        { id: 'sp', label: 'Surat Peringatan (SP)', route: 'guru.wali-kelas.surat-peringatan' },
        { id: 'laporan', label: 'Laporan Semester', route: 'guru.wali-kelas.laporan' },
    ];

    const filteredLatenesses = useMemo(() => {
        const q = search.trim().toLowerCase();
        return keterlambatanRecords.filter((r) => {
            if (latenessTypeFilter !== 'all' && r.type !== latenessTypeFilter) return false;
            if (!q) return true;
            return [r.name, r.nis, r.notes, r.duty_teacher_name].some(
                (v) => v && v.toLowerCase().includes(q)
            );
        });
    }, [keterlambatanRecords, search, latenessTypeFilter]);

    const applyBulkAttitude = (useSuggested: boolean) => {
        if (!classroom || submittingAction) return;
        router.post(
            route('guru.wali-kelas.sikap.bulk'),
            {
                classroom_id: classroom.id,
                aspect: bulkAspect,
                score: bulkScore,
                use_suggested: useSuggested,
                only_empty: false,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingAction(true),
                onFinish: () => setSubmittingAction(false),
            }
        );
    };

    const tabTitle = tabs.find((t) => t.id === activeTab)?.label ?? 'Wali Kelas';

    const getScoreBadge = (score: number | null) => {
        if (score === null || score === undefined) {
            return <span className="text-gray-400 font-mono text-xs">-</span>;
        }
        if (score >= 3.5) {
            return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap">
                    Sangat Baik
                </span>
            );
        }
        if (score >= 2.5) {
            return (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap">
                    Baik
                </span>
            );
        }
        return (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap">
                Cukup
            </span>
        );
    };

    return (
        <AuthenticatedLayout header={`Rekap Kelas - ${tabTitle}`} activeSubRole="wali_kelas">
            <Head title={`Rekap Kelas - ${tabTitle}`} />

            <div className="p-5 lg:p-8 space-y-6">
                {Object.keys(errors ?? {}).length > 0 && (
                    <div className="px-5 py-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                        {Object.values(errors).map((err, i) => (
                            <p key={i} className="text-sm font-semibold">{String(err)}</p>
                        ))}
                    </div>
                )}

                {/* Header Banner */}
                <div className="flex flex-col gap-4 p-6 rounded-2xl bg-white border border-gray-100 shadow-sm">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-emerald-50 border border-emerald-200 shadow-sm shrink-0" aria-hidden="true">
                                <svg className="w-7 h-7 text-emerald-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                                </svg>
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h1 className="text-xl font-bold text-gray-800">
                                        {classroom ? `Kelas ${classroom.name}` : 'Wali Kelas'}
                                    </h1>
                                    {classroom && (
                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                                            Kelas Aktif
                                        </span>
                                    )}
                                    {classroom?.is_grades_locked && (
                                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                                            Nilai Rapor Terkunci
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm text-gray-600 mt-1">
                                    {classroom
                                        ? `Wali Kelas: ${classroom.homeroom_teacher_name || 'Anda'}`
                                        : 'Belum ada kelas yang ditugaskan.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {allClassrooms.length > 0 && (
                                <div className="flex items-center gap-2">
                                    <label htmlFor="select-wali-classroom" className="text-xs text-gray-600 font-bold">Pilih Kelas:</label>
                                    <select
                                        id="select-wali-classroom"
                                        value={classroom?.id ?? ''}
                                        onChange={(e) => router.get(route(`guru.wali-kelas.${activeTab}`), { classroom_id: e.target.value })}
                                        className="text-xs rounded-xl border border-gray-300 bg-white px-3 py-2.5 outline-none font-bold text-gray-800"
                                    >
                                        {allClassrooms.map((c) => (
                                            <option key={c.id} value={c.id}>Kelas {c.name}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            {classroom && (
                                <>
                                    <div className="flex flex-wrap items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-1.5">
                                        <select
                                            aria-label="Pilih dokumen yang akan dicetak"
                                            value={exportDocType}
                                            onChange={(e) => handleChangeExportDocType(e.target.value as ExportDocType)}
                                            className="cursor-pointer text-xs rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                                        >
                                            <option value="laporan_sikap_bermasalah">Laporan Sikap (Siswa Bermasalah)</option>
                                            <option value="laporan_sikap_semua">Laporan Sikap (Semua Siswa)</option>
                                            <option value="laporan_sikap_pilih">Laporan Sikap (Pilih Siswa)</option>
                                            <option value="rapor_nilai">Rapor Nilai</option>
                                            <option value="leger_kelas">Leger Kelas</option>
                                        </select>
                                        <select
                                            aria-label="Pilih format cetak"
                                            value={exportFormat}
                                            onChange={(e) => setExportFormat(e.target.value as ExportFormatType)}
                                            className="cursor-pointer text-xs rounded-lg border border-slate-300 bg-white px-3 py-2 font-semibold text-slate-800 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none"
                                        >
                                            {EXPORT_FORMAT_OPTIONS[exportDocType].map((opt) => (
                                                <option key={opt.value} value={opt.value}>
                                                    {opt.label}
                                                </option>
                                            ))}
                                        </select>
                                        <button
                                            type="button"
                                            onClick={handleExecuteExport}
                                            className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 transition-colors"
                                        >
                                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                            </svg>
                                            {exportFormat === 'print' ? 'Cetak' : 'Unduh'}
                                        </button>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={toggleLockGrades}
                                        disabled={submittingAction}
                                        className={`cursor-pointer px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors disabled:cursor-not-allowed ${classroom.is_grades_locked
                                                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                                                : 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'
                                            }`}
                                    >
                                        {classroom.is_grades_locked ? 'Buka Kunci Nilai Rapor' : 'Kunci Nilai Rapor'}
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {!classroom ? (
                    <div className="p-12 text-center rounded-2xl bg-white border border-gray-100 shadow-sm space-y-3">
                        <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center" aria-hidden="true">
                            <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
                            </svg>
                        </div>
                        <h3 className="text-base font-bold text-gray-800">Belum Ada Kelas Binaan</h3>
                        <p className="text-sm text-gray-500 max-w-md mx-auto">
                            Akun Anda memiliki hak akses sebagai Wali Kelas, namun belum ditugaskan ke salah satu kelas. Silakan hubungi Administrator sekolah untuk penetapan kelas binaan.
                        </p>
                    </div>
                ) : (
                    <>

                        {/* Navigation Tabs */}
                        <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                            {tabs.map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => {
                                        setActiveTab(t.id as Props['activeTab']);
                                        const targetUrl = route(t.route, classroom?.id ? { classroom_id: classroom.id } : {});
                                        window.history.replaceState(window.history.state, '', targetUrl);
                                    }}
                                    className={`cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${activeTab === t.id
                                            ? 'bg-emerald-600 text-white shadow-sm'
                                            : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200'
                                        }`}
                                >
                                    <span>{t.label}</span>
                                </button>
                            ))}
                        </div>

                        {/* Search Bar (untuk tab selain Penilaian Sikap) */}
                        {activeTab !== 'sikap' && (
                            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-gray-100 shadow-sm">
                                <div className="relative flex-1 max-w-md">
                                    <svg className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" />
                                    </svg>
                                    <input
                                        type="text"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder={
                                            activeTab === 'siswa'
                                                ? 'Cari nama, NIS, atau NISN siswa binaan...'
                                                : activeTab === 'kehadiran'
                                                    ? 'Cari rekap kehadiran siswa...'
                                                    : activeTab === 'pelanggaran'
                                                        ? 'Cari siswa, jenis pelanggaran, atau pelapor...'
                                                        : activeTab === 'keterlambatan'
                                                            ? 'Cari nama, NIS, atau catatan keterlambatan...'
                                                            : activeTab === 'sp'
                                                                ? 'Cari nama atau NIS siswa untuk Surat Peringatan (SP)...'
                                                                : 'Cari laporan semester / nilai siswa...'
                                        }
                                        className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none"
                                    />
                                </div>
                                <div className="text-xs text-gray-500 font-medium">
                                    Menampilkan{' '}
                                    <span className="font-bold text-gray-700">
                                        {activeTab === 'pelanggaran' ? filteredViolations.length : filteredStudents.length}
                                    </span>{' '}
                                    {activeTab === 'pelanggaran' ? 'laporan' : 'siswa'}
                                </div>
                            </div>
                        )}

                        {/* ========================================================= */}
                        {/* 1. TAB DAFTAR SISWA */}
                        {/* ========================================================= */}
                        {activeTab === 'siswa' && (
                            <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm animate-fade-in">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                <th className="py-3 px-4 w-12 text-center">No</th>
                                                <th className="py-3 px-4">Nama Siswa</th>
                                                <th className="py-3 px-4">NIS / NISN</th>
                                                <th className="py-3 px-4 text-center">Gender</th>
                                                <th className="py-3 px-4">Kontak / No. Telepon</th>
                                                <th className="py-3 px-4 text-center" title="Skema SP: Bebas SP (>70 Poin, Hijau), SP 1 (60-70 Poin, Kuning), SP 2 (40-59 Poin, Oranye), SP 3 (<40 Poin, Merah)">Poin Kedisiplinan</th>
                                                <th className="py-3 px-4 text-center">Status Siswa</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {filteredStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={7} className="py-12 text-center text-gray-400">
                                                        Tidak ada data siswa binaan ditemukan.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredStudents.map((s, idx) => (
                                                    <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                                                        <td className="py-3 px-4 text-center text-gray-400 font-medium">{idx + 1}</td>
                                                        <td className="py-3 px-4 font-bold text-gray-800">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                                                                    {s.name.charAt(0).toUpperCase()}
                                                                </div>
                                                                <span>{s.name}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600 font-mono">
                                                            {s.nis || '-'} {s.nisn ? <span className="text-gray-400">({s.nisn})</span> : ''}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <span
                                                                className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${s.gender === 'L' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-pink-50 text-pink-700 border border-pink-200'
                                                                    }`}
                                                            >
                                                                {s.gender === 'L' ? 'Laki-laki' : 'Perempuan'}
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600">
                                                            {s.phone ? (
                                                                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-gray-700 bg-gray-50 px-2 py-1 rounded-lg border border-gray-200">
                                                                    <svg className="w-3.5 h-3.5 text-gray-500 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                                                                </svg>
                                                                    <span>{s.phone}</span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400 italic">Belum dicatat</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            {(() => {
                                                                const d = getDisciplineBadge(
                                                                    s.violations?.total_points ?? 0,
                                                                    s.discipline?.sp_level ?? s.violations?.sp_level ?? null,
                                                                    s.discipline?.sp_label ?? s.violations?.sp_label ?? null
                                                                );
                                                                return (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setHistoryFilter('all');
                                                                            setSelectedStudentForViolations(s);
                                                                        }}
                                                                        title={`Klik untuk melihat histori pengurangan poin ${s.name} (${d.title})`}
                                                                        className={`group inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border tabular-nums transition-all hover:scale-105 hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-emerald-400 cursor-pointer ${d.className}`}
                                                                    >
                                                                        <span>{d.points} Poin</span>
                                                                        <svg className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24" aria-hidden="true">
                                                                            <circle cx="12" cy="12" r="10" fill="currentColor" />
                                                                            <circle cx="12" cy="7.25" r="1.35" fill="white" />
                                                                            <rect x="10.6" y="10.25" width="2.8" height="6.5" rx="0.4" fill="white" />
                                                                        </svg>
                                                                    </button>
                                                                );
                                                            })()}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                                                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                                Aktif
                                                            </span>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* ========================================================= */}
                        {/* 2. TAB REKAP KEHADIRAN */}
                        {/* ========================================================= */}
                        {activeTab === 'kehadiran' && (
                            <div className="space-y-4 animate-fade-in">
                                {/* Form Catat / Ubah Absensi oleh Wali Kelas */}
                                <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-xs space-y-3">
                                    <div>
                                        <h3 className="text-sm font-bold text-gray-900">
                                            Catat / Ubah Status Kehadiran Siswa (Konfirmasi Orang Tua)
                                        </h3>
                                        <p className="text-xs text-gray-600">
                                            Wali Kelas dapat mencatat ketidakhadiran baru atau mengubah status Alpa menjadi Sakit/Izin/Hadir setelah menerima konfirmasi orang tua. Poin kedisiplinan (-8/hari) otomatis menyesuaikan.
                                        </p>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
                                        <select
                                            value={attStudentId}
                                            onChange={(e) => setAttStudentId(e.target.value ? Number(e.target.value) : '')}
                                            className="cursor-pointer rounded-xl border border-gray-300 px-3 py-2 font-semibold text-gray-800"
                                        >
                                            <option value="">-- Pilih Siswa --</option>
                                            {students.map((st) => (
                                                <option key={st.id} value={st.id}>
                                                    {st.name} ({st.nis || '-'})
                                                </option>
                                            ))}
                                        </select>
                                        <input
                                            type="date"
                                            value={attDate}
                                            max={new Date().toISOString().slice(0, 10)}
                                            onChange={(e) => setAttDate(e.target.value)}
                                            className="rounded-xl border border-gray-300 px-3 py-2 font-semibold text-gray-800"
                                        />
                                        <select
                                            value={attStatus}
                                            onChange={(e) => setAttStatus(e.target.value as 'hadir' | 'sakit' | 'izin' | 'alpha')}
                                            className="cursor-pointer rounded-xl border border-gray-300 px-3 py-2 font-bold text-gray-800"
                                        >
                                            <option value="sakit">Sakit</option>
                                            <option value="izin">Izin</option>
                                            <option value="alpha">Alpa</option>
                                            <option value="hadir">Hadir (Hapus Absen)</option>
                                        </select>
                                        <input
                                            type="text"
                                            value={attNotes}
                                            maxLength={100}
                                            onChange={(e) => setAttNotes(e.target.value)}
                                            placeholder="Keterangan (misal: Surat dokter / izin ortu)"
                                            className="rounded-xl border border-gray-300 px-3 py-2 text-gray-800"
                                        />
                                        <button
                                            type="button"
                                            disabled={submittingAction || !attStudentId || !attDate}
                                            onClick={() => {
                                                if (!attStudentId) return;
                                                submitAttendanceUpdate({
                                                    student_id: Number(attStudentId),
                                                    date: attDate,
                                                    status: attStatus,
                                                    notes: attNotes,
                                                });
                                            }}
                                            className="cursor-pointer px-4 py-2 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                                        >
                                            Simpan Kehadiran
                                        </button>
                                    </div>
                                </div>

                                <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                    <th className="py-3 px-4 w-12 text-center">No</th>
                                                    <th className="py-3 px-4">Nama Siswa</th>
                                                    <th className="py-3 px-4">NIS / NISN</th>
                                                    <th className="py-3 px-4 text-center">Gender</th>
                                                    <th className="py-3 px-4 text-center">Sakit</th>
                                                    <th className="py-3 px-4 text-center">Izin</th>
                                                    <th className="py-3 px-4 text-center">Alpa</th>
                                                    <th className="py-3 px-4 text-center">Total Absen</th>
                                                    <th className="py-3 px-4 text-center">Status Kehadiran</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {filteredStudents.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={9} className="py-12 text-center text-gray-400">
                                                            Tidak ada data kehadiran siswa ditemukan.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredStudents.map((s, idx) => (
                                                        <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                                                            <td className="py-3 px-4 text-center text-gray-400 font-medium">{idx + 1}</td>
                                                            <td className="py-3 px-4 font-bold text-gray-800">{s.name}</td>
                                                            <td className="py-3 px-4 text-gray-500 font-mono">
                                                                {s.nis || '-'} {s.nisn ? `(${s.nisn})` : ''}
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                <span
                                                                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${s.gender === 'L' ? 'bg-blue-50 text-blue-700' : 'bg-pink-50 text-pink-700'
                                                                        }`}
                                                                >
                                                                    {s.gender === 'L' ? 'L' : 'P'}
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-bold text-amber-700">
                                                                {s.attendances.sakit > 0 ? (
                                                                    <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200">
                                                                        {s.attendances.sakit}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-gray-400">0</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-bold text-sky-700">
                                                                {s.attendances.izin > 0 ? (
                                                                    <span className="px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200">
                                                                        {s.attendances.izin}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-gray-400">0</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-bold text-rose-700">
                                                                {s.attendances.alpa > 0 ? (
                                                                    <span className="px-2 py-0.5 rounded-md bg-rose-50 border border-rose-200">
                                                                        {s.attendances.alpa}
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-gray-400">0</span>
                                                                )}
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-extrabold text-gray-800">
                                                                <div className="inline-flex items-center justify-center gap-1.5">
                                                                    <span>{s.attendances.total_absen} Hari</span>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setAttendanceModalStudent(s)}
                                                                        title="Lihat tanggal sakit / izin / tidak hadir"
                                                                        aria-label={`Info kehadiran ${s.name}`}
                                                                        className={`cursor-pointer inline-flex items-center justify-center w-6 h-6 rounded-full border transition-colors ${s.attendances.total_absen > 0
                                                                                ? 'bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100'
                                                                                : 'bg-gray-50 text-gray-400 border-gray-200 hover:bg-gray-100 hover:text-gray-600'
                                                                            }`}
                                                                    >
                                                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M13 16h-1v-4h-1m1-4h.01M12 2a10 10 0 100 20 10 10 0 000-20z" />
                                                                        </svg>
                                                                    </button>
                                                                </div>
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                {s.attendances.total_absen === 0 ? (
                                                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                                        Sempurna
                                                                    </span>
                                                                ) : s.attendances.total_absen < 3 ? (
                                                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                        Sangat Baik
                                                                    </span>
                                                                ) : (
                                                                    <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                                        Cukup
                                                                    </span>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>

                                {dailyAbsences.length > 0 && (
                                    <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm">
                                        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                                            <h4 className="text-xs font-bold text-gray-800">
                                                Riwayat Ketidakhadiran Harian ({dailyAbsences.length} Catatan)
                                            </h4>
                                            <span className="text-[11px] text-gray-500">Ubah status langsung per tanggal bila ada konfirmasi orang tua</span>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-gray-50/70 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                        <th className="py-2.5 px-4">Tanggal</th>
                                                        <th className="py-2.5 px-4">Siswa</th>
                                                        <th className="py-2.5 px-4">Status</th>
                                                        <th className="py-2.5 px-4">Keterangan</th>
                                                        <th className="py-2.5 px-4 text-center">Ubah Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {dailyAbsences.slice(0, 30).map((item) => (
                                                        <tr key={`${item.student_id}-${item.date}`} className="hover:bg-gray-50/70">
                                                            <td className="py-2.5 px-4 font-medium text-gray-700 whitespace-nowrap">{item.date_formatted}</td>
                                                            <td className="py-2.5 px-4 font-bold text-gray-800">
                                                                {item.student_name} <span className="text-[10px] font-mono text-gray-400">({item.student_nis})</span>
                                                            </td>
                                                            <td className="py-2.5 px-4">
                                                                <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${item.status === 'alpha'
                                                                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                                        : item.status === 'sakit'
                                                                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                                                            : 'bg-sky-50 text-sky-800 border border-sky-200'
                                                                    }`}>
                                                                    {item.status === 'alpha' ? 'Alpa' : item.status === 'sakit' ? 'Sakit' : 'Izin'}
                                                                </span>
                                                            </td>
                                                            <td className="py-2.5 px-4 text-gray-600">{item.notes || '-'}</td>
                                                            <td className="py-2.5 px-4 text-center whitespace-nowrap">
                                                                <select
                                                                    disabled={submittingAction}
                                                                    value={item.status}
                                                                    onChange={(e) =>
                                                                        submitAttendanceUpdate({
                                                                            student_id: item.student_id,
                                                                            date: item.date,
                                                                            status: e.target.value as 'hadir' | 'sakit' | 'izin' | 'alpha',
                                                                            notes: item.notes || undefined,
                                                                        })
                                                                    }
                                                                    className="cursor-pointer rounded-xl border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-bold text-gray-800"
                                                                >
                                                                    <option value="sakit">Sakit</option>
                                                                    <option value="izin">Izin</option>
                                                                    <option value="alpha">Alpa</option>
                                                                    <option value="hadir">Hadir (Hapus)</option>
                                                                </select>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* ========================================================= */}
                        {/* 3. TAB PENILAIAN SIKAP */}
                        {/* ========================================================= */}
                        {activeTab === 'sikap' && (
                            <div className="space-y-4 animate-fade-in">
                                <div className="rounded-2xl bg-white border border-gray-200 shadow-sm">
                                    <div className="p-4 bg-emerald-50/50 border-b border-emerald-100 rounded-t-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                        <div className="text-xs text-gray-600 font-medium">
                                            Menampilkan{' '}
                                            <span className="font-bold text-gray-900">{filteredStudents.length}</span>{' '}
                                            Siswa
                                        </div>
                                        <div className="relative w-full sm:w-80 md:w-96">
                                            <svg className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" />
                                            </svg>
                                            <input
                                                type="text"
                                                value={search}
                                                onChange={(e) => setSearch(e.target.value)}
                                                placeholder="Cari catatan sikap siswa..."
                                                className="w-full text-xs pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 bg-white text-gray-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none"
                                            />
                                        </div>
                                    </div>
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                    <th className="py-3 px-2.5 w-10 text-center">No</th>
                                                    <th className="py-3 px-3">Nama Siswa</th>
                                                    <th className="py-3 px-2 text-center">Poin</th>
                                                    {Object.entries(aspects).map(([aspKey, aspLabel]) => (
                                                        <th key={aspKey} className="py-3 px-1.5 text-center">{aspLabel}</th>
                                                    ))}
                                                    <th className="py-3 px-2.5 text-center">Rincian</th>
                                                    <th className="py-3 px-2 text-center">Histori Penilaian</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {filteredStudents.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={5 + Object.keys(aspects).length} className="py-12 text-center text-gray-400">
                                                            Tidak ada data penilaian sikap ditemukan.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredStudents.map((s, idx) => {
                                                        const ptsLeft = s.discipline?.points_left ?? 100;
                                                        const spLbl = s.discipline?.sp_label;
                                                        const reasonsCount = s.discipline?.reasons?.length ?? 0;
                                                        const allHistoryCount = s.all_history?.length ?? reasonsCount;

                                                        return (
                                                            <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                                                                <td className="py-3 px-2.5 text-center text-gray-400 font-medium">{idx + 1}</td>
                                                                <td className="py-3 px-3 font-bold text-gray-800">
                                                                    <div>{s.name}</div>
                                                                    <div className="text-[10px] text-gray-400 font-mono">{s.nis || '-'}</div>
                                                                </td>
                                                                <td className="py-3 px-2 text-center">
                                                                    <span className="font-black text-gray-900">{ptsLeft}</span>
                                                                    <span className="text-[10px] text-gray-400">/100</span>
                                                                    {spLbl && (
                                                                        <span className="block text-[10px] font-bold text-rose-600">{spLbl}</span>
                                                                    )}
                                                                </td>
                                                                {Object.keys(aspects).map((aspKey) => {
                                                                    const rawScore = s.attitude?.aspects?.[aspKey];
                                                                    const val = typeof rawScore === 'number' && rawScore >= 1 && rawScore <= 4 ? Math.max(2, Math.round(rawScore)) : 4;
                                                                    return (
                                                                        <td key={aspKey} className="py-2.5 px-1 text-center">
                                                                            <select
                                                                                aria-label={`Predikat aspek ${aspects[aspKey] ?? aspKey} untuk ${s.name}`}
                                                                                value={val}
                                                                                disabled={submittingAction}
                                                                                onChange={(e) => handleSingleAspectChange(s, aspKey, Number(e.target.value))}
                                                                                className={`cursor-pointer text-[10px] sm:text-[11px] font-bold py-1 px-1.5 rounded-xl border transition-colors outline-none focus:ring-2 focus:ring-emerald-400 ${val === 4
                                                                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                                                                        : val === 3
                                                                                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                                                                                            : 'bg-amber-50 text-amber-800 border-amber-300'
                                                                                    }`}
                                                                            >
                                                                                <option value={4} className="bg-white text-emerald-800 font-bold">Sangat Baik</option>
                                                                                <option value={3} className="bg-white text-blue-800 font-bold">Baik</option>
                                                                                <option value={2} className="bg-white text-amber-800 font-bold">Cukup</option>
                                                                            </select>
                                                                        </td>
                                                                    );
                                                                })}
                                                                <td className="py-3 px-2.5 text-center whitespace-nowrap">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setDrawerStudent(s)}
                                                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 cursor-pointer"
                                                                    >
                                                                        Lihat Rincian ({reasonsCount})
                                                                    </button>
                                                                </td>
                                                                <td className="py-3 px-2 text-center whitespace-nowrap">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => {
                                                                            setAllHistoryFilter('all');
                                                                            setHistoryModalStudent(s);
                                                                        }}
                                                                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                                                                    >
                                                                        Histori ({allHistoryCount})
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
                        )}

                        {/* ========================================================= */}
                        {/* 3B. TAB REKAP KETERLAMBATAN (POV WALI KELAS) */}
                        {/* ========================================================= */}
                        {activeTab === 'keterlambatan' && (
                            <div className="space-y-4 animate-fade-in">
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div className="bg-white p-4 rounded-2xl border border-gray-200">
                                        <span className="text-[11px] font-bold uppercase text-gray-500">Total Catatan Terlambat</span>
                                        <div className="text-2xl font-black text-gray-900 mt-1">
                                            {keterlambatanStats.total_records} <span className="text-xs font-normal text-gray-400">kali</span>
                                        </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl border border-amber-200">
                                        <span className="text-[11px] font-bold uppercase text-amber-700">Terlambat Pagi</span>
                                        <div className="text-2xl font-black text-amber-600 mt-1">
                                            {keterlambatanStats.pagi_count} <span className="text-xs font-normal text-gray-400">kali</span>
                                        </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl border border-orange-200">
                                        <span className="text-[11px] font-bold uppercase text-orange-700">Terlambat Siang</span>
                                        <div className="text-2xl font-black text-orange-600 mt-1">
                                            {keterlambatanStats.istirahat_count} <span className="text-xs font-normal text-gray-400">kali</span>
                                        </div>
                                    </div>
                                    <div className="bg-white p-4 rounded-2xl border border-gray-200">
                                        <span className="text-[11px] font-bold uppercase text-gray-500">Siswa Terlambat</span>
                                        <div className="text-2xl font-black text-indigo-600 mt-1">
                                            {keterlambatanStats.students_count} <span className="text-xs font-normal text-gray-400">siswa</span>
                                        </div>
                                    </div>
                                </div>

                                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                                        <div>
                                            <h2 className="text-base font-bold text-gray-900">
                                                Riwayat Keterlambatan Siswa Kelas {classroom.name}
                                            </h2>
                                            <p className="text-xs text-gray-500">
                                                Data keterlambatan pagi dan siang yang diinput oleh Guru Piket secara real-time.
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            {(['all', 'pagi', 'istirahat'] as const).map((t) => (
                                                <button
                                                    key={t}
                                                    type="button"
                                                    onClick={() => setLatenessTypeFilter(t)}
                                                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${latenessTypeFilter === t
                                                            ? 'bg-emerald-600 text-white'
                                                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                                                        }`}
                                                >
                                                    {t === 'all' ? 'Semua' : t === 'pagi' ? 'Pagi' : 'Siang'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                                        <table className="w-full text-left text-xs border-collapse">
                                            <thead>
                                                <tr className="bg-slate-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                                    <th className="py-3 px-4 w-12 text-center">No</th>
                                                    <th className="py-3 px-4">Tanggal</th>
                                                    <th className="py-3 px-4">Nama Siswa</th>
                                                    <th className="py-3 px-4 text-center">Jenis Terlambat</th>
                                                    <th className="py-3 px-4 text-center">Jam Telat</th>
                                                    <th className="py-3 px-4">Keterangan / Alasan</th>
                                                    <th className="py-3 px-4">Guru Piket</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {filteredLatenesses.length === 0 ? (
                                                    <tr>
                                                        <td colSpan={7} className="py-12 text-center text-gray-400">
                                                            Belum ada catatan keterlambatan siswa pada filter ini.
                                                        </td>
                                                    </tr>
                                                ) : (
                                                    filteredLatenesses.map((r, i) => (
                                                        <tr key={r.id} className="hover:bg-gray-50/70">
                                                            <td className="py-3 px-4 text-center text-gray-400">{i + 1}</td>
                                                            <td className="py-3 px-4 whitespace-nowrap text-gray-700">{r.date_label}</td>
                                                            <td className="py-3 px-4">
                                                                <div className="font-bold text-gray-900">{r.name}</div>
                                                                <div className="text-[10px] text-gray-400 font-mono">NIS: {r.nis}</div>
                                                            </td>
                                                            <td className="py-3 px-4 text-center">
                                                                <span
                                                                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${r.type === 'pagi'
                                                                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                            : 'bg-orange-50 text-orange-800 border-orange-200'
                                                                        }`}
                                                                >
                                                                    {r.type_label}
                                                                </span>
                                                            </td>
                                                            <td className="py-3 px-4 text-center font-mono text-gray-600">
                                                                {r.arrival_time ? r.arrival_time.replace(':', '.') : (r.late_minutes ? `${r.late_minutes} mnt` : '-')}
                                                            </td>
                                                            <td className="py-3 px-4 text-gray-700">{r.notes || '-'}</td>
                                                            <td className="py-3 px-4 text-gray-700">{r.duty_teacher_name}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* ========================================================= */}
                        {/* 4. TAB LAPORAN SEMESTER */}
                        {/* ========================================================= */}
                        {activeTab === 'laporan' && (
                            <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm animate-fade-in">
                                <div className="p-4 bg-blue-50/50 border-b border-blue-100 flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-blue-700 font-bold text-xs">Ringkasan Evaluasi Belajar:</span>
                                        <span className="text-[11px] text-gray-600">Nilai rata-rata dan ketercapaian KKM siswa kelas binaan</span>
                                    </div>
                                    <span className="text-[11px] text-blue-800 font-semibold">Semester Aktif</span>
                                </div>
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                <th className="py-3 px-4 w-12 text-center">No</th>
                                                <th className="py-3 px-4">Nama Siswa</th>
                                                <th className="py-3 px-4">NIS / NISN</th>
                                                <th className="py-3 px-4 text-center">Mapel Dinilai</th>
                                                <th className="py-3 px-4 text-center">Rata-rata Nilai</th>
                                                <th className="py-3 px-4 text-center">Di Bawah KKM</th>
                                                <th className="py-3 px-4 text-center">Status Ketuntasan</th>
                                                <th className="py-3 px-4 text-center">Rincian Nilai</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {filteredStudents.length === 0 ? (
                                                <tr>
                                                    <td colSpan={8} className="py-12 text-center text-gray-400">
                                                        Tidak ada data laporan semester ditemukan.
                                                    </td>
                                                </tr>
                                            ) : (
                                                filteredStudents.map((s, idx) => (
                                                    <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                                                        <td className="py-3 px-4 text-center text-gray-400 font-medium">{idx + 1}</td>
                                                        <td className="py-3 px-4 font-bold text-gray-800">{s.name}</td>
                                                        <td className="py-3 px-4 text-gray-500 font-mono">
                                                            {s.nis || '-'} {s.nisn ? `(${s.nisn})` : ''}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold text-[11px]">
                                                                {s.academics?.graded_subjects_count ?? 0} Mapel
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            {s.academics?.average !== null && s.academics?.average !== undefined ? (
                                                                <span className="font-mono text-sm font-extrabold text-blue-700">
                                                                    {s.academics.average}
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400">-</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            {(s.academics?.under_kkm_count ?? 0) > 0 ? (
                                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                                                    {s.academics.under_kkm_count} Mapel
                                                                </span>
                                                            ) : (
                                                                <span className="text-gray-400 text-[11px]">0 Mapel</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            {(s.academics?.graded_subjects_count ?? 0) === 0 ? (
                                                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-500">
                                                                    Belum Ada Nilai
                                                                </span>
                                                            ) : s.academics?.is_tuntas ? (
                                                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
                                                                    ✓ Tuntas KKM
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">
                                                                    Perlu Bimbingan
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => setSelectedStudentForReport(s)}
                                                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                                                            >
                                                                <span>Lihat Rincian</span>
                                                                <span>→</span>
                                                            </button>
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                        {/* ========================================================= */}
                        {/* 4. TAB CATATAN PELANGGARAN */}
                        {/* ========================================================= */}
                        {activeTab === 'pelanggaran' && (
                            <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm animate-fade-in p-6 space-y-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-gray-100">
                                    <div>
                                        <h2 className="text-base font-bold text-gray-800 flex items-center gap-2">
                                            <span>Catatan Pelanggaran Siswa Kelas {classroom.name}</span>
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">
                                                {filteredViolations.length} Laporan
                                            </span>
                                        </h2>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            Seluruh laporan kasus ketertiban siswa yang dicatat oleh Guru Mata Pelajaran pada kelas ini.
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={pelanggaranCat}
                                            onChange={(e) => {
                                                setPelanggaranCat(e.target.value);
                                                setPelanggaranPage(1);
                                            }}
                                            className="h-[38px] rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 outline-none"
                                        >
                                            <option value="">Semua Kategori</option>
                                            <option value="ringan">Ringan</option>
                                            <option value="sedang">Sedang</option>
                                            <option value="berat">Berat</option>
                                        </select>
                                        <button
                                            type="button"
                                            onClick={exportPelanggaranCSV}
                                            disabled={filteredViolations.length === 0}
                                            className="h-[38px] px-3.5 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors disabled:opacity-40"
                                        >
                                            Ekspor CSV
                                        </button>
                                    </div>
                                </div>

                                <div className="overflow-x-auto rounded-xl border border-gray-200">
                                    <table className="w-full text-left text-xs border-collapse">
                                        <thead>
                                            <tr className="bg-slate-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                                <th className="py-3 px-4 w-12 text-center">No</th>
                                                <th className="py-3 px-4">Tanggal</th>
                                                <th className="py-3 px-4 min-w-[170px]">Nama Siswa</th>
                                                <th className="py-3 px-4 min-w-[200px]">Pelanggaran</th>
                                                <th className="py-3 px-4 text-center">Kategori</th>
                                                <th className="py-3 px-4 text-center">Pengurangan Poin</th>
                                                <th className="py-3 px-4 min-w-[140px]">Guru Pelapor</th>
                                                <th className="py-3 px-4 text-center w-28">Foto Bukti</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {paginatedViolations.length === 0 ? (
                                                <tr>
                                                    <td colSpan={8} className="py-12 text-center text-gray-400">
                                                        {pelanggaranRecords.length === 0
                                                            ? 'Alhamdulillah, belum ada catatan pelanggaran siswa di kelas ini.'
                                                            : 'Tidak ada data laporan yang cocok dengan pencarian / filter.'}
                                                    </td>
                                                </tr>
                                            ) : (
                                                paginatedViolations.map((r, i) => (
                                                    <tr key={r.id} className="hover:bg-blue-50/30 transition-colors">
                                                        <td className="py-3 px-4 text-center text-gray-400 font-medium">
                                                            {(pelanggaranPage - 1) * VIOLATION_PAGE_SIZE + i + 1}.
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-600 whitespace-nowrap">
                                                            {r.date_label}
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <p className="font-bold text-gray-800">{r.name}</p>
                                                            <p className="text-[10px] text-gray-400">NIS: {r.nis}</p>
                                                        </td>
                                                        <td className="py-3 px-4">
                                                            <p className="font-semibold text-gray-800">{r.type}</p>
                                                            {r.description && (
                                                                <p className="text-[11px] text-gray-500 line-clamp-2 mt-0.5">
                                                                    {r.description}
                                                                </p>
                                                            )}
                                                        </td>
                                                        <td className="py-3 px-4 text-center">
                                                            <div className="flex flex-col items-center gap-1">
                                                                <span
                                                                    className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold border ${r.category === 'berat'
                                                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                                            : r.category === 'sedang'
                                                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                                                        }`}
                                                                >
                                                                    {r.category ? r.category.charAt(0).toUpperCase() + r.category.slice(1) : '-'}
                                                                </span>
                                                                <span
                                                                    className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${r.score >= 30 || r.validity_period === '1_tahun'
                                                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                                        }`}
                                                                >
                                                                    {r.score >= 30 || r.validity_period === '1_tahun' ? '1 Tahun (12 Bln)' : '1 Semester'}
                                                                </span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3 px-4 text-center font-extrabold text-rose-700 tabular-nums">
                                                            -{r.score} Poin
                                                        </td>
                                                        <td className="py-3 px-4 text-gray-700">
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-[11px]">
                                                                <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                                                                </svg>
                                                                <span>{r.by}</span>
                                                            </span>
                                                        </td>
                                                        <td className="py-3 px-4 text-center whitespace-nowrap">
                                                            {r.evidence_url ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setPreviewViolationPhoto(r)}
                                                                    className="cursor-pointer inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                                                                >
                                                                    <svg className="w-3.5 h-3.5 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                                                                    </svg>
                                                                    <span>Lihat Foto</span>
                                                                </button>
                                                            ) : (
                                                                <span className="text-xs text-gray-400">-</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>

                                {totalPelanggaranPages > 1 && (
                                    <div className="flex items-center justify-between gap-3 pt-2">
                                        <p className="text-xs text-gray-500">
                                            Halaman <b>{pelanggaranPage}</b> dari <b>{totalPelanggaranPages}</b>
                                        </p>
                                        <div className="flex gap-1.5">
                                            <button
                                                type="button"
                                                disabled={pelanggaranPage === 1}
                                                onClick={() => setPelanggaranPage((p) => p - 1)}
                                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                                            >
                                                ← Sebelumnya
                                            </button>
                                            <button
                                                type="button"
                                                disabled={pelanggaranPage === totalPelanggaranPages}
                                                onClick={() => setPelanggaranPage((p) => p + 1)}
                                                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40"
                                            >
                                                Selanjutnya →
                                            </button>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* ========================================================= */}
                        {/* 6. TAB SURAT PERINGATAN (SP I, II, III) & PEMANGGILAN ORANG TUA */}
                        {/* ========================================================= */}
                        {activeTab === 'sp' && (() => {
                            const sp1Students = students.filter((s) => s.discipline?.sp_level === 1);
                            const sp2Students = students.filter((s) => s.discipline?.sp_level === 2);
                            const sp3Students = students.filter((s) => s.discipline?.sp_level === 3);
                            const allSpStudents = students.filter((s) => (s.discipline?.sp_level ?? null) !== null);

                            const displayedSpStudents = filteredStudents.filter((s) => {
                                const lvl = s.discipline?.sp_level ?? null;
                                if (spFilterLevel === '1') return lvl === 1;
                                if (spFilterLevel === '2') return lvl === 2;
                                if (spFilterLevel === '3') return lvl === 3;
                                if (spFilterLevel === 'all_sp') return lvl !== null;
                                return true;
                            });

                            return (
                                <div className="space-y-5 animate-fade-in">
                                    {/* Filter Tahap SP */}
                                    <div className="flex flex-wrap items-center justify-between gap-3">
                                        <div className="flex flex-wrap items-center gap-2">
                                            {[
                                                { key: 'all_sp' as const, label: `Semua Terkena SP (${allSpStudents.length})` },
                                                { key: '1' as const, label: `SP 1 (${sp1Students.length})` },
                                                { key: '2' as const, label: `SP 2 (${sp2Students.length})` },
                                                { key: '3' as const, label: `SP 3 (${sp3Students.length})` },
                                                { key: 'all_students' as const, label: `Semua Siswa Kelas (${students.length})` },
                                            ].map((pill) => (
                                                <button
                                                    key={pill.key}
                                                    type="button"
                                                    onClick={() => setSpFilterLevel(pill.key)}
                                                    className={`cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                                                        spFilterLevel === pill.key
                                                            ? 'bg-slate-900 text-white border-slate-900'
                                                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                                                    }`}
                                                >
                                                    {pill.label}
                                                </button>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Tabel Siswa & Cetak Surat Peringatan */}
                                    <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm">
                                        <div className="overflow-x-auto">
                                            <table className="w-full text-left text-xs border-collapse">
                                                <thead>
                                                    <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-600">
                                                        <th className="py-3 px-4 w-12 text-center">No</th>
                                                        <th className="py-3 px-4">Nama Siswa &amp; NIS</th>
                                                        <th className="py-3 px-4 text-center">Status SP Otomatis</th>
                                                        <th className="py-3 px-4">Aspek Terpotong (Rincian Poin)</th>
                                                        <th className="py-3 px-4">Ringkasan Potongan</th>
                                                        <th className="py-3 px-4 text-center">Aksi Surat Resmi</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-gray-100">
                                                    {displayedSpStudents.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={6} className="py-12 text-center text-gray-500">
                                                                {spFilterLevel === 'all_sp'
                                                                    ? 'Belum ada siswa kelas ini yang mencapai ambang Surat Peringatan (SP I, II, III).'
                                                                    : 'Tidak ada siswa yang sesuai dengan filter yang dipilih.'}
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        displayedSpStudents.map((s, idx) => {
                                                            const disc = s.discipline;
                                                            const spLvl = disc?.sp_level ?? null;
                                                            const spLbl = disc?.sp_label ?? null;
                                                            const aspectEntries = Object.values(disc?.aspects ?? {});
                                                            const deductedAspects = aspectEntries
                                                                .filter((a) => a.deductions > 0)
                                                                .sort((a, b) => b.deductions - a.deductions);
                                                            const targetLevelForQuickPrint = spLvl ?? 1;

                                                            return (
                                                                <tr key={s.id} className="hover:bg-gray-50/70 transition-colors">
                                                                    <td className="py-3.5 px-4 text-center text-gray-500 font-medium">{idx + 1}</td>
                                                                    <td className="py-3.5 px-4">
                                                                        <div className="font-bold text-gray-900">{s.name}</div>
                                                                        <div className="text-[11px] text-gray-500 font-mono">NIS: {s.nis || '-'}</div>
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center">
                                                                        <div className="flex flex-col items-center gap-1">
                                                                            {spLbl ? (
                                                                                <span
                                                                                    className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                                                                                        spLvl === 3
                                                                                            ? 'bg-rose-100 text-rose-800 border-rose-300'
                                                                                            : spLvl === 2
                                                                                            ? 'bg-orange-100 text-orange-800 border-orange-300'
                                                                                            : 'bg-amber-100 text-amber-800 border-amber-300'
                                                                                    }`}
                                                                                >
                                                                                    {spLbl}
                                                                                </span>
                                                                            ) : (
                                                                                <span className="inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                                                    Bebas SP
                                                                                </span>
                                                                            )}
                                                                            {s.sp_print_status ? (
                                                                                <span
                                                                                    className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-800 border border-teal-200"
                                                                                    title={`Terakhir dicetak: ${s.sp_print_status.printed_at || '-'}`}
                                                                                >
                                                                                    Sudah Dicetak ({s.sp_print_status.printed_at})
                                                                                </span>
                                                                            ) : spLbl ? (
                                                                                <span className="inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                                                                    Belum Dicetak
                                                                                </span>
                                                                            ) : null}
                                                                        </div>
                                                                    </td>
                                                                    <td className="py-3.5 px-4">
                                                                        {deductedAspects.length === 0 ? (
                                                                            <span className="text-gray-500">Semua aspek aman (100 poin)</span>
                                                                        ) : (
                                                                            <div className="flex flex-wrap gap-1.5">
                                                                                {deductedAspects.map((a, aIdx) => (
                                                                                    <span
                                                                                        key={aIdx}
                                                                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-bold border ${
                                                                                            a.sp_level
                                                                                                ? 'bg-rose-50 text-rose-800 border-rose-200'
                                                                                                : 'bg-slate-100 text-slate-700 border-slate-200'
                                                                                        }`}
                                                                                        title={`Sisa skor aspek ${a.label}: ${a.points_left}/100`}
                                                                                    >
                                                                                        <span>{a.label}:</span>
                                                                                        <span className="font-mono">-{a.deductions}</span>
                                                                                        <span className="text-[10px] font-medium opacity-75">(sisa {a.points_left})</span>
                                                                                    </span>
                                                                                ))}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-4">
                                                                        <div className="font-bold text-rose-700 font-mono">
                                                                            -{disc?.total_deductions ?? 0} Poin (Sisa {disc?.points_left ?? 100})
                                                                        </div>
                                                                        {disc && disc.total_deductions > 0 && (
                                                                            <div className="text-[11px] text-gray-600 mt-0.5">
                                                                                Pelanggaran: -{disc.deductions.mapel} | Alpa: -{disc.deductions.alpha} | Telat: -{disc.deductions.late}
                                                                            </div>
                                                                        )}
                                                                    </td>
                                                                    <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                                                        <div className="inline-flex items-center justify-center gap-2">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => openSpModal(s)}
                                                                                className="cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-xs transition-colors"
                                                                            >
                                                                                Atur &amp; Cetak SP
                                                                            </button>
                                                                            <a
                                                                                href={route('guru.wali-kelas.surat-peringatan.pdf', {
                                                                                    ...(classroom?.id ? { classroom_id: classroom.id } : {}),
                                                                                    student_id: s.id,
                                                                                    sp_level: targetLevelForQuickPrint,
                                                                                    print: 1,
                                                                                })}
                                                                                target="_blank"
                                                                                rel="noreferrer"
                                                                                className="cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 shadow-xs transition-colors"
                                                                                title="Langsung unduh Surat Peringatan dalam format Word (.docx) agar siap diedit"
                                                                            >
                                                                                Unduh Word
                                                                            </a>
                                                                        </div>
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
                            );
                        })()}

                    </>
                )}
            </div>

            {/* Modal Preview Foto Bukti Pelanggaran */}
            {previewViolationPhoto && previewViolationPhoto.evidence_url && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
                    onClick={() => setPreviewViolationPhoto(null)}
                >
                    <div
                        className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-gray-100"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-gray-900">Foto Bukti Laporan Pelanggaran</h3>
                                <p className="text-xs text-gray-500 mt-0.5 truncate">
                                    {previewViolationPhoto.name} (NIS: {previewViolationPhoto.nis}) &bull; {previewViolationPhoto.date_label}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewViolationPhoto(null)}
                                aria-label="Tutup preview foto"
                                className="cursor-pointer w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center text-sm font-bold transition-colors shrink-0"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-5 bg-slate-50 overflow-y-auto flex-1 flex flex-col items-center justify-center gap-3">
                            <img
                                src={previewViolationPhoto.evidence_url}
                                alt={`Foto bukti pelanggaran ${previewViolationPhoto.name}`}
                                className="max-h-[62vh] w-auto object-contain rounded-xl border border-gray-200 bg-white shadow-sm"
                            />
                            <div className="w-full p-3 rounded-xl bg-white border border-gray-200 text-xs text-gray-700 space-y-1">
                                <p><span className="font-bold text-gray-900">Pelanggaran:</span> {previewViolationPhoto.type} (<span className="font-bold text-rose-700">-{previewViolationPhoto.score} Poin</span>)</p>
                                {previewViolationPhoto.description && (
                                    <p><span className="font-bold text-gray-900">Kronologi:</span> {previewViolationPhoto.description}</p>
                                )}
                                <p><span className="font-bold text-gray-900">Pelapor:</span> {previewViolationPhoto.by}</p>
                            </div>
                        </div>
                        <div className="p-4 border-t border-gray-100 bg-white flex items-center justify-end gap-2">
                            <a
                                href={previewViolationPhoto.evidence_url}
                                target="_blank"
                                rel="noreferrer"
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors"
                            >
                                Buka di Tab Baru
                            </a>
                            <button
                                type="button"
                                onClick={() => setPreviewViolationPhoto(null)}
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Detail Nilai Rapor Siswa */}
            {selectedStudentForReport && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-xl max-w-xl w-full max-h-[85vh] overflow-hidden flex flex-col">
                        <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">
                                    Rincian Nilai: {selectedStudentForReport.name}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5 font-mono">
                                    NIS: {selectedStudentForReport.nis || '-'} • Kelas {classroom?.name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedStudentForReport(null)}
                                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-sm font-bold transition-colors"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4">
                            {(!selectedStudentForReport.academics?.subjects || selectedStudentForReport.academics.subjects.length === 0) ? (
                                <div className="text-center py-10 text-gray-400 space-y-2">
                                    <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center" aria-hidden="true">
                                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                                        </svg>
                                    </div>
                                    <p className="text-sm font-semibold text-gray-600">Belum Ada Nilai Mata Pelajaran</p>
                                    <p className="text-xs text-gray-400 max-w-xs mx-auto">
                                        Guru mata pelajaran belum menginput nilai tugas, ulangan, atau ujian untuk siswa ini pada semester aktif.
                                    </p>
                                </div>
                            ) : (
                                <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden">
                                    {selectedStudentForReport.academics.subjects.map((sub) => (
                                        <div key={sub.subject_id} className="p-3.5 flex items-center justify-between bg-white hover:bg-gray-50 transition-colors">
                                            <div>
                                                <p className="font-bold text-gray-800 text-xs">{sub.subject_name}</p>
                                                <p className="text-[10px] text-gray-400 mt-0.5">
                                                    KKM: <span className="font-semibold text-gray-600">{sub.kkm}</span> • {sub.count} entri nilai
                                                </p>
                                            </div>
                                            <div className="text-right flex items-center gap-3">
                                                <div>
                                                    <span className="text-base font-extrabold font-mono text-gray-900">{sub.average}</span>
                                                </div>
                                                <span
                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${sub.is_under_kkm
                                                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                                            : 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                                        }`}
                                                >
                                                    {sub.is_under_kkm ? 'Di Bawah KKM' : 'Tuntas'}
                                                </span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div className="p-4 border-t border-gray-100 bg-gray-50 flex items-center justify-end gap-2">
                            {classroom && (
                                <a
                                    href={route('guru.wali-kelas.rapor-nilai.pdf', {
                                        classroom_id: classroom.id,
                                        student_id: selectedStudentForReport.id,
                                    })}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
                                >
                                    Cetak Rapor Nilai
                                </a>
                            )}
                            <button
                                type="button"
                                onClick={() => setSelectedStudentForReport(null)}
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-100 transition-colors"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Modal Detail Histori Pengurangan Poin Siswa */}
            {selectedStudentForViolations && (() => {
                const disc = selectedStudentForViolations.discipline;
                const totalDeducted = disc?.total_deductions ?? selectedStudentForViolations.violations?.total_points ?? 0;
                const discipline = getDisciplineBadge(
                    totalDeducted,
                    disc?.sp_level ?? selectedStudentForViolations.violations?.sp_level ?? null,
                    disc?.sp_label ?? selectedStudentForViolations.violations?.sp_label ?? null
                );
                const allReasons = disc?.reasons ?? [];
                const violationReasonsCount = allReasons.filter((r) => r.source !== 'alpha' && r.source !== 'piket').length;
                const alphaReasonsCount = allReasons.filter((r) => r.source === 'alpha').length;
                const lateReasonsCount = allReasons.filter((r) => r.source === 'piket').length;

                const filteredReasons = allReasons.filter((r) => {
                    if (historyFilter === 'alpha') return r.source === 'alpha';
                    if (historyFilter === 'piket') return r.source === 'piket';
                    if (historyFilter === 'pelanggaran') return r.source !== 'alpha' && r.source !== 'piket';
                    return true;
                });

                const spLabel = disc?.sp_label ?? selectedStudentForViolations.violations?.sp_label ?? null;
                const spStage = spLabel
                    ? `Surat Peringatan (${spLabel})`
                    : 'Bebas SP (Tertib)';

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col border border-gray-100">
                            {/* Modal Header */}
                            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <svg className="w-5 h-5 text-blue-600 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                                            <circle cx="12" cy="12" r="10" fill="currentColor" />
                                            <circle cx="12" cy="7.25" r="1.35" fill="white" />
                                            <rect x="10.6" y="10.25" width="2.8" height="6.5" rx="0.4" fill="white" />
                                        </svg>
                                        <h3 className="text-lg font-bold text-gray-800">
                                            Histori Pengurangan Poin Kedisiplinan
                                        </h3>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1 font-mono">
                                        {selectedStudentForViolations.name} • NIS: {selectedStudentForViolations.nis || '-'} • Kelas {classroom?.name}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedStudentForViolations(null);
                                        setHistoryFilter('all');
                                    }}
                                    className="cursor-pointer w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center text-sm font-bold transition-colors"
                                >
                                    ✕
                                </button>
                            </div>

                            {/* Body Content */}
                            <div className="p-6 overflow-y-auto space-y-5">
                                {/* Ringkasan Status Poin */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Modal Awal</p>
                                        <p className="text-base font-extrabold text-gray-800 font-mono mt-0.5">100 Poin</p>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-rose-50/60 border border-rose-100">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-rose-700/80">Total Pengurangan</p>
                                        <p className="text-base font-extrabold text-rose-700 font-mono mt-0.5">-{totalDeducted} Poin</p>
                                        {disc && totalDeducted > 0 && (
                                            <p className="text-[10px] text-rose-700/80 mt-0.5 leading-tight">
                                                Pelanggaran: -{disc.deductions.mapel} • Alpa: -{disc.deductions.alpha} • Telat: -{disc.deductions.late}
                                            </p>
                                        )}
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Sisa Saldo Poin</p>
                                        <div className="mt-0.5">
                                            <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-extrabold border ${discipline.className}`}>
                                                {discipline.points} Poin
                                            </span>
                                        </div>
                                    </div>
                                    <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-gray-500">Status Tahapan SP</p>
                                        <p className="text-xs font-bold text-gray-800 mt-1 truncate" title={spStage}>
                                            {spStage}
                                        </p>
                                    </div>
                                </div>

                                {/* Daftar Riwayat Kasus Terpadu (Pelanggaran + Alpa + Terlambat) */}
                                <div className="space-y-3">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-600">
                                            Daftar Catatan Kedisiplinan ({filteredReasons.length})
                                        </h4>
                                        {allReasons.length > 0 && (
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {[
                                                    { key: 'all' as const, label: `Semua (${allReasons.length})` },
                                                    { key: 'pelanggaran' as const, label: `Pelanggaran (${violationReasonsCount})` },
                                                    { key: 'alpha' as const, label: `Alpa (${alphaReasonsCount})` },
                                                    { key: 'piket' as const, label: `Terlambat (${lateReasonsCount})` },
                                                ].map((tab) => (
                                                    <button
                                                        key={tab.key}
                                                        type="button"
                                                        onClick={() => setHistoryFilter(tab.key)}
                                                        className={`cursor-pointer px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors ${historyFilter === tab.key
                                                                ? 'bg-slate-800 text-white border-slate-800'
                                                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                                            }`}
                                                    >
                                                        {tab.label}
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>

                                    {filteredReasons.length === 0 ? (
                                        <div className="text-center py-10 rounded-2xl border border-dashed border-gray-200 p-6 space-y-2">
                                            <div className="mx-auto w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center" aria-hidden="true">
                                                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </div>
                                            <p className="text-sm font-bold text-gray-700">
                                                {allReasons.length === 0
                                                    ? 'Tidak Ada Catatan Pengurangan Poin'
                                                    : 'Tidak Ada Catatan pada Filter Ini'}
                                            </p>
                                            <p className="text-xs text-gray-500 max-w-sm mx-auto">
                                                {allReasons.length === 0
                                                    ? 'Siswa ini belum memiliki catatan pelanggaran, alpa, maupun keterlambatan pada periode berjalan. Saldo poin tetap utuh 100 Poin.'
                                                    : 'Pilih tab "Semua" atau kategori lain untuk melihat catatan pengurangan poin siswa.'}
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="space-y-2.5">
                                            {filteredReasons.map((r, idx) => {
                                                const isAlpha = r.source === 'alpha';
                                                const isLate = r.source === 'piket';
                                                const badgeClass = isAlpha
                                                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                    : isLate
                                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                        : r.category === 'berat'
                                                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                            : r.category === 'sedang'
                                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                                : 'bg-emerald-50 text-emerald-800 border-emerald-200';
                                                const badgeLabel = isAlpha
                                                    ? 'Absensi Harian'
                                                    : isLate
                                                        ? 'Guru Piket'
                                                        : r.category
                                                            ? r.category.charAt(0).toUpperCase() + r.category.slice(1)
                                                            : 'Pelanggaran';

                                                return (
                                                    <div
                                                        key={r.id || idx}
                                                        className="p-3.5 rounded-2xl border border-gray-100 bg-white hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                                    >
                                                        <div className="space-y-1 flex-1">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="text-[11px] font-semibold text-gray-500">
                                                                    {r.date_formatted || r.date}
                                                                </span>
                                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                                                                    {badgeLabel}
                                                                </span>
                                                                <span
                                                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${r.points >= 30 || r.validity_period === '1_tahun'
                                                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                                        }`}
                                                                >
                                                                    {r.validity_label ||
                                                                        (r.points >= 30 || r.validity_period === '1_tahun'
                                                                            ? 'Berlaku 1 Tahun (12 Bulan)'
                                                                            : 'Berlaku 1 Semester')}
                                                                </span>
                                                            </div>
                                                            <p className="text-sm font-bold text-gray-800">
                                                                {r.label}
                                                            </p>
                                                            {r.notes && (
                                                                <p className="text-xs text-gray-600 bg-gray-50 p-2 rounded-xl border border-gray-100 italic">
                                                                    "{r.notes}"
                                                                </p>
                                                            )}
                                                            <p className="text-[11px] text-gray-500">
                                                                Dicatat oleh: <span className="font-semibold text-gray-700">{r.by}</span>
                                                            </p>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                            <span className="text-base font-extrabold text-rose-700 font-mono">
                                                                -{r.points} Poin
                                                            </span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Modal Footer */}
                            <div className="p-4 px-6 border-t border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-between gap-3">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const studentName = selectedStudentForViolations.name;
                                        setSelectedStudentForViolations(null);
                                        setSearch(studentName);
                                        router.get(route('guru.wali-kelas.pelanggaran', classroom?.id ? { classroom_id: classroom.id } : {}));
                                    }}
                                    className="cursor-pointer text-xs font-bold text-blue-700 hover:text-blue-800 hover:underline inline-flex items-center gap-1"
                                >
                                    <span>Buka di Tab Catatan Pelanggaran Kelas</span>
                                    <span>→</span>
                                </button>
                                <div className="flex flex-wrap items-center gap-2">
                                    <a
                                        href={route('guru.wali-kelas.laporan.pdf', {
                                            ...(classroom?.id ? { classroom_id: classroom.id } : {}),
                                            student_id: selectedStudentForViolations.id,
                                            pelanggaran_only: 1,
                                            print: 1,
                                        })}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="cursor-pointer px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors inline-flex items-center gap-1.5"
                                    >
                                        <span>Cetak / Simpan PDF</span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedStudentForViolations(null)}
                                        className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* Modal Konfigurasi & Cetak Surat Peringatan (SP) & Pemanggilan Orang Tua */}
            {spModalStudent && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fade-in">
                    <div className="bg-white rounded-3xl shadow-2xl max-w-xl w-full max-h-[90vh] overflow-hidden flex flex-col border border-gray-200">
                        <div className="p-5 px-6 border-b border-gray-100 flex items-center justify-between bg-slate-50">
                            <div>
                                <h3 className="text-base font-extrabold text-gray-900">
                                    Cetak Surat Peringatan &amp; Pemanggilan Orang Tua
                                </h3>
                                <p className="text-xs text-gray-600 mt-0.5 font-mono">
                                    {spModalStudent.name} • NIS: {spModalStudent.nis || '-'} • Kelas {classroom?.name}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSpModalStudent(null)}
                                className="cursor-pointer w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-6 overflow-y-auto space-y-4 text-xs">
                            <div>
                                <label className="block font-bold text-gray-700 mb-1.5">Jenis Surat Resmi</label>
                                <div className="grid grid-cols-2 gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setLetterType('sp')}
                                        className={`cursor-pointer p-3 rounded-xl border text-left transition-all ${letterType === 'sp'
                                                ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-500/20'
                                                : 'bg-white border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        <p className="font-extrabold text-gray-900">Surat Peringatan (SP)</p>
                                        <p className="text-[11px] text-gray-500 mt-0.5">Ditujukan ke siswa (SP I / II / III)</p>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setLetterType('panggilan')}
                                        className={`cursor-pointer p-3 rounded-xl border text-left transition-all ${letterType === 'panggilan'
                                                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-500/20'
                                                : 'bg-white border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        <p className="font-extrabold text-gray-900">Pemanggilan Orang Tua</p>
                                        <p className="text-[11px] text-gray-500 mt-0.5">Undangan pertemuan ke orang tua/wali</p>
                                    </button>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {letterType === 'sp' && (
                                    <div>
                                        <label className="block font-bold text-gray-700 mb-1.5">Tahap Surat Peringatan</label>
                                        <select
                                            value={spLevelOverride}
                                            onChange={(e) => {
                                                const lvl = Number(e.target.value) as 1 | 2 | 3;
                                                const roman = lvl === 3 ? 'III' : lvl === 2 ? 'II' : 'I';
                                                setSpLevelOverride(lvl);
                                                setCallAgenda(`Pemanggilan Orang Tua/Wali dan Penyerahan Surat Peringatan ${roman} (SP ${roman})`);
                                            }}
                                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                        >
                                            <option value={1}>Peringatan Tingkat I (SP I) - Skor 60-70</option>
                                            <option value={2}>Peringatan Tingkat II (SP II) - Skor 40-59</option>
                                            <option value={3}>Peringatan Tingkat III (SP III) - Skor &lt; 40</option>
                                        </select>
                                    </div>
                                )}
                                <div className={letterType === 'panggilan' ? 'sm:col-span-2' : ''}>
                                    <div className="flex items-center justify-between mb-1.5">
                                        <label className="block font-bold text-gray-700">Nomor Surat (Opsional)</label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (!nomorSuratManualMode) {
                                                    setNomorSurat(resolvedNomorSurat || `001${nomorSuratSuffix}`);
                                                    setNomorSuratManualMode(true);
                                                } else {
                                                    setNomorSuratManualMode(false);
                                                }
                                            }}
                                            className="cursor-pointer text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline"
                                        >
                                            {nomorSuratManualMode ? 'Gunakan shortcut 3 angka' : 'Edit manual penuh'}
                                        </button>
                                    </div>
                                    {nomorSuratManualMode ? (
                                        <input
                                            type="text"
                                            value={nomorSurat}
                                            onChange={(e) => setNomorSurat(e.target.value)}
                                            placeholder={`Contoh: 021${nomorSuratSuffix}`}
                                            className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                        />
                                    ) : (
                                        <div className="flex items-stretch rounded-xl border border-gray-300 bg-white overflow-hidden focus-within:border-indigo-500 focus-within:ring-2 focus-within:ring-indigo-200">
                                            <input
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={3}
                                                value={nomorSuratUrut}
                                                onChange={(e) => setNomorSuratUrut(e.target.value.replace(/\D/g, '').slice(0, 3))}
                                                placeholder="021"
                                                aria-label="3 angka pertama nomor surat"
                                                className="w-16 shrink-0 border-0 bg-white px-2.5 py-2 text-center text-xs font-bold text-gray-900 focus:outline-none focus:ring-0"
                                            />
                                            <span className="flex-1 flex items-center bg-slate-50 border-l border-gray-200 px-2.5 py-2 text-xs font-semibold text-slate-600 select-all truncate">
                                                {nomorSuratSuffix}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {letterType === 'panggilan' && (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-1.5">Hari, Tanggal Pertemuan</label>
                                            <input
                                                type="date"
                                                value={callDate}
                                                onChange={(e) => setCallDate(e.target.value)}
                                                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-1.5">Waktu</label>
                                            <input
                                                type="text"
                                                value={callTime}
                                                onChange={(e) => setCallTime(e.target.value)}
                                                placeholder="09.30 WIB"
                                                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-1.5">Tempat</label>
                                            <input
                                                type="text"
                                                value={callPlace}
                                                onChange={(e) => setCallPlace(e.target.value)}
                                                placeholder="Kantor Guru SMA Kristen Immanuel"
                                                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                            />
                                        </div>
                                        <div>
                                            <label className="block font-bold text-gray-700 mb-1.5">Guru yang Ditemui</label>
                                            <input
                                                type="text"
                                                value={teacherToMeet}
                                                onChange={(e) => setTeacherToMeet(e.target.value)}
                                                placeholder="Nama Wali Kelas / Guru BK"
                                                className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                            />
                                        </div>
                                    </div>
                                </>
                            )}

                            {letterType === 'sp' && spLevelOverride > 1 && (
                                <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer select-none">
                                    <input
                                        type="checkbox"
                                        checked={includePrevSp}
                                        onChange={(e) => setIncludePrevSp(e.target.checked)}
                                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <span className="text-xs text-gray-700">
                                        Sertakan keterangan <b>&ldquo;telah diberi Peringatan Tingkat {spLevelOverride === 3 ? 'II' : 'I'} sebelumnya&rdquo;</b>
                                    </span>
                                </label>
                            )}

                            <div>
                                <label className="block font-bold text-gray-700 mb-1.5">
                                    Edit Narasi Surat Manual (Opsional)
                                </label>
                                <textarea
                                    rows={4}
                                    value={customNarrative}
                                    onChange={(e) => setCustomNarrative(e.target.value)}
                                    placeholder={
                                        letterType === 'sp'
                                            ? 'Kosongkan untuk memakai narasi resmi otomatis (SP I / SP II & III dengan rincian poin & masa berlaku). Isi jika ingin mengubah redaksi surat secara manual.'
                                            : 'Kosongkan untuk kalimat penutup standar surat pemanggilan orang tua, atau isi untuk menambah/mengubah narasi.'
                                    }
                                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                                />
                            </div>

                            <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                                Format dokumen menggunakan kertas <b>F4</b> (Arial 12pt, spasi 1.5) dengan kop &amp; footer resmi SMA Kristen Immanuel penuh atas-bawah serta tanda tangan <b>Kepala Satuan Pendidikan (Siaw Leng, S.T., M.Si.)</b>. Untuk <b>Surat Peringatan (SP)</b>, file otomatis terunduh dalam format <b>Word (.docx)</b> agar bisa langsung diedit.
                            </div>
                        </div>

                        <div className="p-4 px-6 border-t border-gray-100 bg-gray-50 flex flex-wrap items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setSpModalStudent(null)}
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold bg-gray-200 text-gray-800 hover:bg-gray-300 transition-colors"
                            >
                                Batal
                            </button>
                            <a
                                href={route('guru.wali-kelas.surat-peringatan.pdf', {
                                    ...(classroom?.id ? { classroom_id: classroom.id } : {}),
                                    student_id: spModalStudent.id,
                                    letter_type: letterType,
                                    sp_level: spLevelOverride,
                                    ...(letterType === 'sp' && spLevelOverride > 1 && includePrevSp ? { include_prev_sp: 1 } : {}),
                                    print: 1,
                                    ...(resolvedNomorSurat ? { nomor_surat: resolvedNomorSurat } : {}),
                                    ...(customNarrative.trim() ? { custom_narrative: customNarrative.trim() } : {}),
                                    ...(teacherToMeet.trim() ? { teacher_to_meet: teacherToMeet.trim() } : {}),
                                    ...(callDate ? { call_date: callDate } : {}),
                                    ...(callTime.trim() ? { call_time: callTime.trim() } : {}),
                                    ...(callPlace.trim() ? { call_place: callPlace.trim() } : {}),
                                    ...(callAgenda.trim() ? { call_agenda: callAgenda.trim() } : {}),
                                })}
                                target="_blank"
                                rel="noreferrer"
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors inline-flex items-center gap-1.5"
                            >
                                <svg className="w-4 h-4 shrink-0" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                </svg>
                                <span>
                                    {letterType === 'sp'
                                        ? `Unduh Word (SP ${spLevelOverride === 3 ? 'III' : spLevelOverride === 2 ? 'II' : 'I'})`
                                        : 'Cetak Surat Pemanggilan Orang Tua'}
                                </span>
                            </a>
                        </div>
                    </div>
                </div>
            )}

            {overrideModal && classroom && (() => {
                const isWorse = overrideModal.newScore < overrideModal.suggestedScore;
                const invalidDeduction = isWorse && pointDeductionInput <= 0;

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                if (overrideReasonInput.trim().length < 3 || invalidDeduction) return;
                                submitSingleAspectChange(
                                    overrideModal.student.id,
                                    overrideModal.aspectKey,
                                    overrideModal.newScore,
                                    overrideReasonInput.trim(),
                                    Math.max(0, pointDeductionInput)
                                );
                            }}
                            className="bg-white rounded-3xl shadow-2xl max-w-lg w-full overflow-hidden border border-gray-100"
                        >
                            <div className="px-6 py-4 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-amber-950">
                                        Alasan Penyesuaian Nilai Sikap
                                    </h3>
                                    <p className="text-xs text-amber-800 mt-0.5">
                                        Nilai yang dipilih berbeda dari Predikat Otomatis sistem sehingga wajib menyertakan alasan resmi.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setOverrideModal(null)}
                                    className="cursor-pointer w-8 h-8 rounded-full bg-white border border-amber-200 hover:bg-amber-100 text-amber-900 flex items-center justify-center text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="p-6 space-y-4 text-xs">
                                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                                    <div className="flex justify-between gap-2">
                                        <span className="text-gray-500">Siswa</span>
                                        <span className="font-bold text-gray-900">{overrideModal.student.name}</span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span className="text-gray-500">Aspek Sikap</span>
                                        <span className="font-bold text-gray-900">{aspects[overrideModal.aspectKey] ?? overrideModal.aspectKey}</span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span className="text-gray-500">Predikat Otomatis Sistem</span>
                                        <span className="font-bold text-emerald-700">
                                            {scoreToPredicateLabel(overrideModal.suggestedScore)}
                                        </span>
                                    </div>
                                    <div className="flex justify-between gap-2">
                                        <span className="text-gray-500">Nilai Baru Dipilih</span>
                                        <span className="font-bold text-indigo-700">
                                            {scoreToPredicateLabel(overrideModal.newScore)}
                                        </span>
                                    </div>
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-800 mb-1.5">
                                        Alasan Penyesuaian <span className="text-rose-600">*</span>
                                    </label>
                                    <textarea
                                        required
                                        minLength={3}
                                        maxLength={500}
                                        rows={3}
                                        autoFocus
                                        value={overrideReasonInput}
                                        onChange={(e) => setOverrideReasonInput(e.target.value)}
                                        placeholder="Contoh: Siswa menunjukkan perilaku kurang sopan saat kegiatan kelas berlangsung meskipun tidak tercatat di poin mapel..."
                                        className="w-full rounded-2xl border border-gray-300 px-3.5 py-2.5 text-xs text-gray-800 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                                    />
                                    <p className="text-[11px] text-gray-500 mt-1">
                                        Catatan ini akan tercetak pada PDF laporan sikap sebagai <b>Catatan Khusus Wali Kelas</b>.
                                    </p>
                                </div>

                                <div>
                                    <label className="block font-bold text-gray-800 mb-1.5">
                                        Potongan Poin <span className="text-rose-600">*</span>
                                    </label>
                                    <input
                                        type="number"
                                        min={isWorse ? 1 : 0}
                                        max={100}
                                        required
                                        value={pointDeductionInput}
                                        onChange={(e) => setPointDeductionInput(Math.max(0, Number(e.target.value) || 0))}
                                        className="w-full rounded-2xl border border-gray-300 px-3.5 py-2.5 text-xs font-bold text-gray-900 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20"
                                    />
                                    <p className="text-[11px] text-gray-500 mt-1">
                                        {isWorse
                                            ? 'Wajib diisi (> 0) karena nilai diturunkan, agar poin siswa otomatis terpotong dan tercatat di riwayat pelanggaran.'
                                            : 'Opsional (default 0). Jika diisi > 0, poin siswa akan terpotong sesuai nominal.'}
                                    </p>
                                </div>
                            </div>

                            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setOverrideModal(null)}
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={submittingAction || overrideReasonInput.trim().length < 3 || invalidDeduction}
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50"
                                >
                                    Simpan Penyesuaian
                                </button>
                            </div>
                        </form>
                    </div>
                );
            })()}

            {showPrintModal && classroom && (() => {
                const qPrint = printStudentSearch.trim().toLowerCase();
                const visibleStudents = students.filter(
                    (s) =>
                        !qPrint ||
                        s.name.toLowerCase().includes(qPrint) ||
                        (s.nis || '').toLowerCase().includes(qPrint)
                );
                const violatingCount = students.filter(isStudentProblematic).length;
                const selectedIdsParam = selectedPrintStudentIds.join(',');

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col border border-gray-100">
                            <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900">
                                        Pilih Siswa untuk Dicetak — Kelas {classroom.name}
                                    </h3>
                                    <p className="text-xs text-gray-600 mt-0.5">
                                        Pilih satu atau beberapa siswa saja agar lebih hemat kertas dan tertata rapi.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowPrintModal(false)}
                                    className="cursor-pointer w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="px-6 py-3 border-b border-gray-100 bg-white space-y-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setSelectedPrintStudentIds(
                                                students
                                                    .filter(isStudentProblematic)
                                                    .map((s) => s.id)
                                            )
                                        }
                                        className="cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                                    >
                                        Hanya yang Ada Pelanggaran ({violatingCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPrintStudentIds(students.map((s) => s.id))}
                                        className="cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                                    >
                                        ✓ Pilih Semua ({students.length})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setSelectedPrintStudentIds([])}
                                        className="cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold bg-gray-100 text-gray-700 hover:bg-gray-200"
                                    >
                                        Kosongkan
                                    </button>
                                    <span className="ml-auto text-xs font-bold text-emerald-700">
                                        {selectedPrintStudentIds.length} siswa dipilih
                                    </span>
                                </div>
                                <input
                                    type="search"
                                    value={printStudentSearch}
                                    onChange={(e) => setPrintStudentSearch(e.target.value)}
                                    placeholder="Cari nama atau NIS siswa..."
                                    className="w-full rounded-xl border border-gray-300 px-3.5 py-2 text-xs text-gray-800 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                                />
                            </div>

                            <div className="p-4 px-6 overflow-y-auto flex-1 space-y-1.5">
                                {visibleStudents.length === 0 ? (
                                    <p className="text-center text-xs text-gray-500 py-8">Tidak ada siswa yang cocok dengan pencarian.</p>
                                ) : (
                                    visibleStudents.map((s) => {
                                        const checked = selectedPrintStudentIds.includes(s.id);
                                        const deductions = s.discipline?.total_deductions ?? 0;
                                        const ptsLeft = s.discipline?.points_left ?? 100;
                                        const casesCount = s.discipline?.reasons?.length ?? 0;

                                        return (
                                            <label
                                                key={s.id}
                                                className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${checked
                                                        ? 'bg-emerald-50/70 border-emerald-300'
                                                        : 'bg-white border-gray-200 hover:bg-gray-50'
                                                    }`}
                                            >
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <input
                                                        type="checkbox"
                                                        checked={checked}
                                                        onChange={() => togglePrintStudent(s.id)}
                                                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                                    />
                                                    <div className="min-w-0">
                                                        <p className="text-xs font-bold text-gray-900 truncate">{s.name}</p>
                                                        <p className="text-[11px] text-gray-500 font-mono">NIS: {s.nis || '-'}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2 shrink-0">
                                                    {deductions > 0 ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                                            -{deductions} Poin ({casesCount} catatan)
                                                        </span>
                                                    ) : s.attitude?.predicate === 'Cukup' ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                            Sikap: {s.attitude.predicate}
                                                        </span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Aman
                                                        </span>
                                                    )}
                                                    <span className="text-xs font-extrabold font-mono text-gray-800 w-16 text-right">
                                                        {ptsLeft} Poin
                                                    </span>
                                                </div>
                                            </label>
                                        );
                                    })
                                )}
                            </div>

                            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex flex-wrap items-center justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowPrintModal(false)}
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100"
                                >
                                    Batal
                                </button>
                                <a
                                    href={
                                        selectedPrintStudentIds.length > 0
                                            ? route('guru.wali-kelas.laporan.pdf', {
                                                classroom_id: classroom.id,
                                                student_ids: selectedIdsParam,
                                                print: 1,
                                            })
                                            : '#'
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={(e) => {
                                        if (selectedPrintStudentIds.length === 0) {
                                            e.preventDefault();
                                        } else {
                                            setShowPrintModal(false);
                                        }
                                    }}
                                    className={`px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors ${selectedPrintStudentIds.length === 0 ? 'opacity-40 pointer-events-none' : ''
                                        }`}
                                >
                                    Cetak Terpilih ({selectedPrintStudentIds.length})
                                </a>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {historyModalStudent && (() => {
                const items = historyModalStudent.all_history ?? [];
                const activeCount = items.filter((i) => i.is_active).length;
                const expiredCount = items.filter((i) => !i.is_active).length;
                const filtered = items.filter((i) => {
                    if (allHistoryFilter === 'active') return i.is_active;
                    if (allHistoryFilter === 'expired') return !i.is_active;
                    return true;
                });

                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col border border-gray-100">
                            <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900">
                                        Histori Penilaian &amp; Pelanggaran Lengkap
                                    </h3>
                                    <p className="text-xs text-gray-600 mt-0.5">
                                        {historyModalStudent.name} ({historyModalStudent.nis || '-'}) · Mencakup catatan aktif maupun yang sudah lewat masa berlakunya
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setHistoryModalStudent(null)}
                                    className="cursor-pointer w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="px-6 py-3 border-b border-gray-100 bg-white flex flex-wrap items-center gap-2">
                                {[
                                    { key: 'all' as const, label: `Semua (${items.length})` },
                                    { key: 'active' as const, label: `Masih Berlaku (${activeCount})` },
                                    { key: 'expired' as const, label: `Sudah Lewat / Kadaluarsa (${expiredCount})` },
                                ].map((pill) => (
                                    <button
                                        key={pill.key}
                                        type="button"
                                        onClick={() => setAllHistoryFilter(pill.key)}
                                        className={`cursor-pointer px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${allHistoryFilter === pill.key
                                                ? 'bg-indigo-600 text-white border-indigo-600'
                                                : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                                            }`}
                                    >
                                        {pill.label}
                                    </button>
                                ))}
                            </div>

                            <div className="p-6 overflow-y-auto flex-1 space-y-2.5">
                                {filtered.length === 0 ? (
                                    <div className="text-center py-10 rounded-2xl border border-dashed border-gray-200 p-6">
                                        <p className="text-sm font-bold text-gray-700">Tidak Ada Riwayat Catatan</p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Siswa ini belum memiliki catatan pelanggaran, alpa, maupun keterlambatan pada filter ini.
                                        </p>
                                    </div>
                                ) : (
                                    filtered.map((item) => (
                                        <div
                                            key={item.id}
                                            className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${item.is_active
                                                    ? 'bg-white border-gray-200'
                                                    : 'bg-gray-50/80 border-gray-200/70 opacity-85'
                                                }`}
                                        >
                                            <div className="space-y-1 flex-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-[11px] font-bold text-gray-600">
                                                        {item.date_formatted}
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                        {item.aspect_label}
                                                    </span>
                                                    {item.is_active ? (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                            Masih Berlaku
                                                        </span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-200 text-gray-700">
                                                            Sudah Lewat / Tidak Berlaku
                                                        </span>
                                                    )}
                                                    <span className="text-[10px] text-gray-500">
                                                        ({item.period_label})
                                                    </span>
                                                </div>
                                                <p className="text-xs font-extrabold text-gray-900">{item.label}</p>
                                                {item.notes && (
                                                    <p className="text-[11px] text-gray-600">Catatan: {item.notes}</p>
                                                )}
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <p className="text-[10px] text-gray-500">
                                                        Sumber: {item.source_label} · Dicatat oleh: {item.by || '-'} · {item.validity_label}
                                                    </p>
                                                    {item.clean_date_label && (
                                                        <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                                            {item.clean_date_label}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <span className={`text-sm font-black font-mono ${item.is_active ? 'text-rose-700' : 'text-gray-400 line-through'}`}>
                                                    -{item.points} Poin
                                                </span>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </div>

                            <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setHistoryModalStudent(null)}
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-gray-800 bg-white border border-gray-300 hover:bg-gray-100"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {attendanceModalStudent && (() => {
                const details = attendanceModalStudent.attendances.details ?? [];
                return (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
                        <div className="bg-white rounded-3xl shadow-2xl max-w-lg w-full max-h-[85vh] overflow-hidden flex flex-col border border-gray-100">
                            <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-3">
                                <div>
                                    <h3 className="text-base font-extrabold text-gray-900">
                                        Rincian Tanggal Ketidakhadiran
                                    </h3>
                                    <p className="text-xs text-gray-600 mt-0.5">
                                        {attendanceModalStudent.name} &bull; NIS: {attendanceModalStudent.nis || '-'}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setAttendanceModalStudent(null)}
                                    className="cursor-pointer w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-bold"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="px-6 py-3 bg-white border-b border-gray-100 grid grid-cols-3 gap-2 text-center">
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                                    <p className="text-[10px] font-bold uppercase text-amber-800">Sakit</p>
                                    <p className="text-base font-black text-amber-900">{attendanceModalStudent.attendances.sakit}</p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-sky-50 border border-sky-200">
                                    <p className="text-[10px] font-bold uppercase text-sky-800">Izin</p>
                                    <p className="text-base font-black text-sky-900">{attendanceModalStudent.attendances.izin}</p>
                                </div>
                                <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200">
                                    <p className="text-[10px] font-bold uppercase text-rose-800">Alpa</p>
                                    <p className="text-base font-black text-rose-900">{attendanceModalStudent.attendances.alpa}</p>
                                </div>
                            </div>

                            <div className="p-5 overflow-y-auto flex-1 space-y-2">
                                {details.length === 0 ? (
                                    <div className="py-8 text-center text-xs text-gray-500">
                                        Tidak ada catatan tanggal sakit, izin, maupun alpa pada semester ini.
                                    </div>
                                ) : (
                                    details.map((d, idx) => {
                                        const badgeCls =
                                            d.status === 'sakit'
                                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                                : d.status === 'izin'
                                                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                                                    : 'bg-rose-50 text-rose-800 border-rose-200';
                                        const statusLabel =
                                            d.status === 'sakit'
                                                ? 'Sakit'
                                                : d.status === 'izin'
                                                    ? 'Izin'
                                                    : 'Alpa (Tidak Hadir)';
                                        return (
                                            <div
                                                key={`${d.date}-${idx}`}
                                                className="flex items-start justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50/60"
                                            >
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-gray-900">{d.date_formatted}</p>
                                                    {d.notes && (
                                                        <p className="text-[11px] text-gray-600 mt-0.5">
                                                            Catatan: {d.notes}
                                                        </p>
                                                    )}
                                                </div>
                                                <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                                                    {statusLabel}
                                                </span>
                                            </div>
                                        );
                                    })
                                )}
                            </div>

                            <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex justify-end">
                                <button
                                    type="button"
                                    onClick={() => setAttendanceModalStudent(null)}
                                    className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-gray-800 bg-white border border-gray-300 hover:bg-gray-100"
                                >
                                    Tutup
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {drawerStudent && drawerStudent.discipline && (
                <ReasonDrawer
                    open={Boolean(drawerStudent)}
                    onClose={() => setDrawerStudent(null)}
                    studentName={drawerStudent.name}
                    studentNis={drawerStudent.nis || '-'}
                    classroomName={classroom?.name}
                    finalPredicate={drawerStudent.attitude?.predicate}
                    discipline={drawerStudent.discipline}
                />
            )}
        </AuthenticatedLayout>
    );
}
