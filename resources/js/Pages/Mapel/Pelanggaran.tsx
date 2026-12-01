import StudentPicker, { PickerStudent } from '@/Components/StudentPicker';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage, Link } from '@inertiajs/react';
import { useEffect, useMemo, useRef, useState } from 'react';

interface Option { id: number; name: string }
interface SubjectOption { id: number; name: string; code: string }

interface ViolationType {
    id: number;
    name: string;
    category: 'ringan' | 'sedang' | 'berat';
    aspect?: string;
    validity_period?: 'semester' | '1_tahun' | string;
    description?: string | null;
    score: number;
}

interface Item {
    id: number;
    student_id: number;
    nis: string;
    name: string;
    classroom: string;
    violation_type_id: number;
    type: string | null;
    category: 'ringan' | 'sedang' | 'berat' | null;
    aspect?: string | null;
    validity_period?: 'semester' | '1_tahun' | string | null;
    score: number | null;
    subject_id?: number | null;
    subject_name?: string | null;
    date: string;
    date_label: string;
    description: string | null;
    evidence_url?: string | null;
    evidence_size?: number | null;
    by: string | null;
    reported_by: number;
}

interface Props {
    semesterReady: boolean;
    classrooms: Option[];
    subjects?: SubjectOption[];
    selectedSubjectId?: number | null;
    isAdmin: boolean;
    today: string;
    aspects?: Record<string, string>;
    violationTypes: ViolationType[];
    records: Item[];
}

const INPUT =
    'w-full h-[46px] rounded-xl border border-gray-300 bg-gray-100/90 text-sm text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 px-3.5 shadow-xs transition-all outline-none';
const LABEL = 'block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2';
const PAGE_SIZE = 8;

const CAT_LABEL: { [k: string]: string } = { ringan: 'Ringan', sedang: 'Sedang', berat: 'Berat' };
const CAT_STYLE: { [k: string]: string } = {
    ringan: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    sedang: 'bg-amber-50 text-amber-800 border-amber-200',
    berat: 'bg-rose-50 text-rose-800 border-rose-200',
};

function extractGroupLabel(description?: string | null): string {
    if (!description) return 'Kedisiplinan';
    const m = description.match(/Kategori\s+([^(]+)/i);
    return m ? m[1].trim() : 'Kedisiplinan';
}

function resolveValidityKey(t: ViolationType): 'semester' | '1_tahun' {
    return Number(t.score ?? 0) >= 30 || t.validity_period === '1_tahun' ? '1_tahun' : 'semester';
}

function formatFileSize(bytes?: number | null): string | null {
    if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return null;
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function Fields({
    validityFilter,
    setValidityFilter,
    aspectFilter,
    setAspectFilter,
    typeId,
    setTypeId,
    subjectId,
    setSubjectId,
    subjects,
    date,
    setDate,
    description,
    setDescription,
    evidenceFile,
    setEvidenceFile,
    existingEvidenceUrl,
    existingEvidenceSize,
    removeExistingEvidence = false,
    onRemoveExistingEvidence,
    onUndoRemoveExistingEvidence,
    requiredEvidence,
    onUploadError,
    aspects,
    types,
    today,
}: {
    validityFilter: '' | 'semester' | '1_tahun';
    setValidityFilter: (v: '' | 'semester' | '1_tahun') => void;
    aspectFilter: string;
    setAspectFilter: (v: string) => void;
    typeId: string;
    setTypeId: (v: string) => void;
    subjectId: string;
    setSubjectId: (v: string) => void;
    subjects: SubjectOption[];
    date: string;
    setDate: (v: string) => void;
    description: string;
    setDescription: (v: string) => void;
    evidenceFile: File | null;
    setEvidenceFile: (f: File | null) => void;
    existingEvidenceUrl?: string | null;
    existingEvidenceSize?: number | null;
    removeExistingEvidence?: boolean;
    onRemoveExistingEvidence?: () => void;
    onUndoRemoveExistingEvidence?: () => void;
    requiredEvidence: boolean;
    onUploadError: (msg: string) => void;
    aspects: Record<string, string>;
    types: ViolationType[];
    today: string;
}) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const selected = types.find((t) => String(t.id) === typeId);

    const typesByValidity = useMemo(() => {
        if (!validityFilter) return [];
        return types.filter((t) => resolveValidityKey(t) === validityFilter);
    }, [types, validityFilter]);

    const availableAspects = useMemo(() => {
        const seen = new Set<string>();
        const list: { key: string; label: string; count: number }[] = [];
        typesByValidity.forEach((t) => {
            const key = t.aspect || 'disiplin';
            if (!seen.has(key)) {
                seen.add(key);
                list.push({
                    key,
                    label: aspects[key] ?? extractGroupLabel(t.description),
                    count: typesByValidity.filter((x) => (x.aspect || 'disiplin') === key).length,
                });
            }
        });
        return list;
    }, [typesByValidity, aspects]);

    const filteredTypes = useMemo(() => {
        if (!validityFilter || !aspectFilter) return [];
        return typesByValidity.filter((t) => (t.aspect || 'disiplin') === aspectFilter);
    }, [typesByValidity, validityFilter, aspectFilter]);

    const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
    const [imgDim, setImgDim] = useState<{ w: number; h: number } | null>(null);
    useEffect(() => {
        setImgDim(null);
        if (!evidenceFile) {
            setLocalPreviewUrl(null);
            return;
        }
        const url = URL.createObjectURL(evidenceFile);
        setLocalPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [evidenceFile]);

    const effectiveExistingUrl = removeExistingEvidence ? null : existingEvidenceUrl;
    const previewSrc = localPreviewUrl ?? effectiveExistingUrl ?? null;
    const activeSizeLabel = formatFileSize(evidenceFile ? evidenceFile.size : (removeExistingEvidence ? null : existingEvidenceSize));

    return (
        <div className="space-y-4">
            {/* Step 1: Pilih Masa Berlaku */}
            <div>
                <label className={LABEL}>
                    1. Pilih Masa Berlaku Pelanggaran <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => {
                            setValidityFilter('semester');
                            setAspectFilter('');
                            setTypeId('');
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            validityFilter === 'semester'
                                ? 'bg-blue-50 border-blue-500 ring-2 ring-blue-500/20'
                                : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                    >
                        <p className="text-xs font-extrabold text-gray-900">Berlaku 1 Semester</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">Pelanggaran ringan &amp; sedang (&lt; 30 poin)</p>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setValidityFilter('1_tahun');
                            setAspectFilter('');
                            setTypeId('');
                        }}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                            validityFilter === '1_tahun'
                                ? 'bg-purple-50 border-purple-500 ring-2 ring-purple-500/20'
                                : 'bg-gray-50 border-gray-200 hover:bg-gray-100'
                        }`}
                    >
                        <p className="text-xs font-extrabold text-gray-900">Berlaku 1 Tahun (12 Bulan)</p>
                        <p className="text-[11px] text-gray-500 mt-0.5">Pelanggaran berat (≥ 30 poin)</p>
                    </button>
                </div>
            </div>

            {/* Step 2 & 3: Aspek & Jenis Pelanggaran (muncul bertahap) */}
            {validityFilter && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                        <label className={LABEL}>
                            2. Pilih Aspek <span className="text-rose-600">*</span>
                        </label>
                        <select
                            className={INPUT}
                            value={aspectFilter}
                            onChange={(e) => {
                                setAspectFilter(e.target.value);
                                setTypeId('');
                            }}
                        >
                            <option value="">-- Pilih Aspek --</option>
                            {availableAspects.map((a) => (
                                <option key={a.key} value={a.key}>
                                    {a.label} ({a.count} jenis)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="md:col-span-2">
                        <label className={LABEL}>
                            3. Jenis Pelanggaran <span className="text-rose-600">*</span>
                        </label>
                        <select
                            className={INPUT}
                            value={typeId}
                            disabled={!aspectFilter}
                            onChange={(e) => setTypeId(e.target.value)}
                        >
                            <option value="">
                                {aspectFilter ? '-- Pilih Jenis Pelanggaran --' : '-- Pilih Aspek Terlebih Dahulu --'}
                            </option>
                            {filteredTypes.map((t) => (
                                <option key={t.id} value={t.id}>
                                    {t.name} (-{t.score} poin)
                                </option>
                            ))}
                        </select>
                        {selected && (
                            <p className="mt-1.5 text-xs text-gray-500 flex flex-wrap items-center gap-1.5">
                                <span>Kategori:</span>
                                <span className={`inline-flex px-2 py-0.5 rounded-full border font-bold ${CAT_STYLE[selected.category]}`}>
                                    {aspects[selected.aspect || 'disiplin'] ?? extractGroupLabel(selected.description)} ({CAT_LABEL[selected.category]})
                                </span>
                                <span>•</span>
                                <span className="inline-flex px-2 py-0.5 rounded-full border font-bold bg-slate-100 text-slate-700 border-slate-300">
                                    {resolveValidityKey(selected) === '1_tahun'
                                        ? 'Berlaku 12 Bulan (1 Tahun)'
                                        : 'Berlaku 1 Semester'}
                                </span>
                                <span>•</span>
                                <span>Mengurangi <span className="font-bold text-rose-600">-{selected.score} poin</span> dari 100 poin siswa</span>
                            </p>
                        )}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                    <label className={LABEL}>Mata Pelajaran (Opsional)</label>
                    <select className={INPUT} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                        <option value="">-- Umum / Semua Mapel --</option>
                        {subjects.map((s) => (
                            <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className={LABEL}>Tanggal Kejadian</label>
                    <input type="date" className={INPUT} max={today} value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
                <div className="min-w-0">
                    <label className={LABEL}>
                        Foto Bukti &amp; TTD Siswa {requiredEvidence && <span className="text-rose-600">*</span>}
                    </label>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required={requiredEvidence && !effectiveExistingUrl}
                        onChange={(e) => {
                            const file = e.target.files?.[0] ?? null;
                            if (!file) {
                                setEvidenceFile(null);
                                return;
                            }
                            if (file.size > 50 * 1024 * 1024) {
                                e.target.value = '';
                                setEvidenceFile(null);
                                onUploadError('Ukuran / resolusi foto melebihi batas syarat upload gambar (maksimal 50 MB).');
                                return;
                            }
                            const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
                            const validExt = /\.(jpe?g|png|webp)$/i.test(file.name);
                            if (file.type && !allowedTypes.includes(file.type) && !validExt) {
                                e.target.value = '';
                                setEvidenceFile(null);
                                onUploadError('Format file harus berupa gambar JPG, JPEG, PNG, atau WEBP.');
                                return;
                            }
                            onUndoRemoveExistingEvidence?.();
                            setEvidenceFile(file);
                        }}
                        className="w-full min-w-0 text-xs text-gray-700 file:mr-3 file:py-2.5 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 rounded-xl border border-gray-300 bg-gray-100/90 p-1 cursor-pointer"
                    />
                    <p className="text-[11px] text-gray-500 mt-1">
                        {requiredEvidence
                            ? 'Wajib upload foto surat keterangan / kronologi bertanda tangan siswa (JPG/PNG/WEBP, maks. 50 MB).'
                            : 'Opsional: pilih file baru untuk mengganti foto bukti (maks. 50 MB).'}
                    </p>
                </div>
                <div className="md:col-span-3">
                    <label className={LABEL}>Kronologi / Keterangan</label>
                    <textarea
                        rows={3}
                        maxLength={2000}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        placeholder="Jelaskan kejadian, mata pelajaran/jam, dan tindakan yang sudah dilakukan..."
                        className="w-full rounded-xl border border-gray-300 bg-gray-100/90 text-sm text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 px-3.5 py-3 shadow-xs transition-all outline-none"
                    />
                </div>
                {previewSrc && (
                    <div className="md:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-4">
                        <img
                            src={previewSrc}
                            alt="Preview Foto Bukti Laporan"
                            onLoad={(e) => setImgDim({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
                            className="w-20 h-20 object-cover rounded-lg border border-gray-300 bg-white shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-gray-800 truncate">
                                {evidenceFile ? `Preview Foto: ${evidenceFile.name}` : 'Foto Bukti Tersimpan'}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 mt-1">
                                {activeSizeLabel && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                        Ukuran: {activeSizeLabel}
                                    </span>
                                )}
                                {imgDim && (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                        {imgDim.w} × {imgDim.h} px
                                    </span>
                                )}
                            </div>
                            <p className="text-[11px] text-gray-500 mt-1">
                                Foto surat keterangan &amp; tanda tangan siswa siap dilampirkan pada laporan.
                            </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 cursor-pointer"
                            >
                                Ganti Foto
                            </button>
                            {evidenceFile ? (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setEvidenceFile(null);
                                        if (fileInputRef.current) fileInputRef.current.value = '';
                                    }}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                                >
                                    Hapus Foto
                                </button>
                            ) : onRemoveExistingEvidence ? (
                                <button
                                    type="button"
                                    onClick={onRemoveExistingEvidence}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                                >
                                    Hapus Foto
                                </button>
                            ) : null}
                        </div>
                    </div>
                )}
                {!previewSrc && removeExistingEvidence && existingEvidenceUrl && (
                    <div className="md:col-span-3 p-3 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs font-semibold text-amber-900">
                            Foto bukti sebelumnya akan dihapus saat perubahan disimpan.
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-white hover:bg-blue-50 border border-blue-200 cursor-pointer"
                            >
                                Pilih Foto Baru
                            </button>
                            {onUndoRemoveExistingEvidence && (
                                <button
                                    type="button"
                                    onClick={onUndoRemoveExistingEvidence}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-amber-800 bg-amber-100 hover:bg-amber-200 border border-amber-300 cursor-pointer"
                                >
                                    Batalkan Hapus
                                </button>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function Pelanggaran({ semesterReady, classrooms, subjects = [], selectedSubjectId, isAdmin, today, aspects = {}, violationTypes, records }: Props) {
    const { auth, errors } = usePage().props as any;
    const myId: number = auth.user.id;

    const defaultSubj = subjects.length === 1 ? String(subjects[0].id) : '';
    const [student, setStudent] = useState<PickerStudent | null>(null);
    const [validityFilter, setValidityFilter] = useState<'' | 'semester' | '1_tahun'>('');
    const [aspectFilter, setAspectFilter] = useState('');
    const [typeId, setTypeId] = useState('');
    const [subjectId, setSubjectId] = useState(defaultSubj);
    const [date, setDate] = useState(today);
    const [description, setDescription] = useState('');
    const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
    const [processing, setProcessing] = useState(false);
    const [formKey, setFormKey] = useState(0);

    const resetForm = () => {
        setStudent(null);
        setValidityFilter('');
        setAspectFilter('');
        setTypeId('');
        setSubjectId(defaultSubj);
        setDate(today);
        setDescription('');
        setEvidenceFile(null);
        setFormKey((k) => k + 1);
    };

    const [editing, setEditing] = useState<Item | null>(null);
    const [eValidity, setEValidity] = useState<'' | 'semester' | '1_tahun'>('');
    const [eAspect, setEAspect] = useState('');
    const [eType, setEType] = useState('');
    const [eSubj, setESubj] = useState('');
    const [eDate, setEDate] = useState(today);
    const [eDesc, setEDesc] = useState('');
    const [eEvidenceFile, setEEvidenceFile] = useState<File | null>(null);
    const [eRemoveEvidence, setERemoveEvidence] = useState(false);
    const [deleting, setDeleting] = useState<Item | null>(null);
    const [previewItem, setPreviewItem] = useState<Item | null>(null);
    const [previewImgDim, setPreviewImgDim] = useState<{ w: number; h: number } | null>(null);
    const [uploadToast, setUploadToast] = useState<string | null>(null);

    useEffect(() => {
        setPreviewImgDim(null);
    }, [previewItem]);

    useEffect(() => {
        if (!uploadToast) return;
        const timer = setTimeout(() => setUploadToast(null), 5000);
        return () => clearTimeout(timer);
    }, [uploadToast]);

    const [search, setSearch] = useState('');
    const [fCat, setFCat] = useState('');
    const [fSubj, setFSubj] = useState(selectedSubjectId ? String(selectedSubjectId) : '');
    const [page, setPage] = useState(1);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return records.filter((r) => {
            if (fCat && r.category !== fCat) return false;
            if (fSubj && String(r.subject_id ?? '') !== fSubj) return false;
            if (!q) return true;
            return [r.name, r.nis, r.classroom, r.type, r.subject_name, r.description, r.by].some((v) => v && v.toLowerCase().includes(q));
        });
    }, [records, search, fCat, fSubj]);

    useEffect(() => setPage(1), [search, fCat, fSubj]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const canManage = (r: Item) => isAdmin || r.reported_by === myId;

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!student || !typeId || !evidenceFile || processing) return;
        router.post(
            route('guru.mapel.pelanggaran.store'),
            {
                student_id: student.id,
                violation_type_id: parseInt(typeId, 10),
                subject_id: subjectId ? parseInt(subjectId, 10) : null,
                date,
                description,
                evidence: evidenceFile,
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => {
                    resetForm();
                },
            }
        );
    };

    const openEdit = (r: Item) => {
        const matched = violationTypes.find((t) => t.id === r.violation_type_id);
        setEditing(r);
        setEValidity(matched ? resolveValidityKey(matched) : (r.validity_period === '1_tahun' ? '1_tahun' : 'semester'));
        setEAspect(matched?.aspect ?? r.aspect ?? 'disiplin');
        setEType(String(r.violation_type_id));
        setESubj(r.subject_id ? String(r.subject_id) : '');
        setEDate(r.date);
        setEDesc(r.description ?? '');
        setEEvidenceFile(null);
        setERemoveEvidence(false);
    };

    const update = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing || !eType || processing) return;
        router.post(
            route('guru.mapel.pelanggaran.update', editing.id),
            {
                _method: 'put',
                violation_type_id: parseInt(eType, 10),
                subject_id: eSubj ? parseInt(eSubj, 10) : null,
                date: eDate,
                description: eDesc,
                ...(eEvidenceFile ? { evidence: eEvidenceFile } : {}),
                ...(eRemoveEvidence && !eEvidenceFile ? { remove_evidence: 1 } : {}),
            },
            {
                forceFormData: true,
                preserveScroll: true,
                onStart: () => setProcessing(true),
                onFinish: () => setProcessing(false),
                onSuccess: () => setEditing(null),
            }
        );
    };

    const destroy = () => {
        if (!deleting || processing) return;
        router.delete(route('guru.mapel.pelanggaran.destroy', deleting.id), {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => {
                setProcessing(false);
                setDeleting(null);
            },
        });
    };

    const exportCSV = () => {
        if (!filtered.length) return;
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const lines = [['No', 'Tanggal', 'NIS', 'Nama', 'Kelas', 'Pelanggaran', 'Kategori', 'Poin', 'Keterangan'].join(',')];
        filtered.forEach((r, i) =>
            lines.push([i + 1, r.date, r.nis, r.name, r.classroom, r.type, r.category ? CAT_LABEL[r.category] : '', r.score, r.description].map(esc).join(','))
        );
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `laporan-pelanggaran-${today}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <AuthenticatedLayout header="Guru Mapel - Catat Pelanggaran" activeSubRole="guru_mapel">
            <Head title="Guru Mapel - Catat Pelanggaran" />

            <div className="p-5 lg:p-8 space-y-6">
                {/* Navigation Tabs (gaya Wali Kelas) */}
                <div className="flex gap-2 border-b border-gray-200 pb-2 overflow-x-auto">
                    <Link
                        href={route('guru.mapel.nilai')}
                        prefetch="mount"
                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
                    >
                        <span>Input Nilai</span>
                    </Link>
                    <Link
                        href={route('guru.mapel.pelanggaran')}
                        className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-blue-600 text-white shadow-sm"
                    >
                        <span>Catat Pelanggaran</span>
                    </Link>
                </div>

                {/* Banner Edukasi Sistem 100 Poin */}
                <div className="p-4 rounded-2xl bg-blue-50/80 border border-blue-200 flex items-start gap-3 shadow-xs">
                    <svg className="w-5 h-5 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
                    </svg>
                    <div className="text-xs text-blue-900 leading-relaxed">
                        <span className="font-bold">Sistem 100 Poin Tata Tertib:</span> Setiap siswa memiliki modal awal <b>100 Poin</b>. Pelanggaran yang dicatat akan langsung mengurangi poin siswa sesuai bobot pelanggaran tata tertib dan terhubung ke buku catatan kedisiplinan Wali Kelas.
                    </div>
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
                        Semester aktif belum diatur. Hubungi administrator sebelum membuat laporan.
                    </div>
                )}

                {/* FORM */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-slate-50/50">
                        <h2 className="text-base font-bold text-gray-800">Buat Catatan Pelanggaran Siswa</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Pilih siswa, tentukan jenis pelanggaran dari master data SISKA, lalu isi kronologi kejadian.</p>
                    </div>
                    <form onSubmit={submit} className="p-6 space-y-6">
                        <div>
                            <p className={LABEL}>1. Pilih Siswa</p>
                            <StudentPicker
                                key={formKey}
                                resetKey={formKey}
                                classrooms={classrooms}
                                searchRoute={route('guru.mapel.pelanggaran.students')}
                                selected={student}
                                onSelect={setStudent}
                            />
                        </div>
                        <div>
                            <p className={LABEL}>2. Detail Pelanggaran</p>
                            <Fields
                                validityFilter={validityFilter}
                                setValidityFilter={setValidityFilter}
                                aspectFilter={aspectFilter}
                                setAspectFilter={setAspectFilter}
                                typeId={typeId}
                                setTypeId={setTypeId}
                                subjectId={subjectId}
                                setSubjectId={setSubjectId}
                                subjects={subjects}
                                date={date}
                                setDate={setDate}
                                description={description}
                                setDescription={setDescription}
                                evidenceFile={evidenceFile}
                                setEvidenceFile={setEvidenceFile}
                                existingEvidenceUrl={undefined}
                                requiredEvidence={true}
                                onUploadError={setUploadToast}
                                aspects={aspects}
                                types={violationTypes}
                                today={today}
                            />
                        </div>
                        <div className="flex items-center justify-end gap-3">
                            {(student || validityFilter || typeId || description || evidenceFile || date !== today) && (
                                <button
                                    type="button"
                                    onClick={resetForm}
                                    disabled={processing}
                                    className="px-5 py-3 rounded-xl text-sm font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                                >
                                    Reset Form
                                </button>
                            )}
                            <button
                                type="submit"
                                disabled={!student || !typeId || !evidenceFile || !semesterReady || processing}
                                className="px-7 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50 shadow-md"
                                style={{ background: student && typeId && evidenceFile ? 'linear-gradient(135deg, #2563eb, #1e40af)' : '#cbd5e1' }}
                            >
                                {processing ? 'Menyimpan…' : 'Simpan Laporan'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* DAFTAR */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-bold text-gray-800">
                                {isAdmin ? 'Daftar Laporan Seluruh Siswa' : 'Riwayat Laporan yang Saya Buat'}
                            </h2>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">{filtered.length}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari siswa, pelanggaran, pelapor..."
                                className="h-[40px] w-full sm:w-64 rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                            />
                            {subjects.length > 0 && (
                                <select value={fSubj} onChange={(e) => setFSubj(e.target.value)} className="h-[40px] rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 outline-none">
                                    <option value="">Semua Mata Pelajaran</option>
                                    {subjects.map((s) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </select>
                            )}
                            <select value={fCat} onChange={(e) => setFCat(e.target.value)} className="h-[40px] rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 outline-none">
                                <option value="">Semua Kategori</option>
                                <option value="ringan">Ringan</option>
                                <option value="sedang">Sedang</option>
                                <option value="berat">Berat</option>
                            </select>
                            <button type="button" onClick={exportCSV} className="h-[40px] px-4 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100">
                                Ekspor CSV
                            </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                        <table className="min-w-full text-sm">
                            <thead>
                                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-gray-200">
                                    <th className="px-4 py-3 text-center w-12">No</th>
                                    <th className="px-4 py-3 text-left">Tanggal</th>
                                    <th className="px-4 py-3 text-left min-w-[180px]">Siswa</th>
                                    <th className="px-4 py-3 text-left min-w-[200px]">Pelanggaran</th>
                                    <th className="px-4 py-3 text-center">Kategori</th>
                                    <th className="px-4 py-3 text-center">Pengurangan</th>
                                    <th className="px-4 py-3 text-left min-w-[150px]">Pelapor</th>
                                    <th className="px-4 py-3 text-center w-28">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                                            {records.length === 0 ? 'Belum ada laporan pelanggaran.' : 'Tidak ada data yang cocok dengan filter.'}
                                        </td>
                                    </tr>
                                ) : (
                                    rows.map((r, i) => (
                                        <tr key={r.id} className="hover:bg-blue-50/30 transition-colors">
                                            <td className="px-4 py-3 text-center text-gray-400">{(page - 1) * PAGE_SIZE + i + 1}.</td>
                                            <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{r.date_label}</td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-gray-800">{r.name}</p>
                                                <p className="text-xs text-gray-500">{r.nis} • Kelas {r.classroom}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-gray-800">{r.type ?? '-'}</p>
                                                {r.subject_name && (
                                                    <span className="inline-flex mt-0.5 px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                                                        {r.subject_name}
                                                    </span>
                                                )}
                                                {r.description && <p className="text-xs text-gray-500 line-clamp-2 mt-0.5">{r.description}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <div className="flex flex-col items-center gap-1">
                                                    {r.category && (
                                                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold border ${CAT_STYLE[r.category]}`}>{CAT_LABEL[r.category]}</span>
                                                    )}
                                                    <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold border ${
                                                        Number(r.score ?? 0) >= 30 || r.validity_period === '1_tahun'
                                                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                                                            : 'bg-slate-100 text-slate-600 border-slate-200'
                                                    }`}>
                                                        {Number(r.score ?? 0) >= 30 || r.validity_period === '1_tahun' ? '1 Tahun (12 Bln)' : '1 Semester'}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-center font-bold text-rose-700 tabular-nums">-{r.score ?? 0} Poin</td>
                                            <td className="px-4 py-3 text-xs text-gray-700">
                                                <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100">{r.by || '-'}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center whitespace-nowrap">
                                                {(r.evidence_url || canManage(r)) ? (
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        {r.evidence_url && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setPreviewItem(r)}
                                                                className="cursor-pointer px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 transition-colors"
                                                            >
                                                                Lihat Foto
                                                            </button>
                                                        )}
                                                        {canManage(r) && (
                                                            <>
                                                                <button type="button" onClick={() => openEdit(r)} className="cursor-pointer px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100">Ubah</button>
                                                                <button type="button" onClick={() => setDeleting(r)} className="cursor-pointer px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100">Hapus</button>
                                                            </>
                                                        )}
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-gray-300">-</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {totalPages > 1 && (
                        <div className="flex items-center justify-between gap-3 pt-2">
                            <p className="text-xs text-gray-500">Halaman <b>{page}</b> dari <b>{totalPages}</b></p>
                            <div className="flex gap-1.5">
                                <button type="button" disabled={page === 1} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40">← Sebelumnya</button>
                                <button type="button" disabled={page === totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700 hover:bg-gray-200 disabled:opacity-40">Selanjutnya →</button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {editing && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
                        <h3 className="text-lg font-bold text-gray-800">Ubah Laporan</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{editing.name} • Kelas {editing.classroom}</p>
                        <form onSubmit={update} className="mt-4 space-y-5">
                            <Fields
                                validityFilter={eValidity}
                                setValidityFilter={setEValidity}
                                aspectFilter={eAspect}
                                setAspectFilter={setEAspect}
                                typeId={eType}
                                setTypeId={setEType}
                                subjectId={eSubj}
                                setSubjectId={setESubj}
                                subjects={subjects}
                                date={eDate}
                                setDate={setEDate}
                                description={eDesc}
                                setDescription={setEDesc}
                                evidenceFile={eEvidenceFile}
                                setEvidenceFile={setEEvidenceFile}
                                existingEvidenceUrl={editing.evidence_url}
                                existingEvidenceSize={editing.evidence_size}
                                removeExistingEvidence={eRemoveEvidence}
                                onRemoveExistingEvidence={() => setERemoveEvidence(true)}
                                onUndoRemoveExistingEvidence={() => setERemoveEvidence(false)}
                                requiredEvidence={false}
                                onUploadError={setUploadToast}
                                aspects={aspects}
                                types={violationTypes}
                                today={today}
                            />
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                                <button type="submit" disabled={processing || !eType} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50">
                                    {processing ? 'Memperbarui…' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {uploadToast && (
                <div className="fixed top-5 right-5 z-[80] max-w-sm w-[calc(100%-2.5rem)] rounded-2xl bg-rose-600 text-white shadow-2xl border border-rose-500 px-4 py-3.5 flex items-start gap-3 animate-fade-in">
                    <svg className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                                    </svg>
                    <div className="text-xs leading-relaxed flex-1">
                        <p className="font-extrabold">Upload Foto Ditolak</p>
                        <p className="mt-0.5 text-rose-50">{uploadToast}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setUploadToast(null)}
                        className="text-rose-100 hover:text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                        ✕
                    </button>
                </div>
            )}

            {previewItem && previewItem.evidence_url && (
                <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
                    <div className="w-full max-w-2xl bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xl">
                        <div className="px-5 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-gray-900">Preview Foto Bukti Laporan</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {previewItem.name} ({previewItem.nis}) • Kelas {previewItem.classroom} • {previewItem.date_label}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                className="w-8 h-8 rounded-full bg-white border border-gray-200 hover:bg-gray-100 text-gray-700 flex items-center justify-center text-sm font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
                            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                                <p className="font-bold text-gray-800">{previewItem.type ?? '-'}</p>
                                {previewItem.description && <p className="text-gray-600">{previewItem.description}</p>}
                                {(previewItem.evidence_size || previewImgDim) && (
                                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                        {previewItem.evidence_size && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold">
                                                Ukuran File: {formatFileSize(previewItem.evidence_size)}
                                            </span>
                                        )}
                                        {previewImgDim && (
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 text-[11px] font-semibold">
                                                {previewImgDim.w} × {previewImgDim.h} px
                                            </span>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div className="rounded-xl border border-gray-200 bg-slate-100 overflow-hidden flex items-center justify-center p-2">
                                <img
                                    src={previewItem.evidence_url}
                                    alt={`Bukti pelanggaran ${previewItem.name}`}
                                    onLoad={(e) => {
                                        const el = e.currentTarget;
                                        if (el.naturalWidth && el.naturalHeight) {
                                            setPreviewImgDim({ w: el.naturalWidth, h: el.naturalHeight });
                                        }
                                    }}
                                    className="max-h-[52vh] w-auto object-contain rounded-lg"
                                />
                            </div>
                        </div>
                        <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-end gap-2">
                            <a
                                href={previewItem.evidence_url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-4 py-2 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100"
                            >
                                Buka di Tab Baru
                            </a>
                            <button
                                type="button"
                                onClick={() => setPreviewItem(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 bg-white border border-gray-200 hover:bg-gray-100 cursor-pointer"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {deleting && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-3" aria-hidden="true">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-bold text-gray-800">Hapus Laporan?</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Laporan <span className="font-semibold text-gray-800">{deleting.type}</span> untuk {deleting.name} akan dihapus.
                        </p>
                        <div className="flex justify-end gap-3 mt-6">
                            <button type="button" onClick={() => setDeleting(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                            <button type="button" onClick={destroy} disabled={processing} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700">
                                {processing ? 'Menghapus…' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
