import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

interface Assignment { id: number; subject: string; classroom: string; kkm: number }
interface Student { id: number; nis: string; name: string }
interface Assessment { key: string; type: string; label: string; date: string | null; max_score: number }

interface Props {
    semesterReady: boolean;
    assignments: Assignment[];
    selectedId: number | null;
    types: { [k: string]: string };
    weights?: { [k: string]: number };
    today: string;
    students: Student[];
    assessments: Assessment[];
    scores: { [studentId: string]: { [key: string]: number } };
}

const INPUT =
    'w-full h-[46px] rounded-xl border border-gray-300 bg-gray-100/90 text-sm text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 px-3.5 shadow-xs transition-all outline-none';
const LABEL = 'block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2';

const TYPE_STYLE: { [k: string]: string } = {
    tugas: 'bg-sky-50 text-sky-800 border-sky-200',
    uh: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    pts: 'bg-amber-50 text-amber-800 border-amber-200',
    pas: 'bg-rose-50 text-rose-800 border-rose-200',
    blok: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function Nilai({ semesterReady, assignments, selectedId, types, weights = {}, today, students, assessments, scores }: Props) {
    const { errors } = usePage().props as any;
    const current = assignments.find((a) => a.id === selectedId) ?? null;
    const typeKeys = Object.keys(types);

    const [type, setType] = useState(typeKeys[1] ?? typeKeys[0] ?? 'uh');
    const [label, setLabel] = useState('');
    const [date, setDate] = useState(today);
    const [inputs, setInputs] = useState<{ [id: number]: string }>({});
    const [editingKey, setEditingKey] = useState<string | null>(null);
    const [activeRowId, setActiveRowId] = useState<number | null>(null);
    const [processing, setProcessing] = useState(false);
    const [deleting, setDeleting] = useState<Assessment | null>(null);
    const [search, setSearch] = useState('');
    const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

    // State Modal Impor CSV Hibrida
    const [showImportModal, setShowImportModal] = useState(false);
    const [importType, setImportType] = useState(typeKeys[0] ?? 'tugas');
    const [importLabel, setImportLabel] = useState('');
    const [importDate, setImportDate] = useState(today);
    const [importMaxScore, setImportMaxScore] = useState('100');
    const [importOverwrite, setImportOverwrite] = useState(false);
    const [importFile, setImportFile] = useState<File | null>(null);

    const draftStorageKey = selectedId ? `portal_nilai_draft_${selectedId}` : null;

    // Muat draf lokal jika ada ketika kelas/mapel berganti
    useEffect(() => {
        setEditingKey(null);
        setDraftSavedAt(null);
        if (draftStorageKey) {
            try {
                const raw = localStorage.getItem(draftStorageKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && typeof parsed === 'object') {
                        setType(parsed.type || (typeKeys[1] ?? typeKeys[0] ?? 'uh'));
                        setLabel(parsed.label || '');
                        setDate(parsed.date || today);
                        setInputs(parsed.inputs || {});
                        setDraftSavedAt('Draf terakhir dipulihkan otomatis');
                        return;
                    }
                }
            } catch {
                // Abaikan jika gagal membaca localStorage
            }
        }
        setLabel('');
        setDate(today);
        setInputs({});
    }, [selectedId]);

    // Simpan draf otomatis ke localStorage saat mengetik penilaian baru
    useEffect(() => {
        if (!draftStorageKey || editingKey !== null) return;
        const hasAnyInput = label.trim() !== '' || Object.values(inputs).some((v) => v !== '');
        try {
            if (hasAnyInput) {
                localStorage.setItem(draftStorageKey, JSON.stringify({ type, label, date, inputs }));
                setDraftSavedAt('Draf tersimpan otomatis di perangkat ini');
            } else {
                localStorage.removeItem(draftStorageKey);
                setDraftSavedAt(null);
            }
        } catch {
            // Abaikan jika storage penuh
        }
    }, [type, label, date, inputs, draftStorageKey, editingKey]);

    // Tutup modal dengan tombol Escape (R-32)
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showImportModal) setShowImportModal(false);
                if (deleting) setDeleting(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showImportModal, deleting]);

    const clearDraft = () => {
        if (draftStorageKey) {
            try {
                localStorage.removeItem(draftStorageKey);
            } catch {
                // Abaikan
            }
        }
        setDraftSavedAt(null);
    };

    const resetForm = () => {
        setEditingKey(null);
        setLabel('');
        setDate(today);
        setInputs({});
        clearDraft();
    };

    const changeAssignment = (id: string) => {
        router.get(route('guru.mapel.nilai'), { ts: id }, { preserveScroll: true });
    };

    const startEdit = (a: Assessment) => {
        setEditingKey(a.key);
        setType(a.type);
        setLabel(a.label);
        setDate(a.date ?? today);
        const next: { [id: number]: string } = {};
        students.forEach((s) => {
            const v = scores[String(s.id)]?.[a.key];
            next[s.id] = (v === undefined || v === null) ? '0' : String(v);
        });
        setInputs(next);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    // Pintasan 1-Klik Nama Penilaian Berikutnya (Sangat membantu guru senior)
    const applyQuickPreset = (presetType: string, prefix: string, isSingle = false) => {
        if (editingKey) return;
        setType(presetType);
        if (isSingle) {
            setLabel(prefix);
            return;
        }
        const existingCount = assessments.filter((a) => a.type === presetType).length;
        setLabel(`${prefix} ${existingCount + 1}`);
    };

    const fillEmptyWithKkm = () => {
        const kkmVal = String(current?.kkm ?? 75);
        const next = { ...inputs };
        students.forEach((s) => {
            if (next[s.id] === undefined || next[s.id].trim() === '') {
                next[s.id] = kkmVal;
            }
        });
        setInputs(next);
    };

    const fillEmptyWithZero = () => {
        const next = { ...inputs };
        students.forEach((s) => {
            if (next[s.id] === undefined || next[s.id].trim() === '') {
                next[s.id] = '0';
            }
        });
        setInputs(next);
    };

    const filledCount = Object.values(inputs).filter((v) => v !== '' && !isNaN(parseFloat(v))).length;

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        if (!current || !label.trim() || processing) return;
        router.post(
            route('guru.mapel.nilai.store'),
            {
                teacher_subject_id: current.id,
                type,
                label: label.trim(),
                date,
                max_score: 100,
                scores: students.map((s) => ({
                    student_id: s.id,
                    score: inputs[s.id] === undefined || inputs[s.id] === '' || inputs[s.id] === null ? 0 : Number(inputs[s.id])
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: resetForm,
            }
        );
    };

    const destroy = () => {
        if (!current || !deleting || processing) return;
        router.delete(route('guru.mapel.nilai.destroy'), {
            data: { teacher_subject_id: current.id, type: deleting.type, label: deleting.label },
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                setDeleting(null);
            },
        });
    };

    const kkm = current?.kkm ?? 75;

    const percent = (sid: number, a: Assessment) => {
        const raw = scores[String(sid)]?.[a.key];
        const v = raw === undefined || raw === null ? 0 : raw;
        const max = a.max_score > 0 ? a.max_score : 100;
        return Math.min(100, Math.max(0, (v / max) * 100));
    };

    const average = (sid: number) => {
        if (assessments.length === 0) return null;
        const byType: Record<string, number[]> = {};
        assessments.forEach((a) => {
            const p = percent(sid, a);
            if (!byType[a.type]) byType[a.type] = [];
            byType[a.type].push(p);
        });
        const presentTypes = Object.keys(byType);
        if (presentTypes.length === 0) return null;

        let weightedSum = 0;
        let totalWeight = 0;
        presentTypes.forEach((t) => {
            const items = byType[t];
            const typeAvg = items.reduce((x, y) => x + y, 0) / items.length;
            const w = weights[t] !== undefined && weights[t] > 0 ? Number(weights[t]) : 1;
            weightedSum += typeAvg * w;
            totalWeight += w;
        });

        return totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 10) / 10 : null;
    };

    const visible = useMemo(() => {
        const q = search.trim().toLowerCase();
        return q ? students.filter((s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)) : students;
    }, [students, search]);

    const classAvg = useMemo(() => {
        const list = students.map((s) => average(s.id)).filter((v): v is number => v !== null);
        return list.length ? list.reduce((x, y) => x + y, 0) / list.length : null;
    }, [students, assessments, scores]);

    const underKkm = students.filter((s) => {
        const a = average(s.id);
        return a !== null && a < kkm;
    }).length;

    // Navigasi keyboard ala Excel pada baris input nilai
    const handleScoreKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, rowIndex: number) => {
        if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault();
            const nextInput = document.querySelector<HTMLInputElement>(`input[data-score-row="${rowIndex + 1}"]`);
            if (nextInput) {
                nextInput.focus();
                nextInput.select();
            }
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            const prevInput = document.querySelector<HTMLInputElement>(`input[data-score-row="${rowIndex - 1}"]`);
            if (prevInput) {
                prevInput.focus();
                prevInput.select();
            }
        }
    };

    const exportCSV = () => {
        if (!students.length || !current) return;
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const head = ['No', 'NIS', 'Nama', ...assessments.map((a) => `${a.label}`), 'Rata-rata'];
        const lines = [head.join(',')];
        students.forEach((s, i) => {
            const avg = average(s.id);
            lines.push([
                i + 1,
                s.nis,
                s.name,
                ...assessments.map((a) => {
                    const v = scores[String(s.id)]?.[a.key];
                    return (v === undefined || v === null) ? 0 : v;
                }),
                avg === null ? '' : avg.toFixed(1)
            ].map(esc).join(','));
        });
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `nilai-${current.subject}-${current.classroom}.csv`.replace(/\s+/g, '-');
        a.click();
        URL.revokeObjectURL(url);
    };

    const downloadImportTemplate = () => {
        if (!students.length || !current) return;
        const lines = ['nis;nama_siswa;nilai'];
        students.forEach((s) => {
            lines.push(`${s.nis};${s.name.replace(/;/g, ',')};`);
        });
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `template-impor-nilai-${current.subject}-${current.classroom}.csv`.replace(/\s+/g, '-');
        a.click();
        URL.revokeObjectURL(url);
    };

    const submitImportCsv = (e: React.FormEvent) => {
        e.preventDefault();
        if (!current || !importLabel.trim() || !importFile || processing) return;

        router.post(
            route('guru.mapel.nilai.import'),
            {
                teacher_subject_id: current.id,
                type: importType,
                label: importLabel.trim(),
                date: importDate,
                max_score: Number(importMaxScore) || 100,
                overwrite_existing: importOverwrite,
                file: importFile,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    setShowImportModal(false);
                    setImportLabel('');
                    setImportFile(null);
                },
            }
        );
    };

    return (
        <AuthenticatedLayout header="Guru Mapel - Input Nilai" activeSubRole="guru_mapel">
            <Head title="Guru Mapel - Input Nilai" />

            <div className="p-5 lg:p-8 space-y-6">
                {/* Navigation Tabs (gaya Wali Kelas) */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-2">
                    <div className="flex gap-2 overflow-x-auto">
                        <Link
                            href={route('guru.mapel.nilai')}
                            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-blue-600 text-white shadow-sm"
                        >
                            <span>Input Nilai</span>
                        </Link>
                        <Link
                            href={route('guru.mapel.pelanggaran')}
                            prefetch="mount"
                            className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                        >
                            <span>Catat Pelanggaran</span>
                        </Link>
                    </div>
                    {draftSavedAt && !editingKey && (
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                            <span>{draftSavedAt}</span>
                            <button
                                type="button"
                                onClick={resetForm}
                                className="underline font-bold ml-1 hover:text-amber-950"
                            >
                                Bersihkan Draf
                            </button>
                        </div>
                    )}
                </div>

                {Object.keys(errors ?? {}).length > 0 && (
                    <div className="px-5 py-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                        {Object.values(errors).map((err, i) => (
                            <p key={i} className="text-sm font-semibold">{String(err)}</p>
                        ))}
                    </div>
                )}

                {!semesterReady && (
                    <div className="px-5 py-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm font-semibold">
                        Semester aktif belum diatur. Hubungi administrator.
                    </div>
                )}

                {assignments.length === 0 ? (
                    <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-10 text-center text-gray-500 text-sm">
                        Anda belum memiliki penugasan mapel/kelas pada semester aktif. Hubungi administrator untuk penugasan mengajar.
                    </div>
                ) : (
                    <>
                        {/* PILIH MAPEL & KELAS */}
                        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
                            <label htmlFor="select-assignment-nilai" className={LABEL}>1. Pilih Mata Pelajaran & Kelas</label>
                            <select
                                id="select-assignment-nilai"
                                value={selectedId ?? ''}
                                onChange={(e) => changeAssignment(e.target.value)}
                                className={`${INPUT} sm:max-w-xl font-semibold`}
                            >
                                {assignments.map((a) => (
                                    <option key={a.id} value={a.id}>{a.subject} - Kelas {a.classroom}</option>
                                ))}
                            </select>
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                                {[
                                    { l: 'Jumlah Siswa', v: students.length, textCol: 'text-blue-600', bgCol: 'bg-blue-50/70 border-blue-100' },
                                    { l: 'Jumlah Penilaian', v: assessments.length, textCol: 'text-emerald-600', bgCol: 'bg-emerald-50/70 border-emerald-100' },
                                    { l: 'Rata-rata Kelas', v: classAvg === null ? '-' : classAvg.toFixed(1), textCol: 'text-indigo-600', bgCol: 'bg-indigo-50/70 border-indigo-100' },
                                    { l: `Di bawah KKM (${fmt(kkm)})`, v: underKkm, textCol: underKkm > 0 ? 'text-rose-600' : 'text-emerald-600', bgCol: underKkm > 0 ? 'bg-rose-50/70 border-rose-100' : 'bg-emerald-50/70 border-emerald-100' },
                                ].map((s) => (
                                    <div key={s.l} className={`rounded-xl border px-4 py-3.5 transition-all ${s.bgCol}`}>
                                        <div className="flex items-center justify-between mb-1">
                                            <span className="text-xs text-gray-700 font-semibold">{s.l}</span>
                                        </div>
                                        <p className={`text-2xl font-extrabold tabular-nums ${s.textCol}`}>{s.v}</p>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* FORM + GRID */}
                        <form onSubmit={save} className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
                            <div className="p-6 border-b border-gray-100 bg-slate-50/50 flex flex-col sm:flex-row items-start justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-gray-800">
                                        {editingKey ? `Mode Ubah Penilaian: ${label}` : '2. Isi atau Perbarui Penilaian'}
                                    </h2>
                                    <p className="text-xs text-gray-600 mt-1">
                                        {editingKey
                                            ? 'Ubah angka nilai pada kolom paling kanan (0 sampai 100), lalu klik tombol Simpan Perubahan di bawah.'
                                            : 'Pilih tombol pintasan nama penilaian di bawah atau ketik manual, lalu isi nilai (0-100) di kolom paling kanan. Tekan Enter untuk pindah ke baris siswa berikutnya.'}
                                    </p>
                                </div>
                                {editingKey && (
                                    <button type="button" onClick={resetForm} className="px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-gray-200/80 hover:bg-gray-300 transition-colors">
                                        ✕ Batal Ubah
                                    </button>
                                )}
                            </div>

                            {/* Pintasan 1-Klik Nama Penilaian */}
                            {!editingKey && (
                                <div className="px-6 pt-5 pb-1">
                                    <span className="block text-xs font-bold text-gray-600 mb-2">
                                        Pintasan Isi Cepat Nama Penilaian (Klik salah satu agar tidak perlu mengetik):
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                        <button
                                            type="button"
                                            onClick={() => applyQuickPreset('tugas', 'Tugas')}
                                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 transition-colors"
                                        >
                                            + Tugas Berikutnya
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyQuickPreset('uh', 'UH')}
                                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                                        >
                                            + Ulangan Harian (UH) Berikutnya
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyQuickPreset('pts', 'PTS', true)}
                                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors"
                                        >
                                            + PTS (Tengah Semester)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => applyQuickPreset('pas', 'PAS', true)}
                                            className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-50 text-rose-800 border border-rose-200 hover:bg-rose-100 transition-colors"
                                        >
                                            + PAS (Akhir Semester)
                                        </button>
                                    </div>
                                </div>
                            )}

                            <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label htmlFor="input-label-nilai" className={LABEL}>Nama Penilaian</label>
                                    <input
                                        id="input-label-nilai"
                                        className={INPUT}
                                        maxLength={100}
                                        disabled={!!editingKey}
                                        value={label}
                                        onChange={(e) => setLabel(e.target.value)}
                                        placeholder="Contoh: UH 1 atau Tugas 1"
                                    />
                                </div>
                                <div>
                                    <label htmlFor="select-type-nilai" className={LABEL}>Jenis Komponen</label>
                                    <select
                                        id="select-type-nilai"
                                        className={INPUT}
                                        value={type}
                                        disabled={!!editingKey}
                                        onChange={(e) => setType(e.target.value)}
                                    >
                                        {typeKeys.map((k) => <option key={k} value={k}>{types[k]}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="input-date-nilai" className={LABEL}>Tanggal Penilaian</label>
                                    <input
                                        id="input-date-nilai"
                                        type="date"
                                        className={INPUT}
                                        max={today}
                                        value={date}
                                        onChange={(e) => setDate(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="px-6 pb-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="search"
                                        aria-label="Cari NIS atau nama siswa"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="Cari NIS / nama siswa..."
                                        className="h-[42px] w-full sm:w-64 rounded-xl border border-gray-300 bg-gray-100/90 text-xs px-3.5 text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                                    />
                                    <button
                                        type="button"
                                        onClick={fillEmptyWithKkm}
                                        title={`Isi otomatis siswa yang masih kosong dengan nilai KKM (${fmt(kkm)})`}
                                        className="h-[42px] px-3.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 border border-slate-300 hover:bg-slate-200 transition-colors"
                                    >
                                        Isi Kosong = KKM ({fmt(kkm)})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={fillEmptyWithZero}
                                        title="Isi otomatis siswa yang masih kosong dengan nilai 0"
                                        className="h-[42px] px-3.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 border border-slate-300 hover:bg-slate-200 transition-colors"
                                    >
                                        Isi Kosong = 0
                                    </button>
                                    {filledCount > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setInputs({})}
                                            className="h-[42px] px-3.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
                                        >
                                            Kosongkan Kolom Input
                                        </button>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setImportType(type);
                                            setImportLabel(label || '');
                                            setImportDate(date || today);
                                            setShowImportModal(true);
                                        }}
                                        className="h-[42px] px-4 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                                    >
                                        Impor CSV Nilai
                                    </button>
                                    <button
                                        type="button"
                                        onClick={exportCSV}
                                        className="h-[42px] px-4 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-colors"
                                    >
                                        Unduh Rekap CSV
                                    </button>
                                </div>
                            </div>

                            <div className="px-6 pb-6">
                                <div className="overflow-x-auto rounded-xl border border-gray-200">
                                    <table className="min-w-full text-sm">
                                        <thead>
                                            <tr className="bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-600 border-b border-gray-200">
                                                <th className="px-3 py-3 text-center w-12">No</th>
                                                <th className="px-3 py-3 text-left">NIS</th>
                                                <th className="px-3 py-3 text-left min-w-[210px] sticky left-0 z-10 bg-slate-100 border-r border-gray-200">
                                                    Nama Siswa
                                                </th>
                                                {assessments.map((a) => (
                                                    <th key={a.key} className={`px-3 py-2.5 text-center min-w-[125px] ${editingKey === a.key ? 'bg-blue-100/80' : ''}`}>
                                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${TYPE_STYLE[a.type] ?? ''}`}>
                                                            {types[a.type] ?? a.type}
                                                        </span>
                                                        <p className="mt-1 normal-case text-gray-800 text-xs font-bold">{a.label}</p>
                                                        <div className="mt-1.5 flex justify-center gap-1.5 normal-case">
                                                            <button
                                                                type="button"
                                                                onClick={() => startEdit(a)}
                                                                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100"
                                                            >
                                                                Ubah
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setDeleting(a)}
                                                                className="px-2 py-1 rounded-lg text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100"
                                                            >
                                                                Hapus
                                                            </button>
                                                        </div>
                                                    </th>
                                                ))}
                                                <th className="px-3 py-3 text-center w-28">Rata-rata</th>
                                                <th className="px-3 py-3 text-center w-40 sticky right-0 z-10 bg-blue-100/90 text-blue-900 border-l border-blue-200">
                                                    {label.trim() || 'Kolom Input Nilai'}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-gray-100">
                                            {visible.length === 0 ? (
                                                <tr><td colSpan={5 + assessments.length} className="px-4 py-10 text-center text-gray-400">Tidak ada siswa yang cocok dengan pencarian.</td></tr>
                                            ) : (
                                                visible.map((s, rowIdx) => {
                                                    const avg = average(s.id);
                                                    const val = inputs[s.id] ?? '';
                                                    const numVal = val !== '' ? parseFloat(val) : null;
                                                    const isRowActive = activeRowId === s.id;
                                                    return (
                                                        <tr
                                                            key={s.id}
                                                            className={`transition-colors ${
                                                                isRowActive
                                                                    ? 'bg-amber-50/80'
                                                                    : 'hover:bg-blue-50/30'
                                                            }`}
                                                        >
                                                            <td className="px-3 py-2.5 text-center text-gray-500 font-medium">{students.indexOf(s) + 1}.</td>
                                                            <td className="px-3 py-2.5 text-gray-600 tabular-nums">{s.nis}</td>
                                                            <td className={`px-3 py-2.5 font-bold text-gray-800 sticky left-0 z-10 border-r border-gray-100 ${
                                                                isRowActive ? 'bg-amber-50' : 'bg-white'
                                                            }`}>
                                                                {s.name}
                                                            </td>
                                                            {assessments.map((a) => {
                                                                const raw = scores[String(s.id)]?.[a.key];
                                                                const v = raw === undefined || raw === null ? 0 : raw;
                                                                const p = percent(s.id, a);
                                                                return (
                                                                    <td key={a.key} className={`px-3 py-2.5 text-center tabular-nums ${p < kkm ? 'text-rose-600 font-bold' : 'text-gray-700'}`}>
                                                                        {fmt(v)}
                                                                    </td>
                                                                );
                                                            })}
                                                            <td className="px-3 py-2.5 text-center">
                                                                {avg === null ? (
                                                                    <span className="text-gray-400">-</span>
                                                                ) : (
                                                                    <span className={`inline-flex px-2.5 py-1 rounded-lg text-xs font-bold ${avg < kkm ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                                                                        {avg.toFixed(1)}
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className={`px-3 py-2 sticky right-0 z-10 border-l border-blue-100 ${
                                                                isRowActive ? 'bg-amber-100/80' : 'bg-blue-50/60'
                                                            }`}>
                                                                <input
                                                                    type="text"
                                                                    inputMode="decimal"
                                                                    data-score-row={rowIdx}
                                                                    aria-label={`Nilai ${label || 'baru'} untuk ${s.name}`}
                                                                    value={val}
                                                                    onFocus={() => setActiveRowId(s.id)}
                                                                    onBlur={() => setActiveRowId(null)}
                                                                    onKeyDown={(e) => handleScoreKeyDown(e, rowIdx)}
                                                                    onChange={(e) => {
                                                                        const v = e.target.value.replace(',', '.');
                                                                        if (v === '') {
                                                                            setInputs({ ...inputs, [s.id]: '' });
                                                                            return;
                                                                        }
                                                                        if (/^\d*\.?\d*$/.test(v)) {
                                                                            const num = parseFloat(v);
                                                                            if (!isNaN(num) && num <= 100) {
                                                                                setInputs({ ...inputs, [s.id]: v });
                                                                            }
                                                                        }
                                                                    }}
                                                                    className={`w-full h-10 text-center font-bold tabular-nums rounded-xl border text-sm outline-none transition-all ${
                                                                        numVal !== null && numVal < kkm
                                                                            ? 'border-rose-400 bg-rose-50 text-rose-800 focus:ring-2 focus:ring-rose-500/30'
                                                                            : 'border-gray-300 bg-white text-gray-900 focus:ring-2 focus:ring-blue-500/30 focus:border-blue-600'
                                                                    }`}
                                                                    placeholder="0-100"
                                                                />
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>

                            <div className="px-6 pb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-gray-100 pt-4">
                                <div className="space-y-0.5">
                                    <p className="text-xs font-bold text-gray-700">
                                        Terisi: {filledCount} dari {students.length} siswa
                                    </p>
                                    <p className="text-xs text-gray-500">
                                        Tips: Tekan tombol <kbd className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-300 font-semibold">Enter</kbd> atau panah bawah untuk langsung pindah ke baris siswa berikutnya.
                                    </p>
                                </div>
                                <button
                                    type="submit"
                                    disabled={!label.trim() || filledCount === 0 || !semesterReady || processing}
                                    className="px-8 py-3.5 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 shadow-md"
                                    style={{ background: 'linear-gradient(135deg, #2563eb, #1e40af)' }}
                                >
                                    {processing ? 'Menyimpan...' : editingKey ? 'Simpan Perubahan Nilai' : 'Simpan Nilai Sekarang'}
                                </button>
                            </div>
                        </form>
                    </>
                )}
            </div>

            {showImportModal && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <form onSubmit={submitImportCsv} className="w-full max-w-md bg-white rounded-2xl p-6 shadow-2xl space-y-4 border border-gray-100">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-gray-800">Impor Nilai dari CSV</h3>
                                <p className="text-xs text-gray-500 mt-0.5">Sinkronisasi nilai otomatis berdasarkan kunci unik NIS siswa.</p>
                            </div>
                            <button type="button" aria-label="Tutup modal impor" onClick={() => setShowImportModal(false)} className="text-gray-400 hover:text-gray-600 text-lg leading-none px-2 py-1">×</button>
                        </div>

                        <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100 flex items-center justify-between gap-2">
                            <span className="text-xs text-blue-800">Gunakan template CSV yang sudah berisi NIS kelas ini:</span>
                            <button type="button" onClick={downloadImportTemplate} className="px-3 py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-700 shrink-0">
                                Unduh Template
                            </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label htmlFor="import-label" className={LABEL}>Nama Penilaian</label>
                                <input id="import-label" className={INPUT} required maxLength={100} value={importLabel} onChange={(e) => setImportLabel(e.target.value)} placeholder="Contoh: Tugas 1" />
                            </div>
                            <div>
                                <label htmlFor="import-type" className={LABEL}>Jenis Komponen</label>
                                <select id="import-type" className={INPUT} value={importType} onChange={(e) => setImportType(e.target.value)}>
                                    {typeKeys.map((k) => <option key={k} value={k}>{types[k]}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="import-date" className={LABEL}>Tanggal Penilaian</label>
                                <input id="import-date" type="date" className={INPUT} required max={today} value={importDate} onChange={(e) => setImportDate(e.target.value)} />
                            </div>
                            <div>
                                <label htmlFor="import-max" className={LABEL}>Skor Maksimal</label>
                                <input id="import-max" type="number" min={1} max={100} className={INPUT} required value={importMaxScore} onChange={(e) => setImportMaxScore(e.target.value)} />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="import-file" className={LABEL}>File CSV (Kolom: nis;nama_siswa;nilai)</label>
                            <input
                                id="import-file"
                                type="file"
                                accept=".csv,.txt"
                                required
                                onChange={(e) => setImportFile(e.target.files?.[0] ?? null)}
                                className="w-full text-xs text-gray-700 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-emerald-700 hover:file:bg-emerald-100"
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={importOverwrite}
                                onChange={(e) => setImportOverwrite(e.target.checked)}
                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                            <span>Timpa nilai yang sudah pernah diinput manual untuk penilaian ini</span>
                        </label>

                        <div className="flex justify-end gap-2 pt-2">
                            <button type="button" onClick={() => setShowImportModal(false)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">
                                Batal
                            </button>
                            <button type="submit" disabled={!importLabel.trim() || !importFile || processing} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50">
                                {processing ? 'Mengimpor...' : 'Proses Impor CSV'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {deleting && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl border border-gray-100">
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-3" aria-hidden="true">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-bold text-gray-800">Hapus Penilaian?</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Semua nilai <span className="font-semibold text-gray-800">{deleting.label}</span> ({types[deleting.type]}) untuk kelas ini akan dihapus.
                        </p>
                        <div className="flex justify-end gap-3 mt-6">
                            <button type="button" onClick={() => setDeleting(null)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                            <button type="button" onClick={destroy} disabled={processing} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700">
                                {processing ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
