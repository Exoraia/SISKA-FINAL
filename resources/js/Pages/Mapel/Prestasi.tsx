import StudentPicker, { PickerStudent } from '@/Components/StudentPicker';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage, Link } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

interface Option { id: number; name: string }

interface Record {
    id: number;
    student_id: number;
    nis: string;
    name: string;
    classroom: string;
    title: string;
    category: string;
    level: string;
    rank: string | null;
    date: string;
    date_label: string;
    description: string | null;
    supervisor_id: number | null;
    supervisor: string | null;
    by: string | null;
    recorded_by: number;
}

interface Props {
    semesterReady: boolean;
    classrooms: Option[];
    teachers: Option[];
    currentTeacherId: number;
    isAdmin: boolean;
    today: string;
    options: { categories: string[]; levels: string[] };
    records: Record[];
}

interface FormState {
    title: string;
    category: string;
    level: string;
    rank: string;
    date: string;
    supervisor_id: string;
    description: string;
}

const INPUT =
    'w-full h-[46px] rounded-xl border border-gray-300 bg-gray-100/90 text-sm text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 px-3.5 shadow-xs transition-all outline-none';
const LABEL = 'block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2';
const PAGE_SIZE = 8;

const CATEGORY_LABEL: { [k: string]: string } = {
    akademik: 'Akademik',
    non_akademik: 'Non Akademik',
    ekstrakurikuler: 'Ekstrakurikuler',
};
const LEVEL_LABEL: { [k: string]: string } = {
    sekolah: 'Sekolah',
    kota: 'Kota',
    provinsi: 'Provinsi',
    nasional: 'Nasional',
    internasional: 'Internasional',
};
const LEVEL_STYLE: { [k: string]: string } = {
    sekolah: 'bg-slate-100 text-slate-700 border-slate-200',
    kota: 'bg-sky-50 text-sky-800 border-sky-200',
    provinsi: 'bg-indigo-50 text-indigo-800 border-indigo-200',
    nasional: 'bg-amber-50 text-amber-800 border-amber-200',
    internasional: 'bg-rose-50 text-rose-800 border-rose-200',
};

function Fields({
    form,
    setForm,
    teachers,
    options,
    today,
}: {
    form: FormState;
    setForm: (f: FormState) => void;
    teachers: Option[];
    options: Props['options'];
    today: string;
}) {
    const set = (k: keyof FormState, v: string) => setForm({ ...form, [k]: v });
    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
                <label className={LABEL}>Nama Prestasi / Lomba</label>
                <input className={INPUT} maxLength={255} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Contoh: Olimpiade Sains Nasional Matematika" />
            </div>
            <div>
                <label className={LABEL}>Tanggal</label>
                <input type="date" className={INPUT} max={today} value={form.date} onChange={(e) => set('date', e.target.value)} />
            </div>
            <div>
                <label className={LABEL}>Kategori</label>
                <select className={INPUT} value={form.category} onChange={(e) => set('category', e.target.value)}>
                    {options.categories.map((c) => (
                        <option key={c} value={c}>{CATEGORY_LABEL[c] ?? c}</option>
                    ))}
                </select>
            </div>
            <div>
                <label className={LABEL}>Tingkat</label>
                <select className={INPUT} value={form.level} onChange={(e) => set('level', e.target.value)}>
                    {options.levels.map((l) => (
                        <option key={l} value={l}>{LEVEL_LABEL[l] ?? l}</option>
                    ))}
                </select>
            </div>
            <div>
                <label className={LABEL}>Peringkat / Juara</label>
                <input className={INPUT} maxLength={50} value={form.rank} onChange={(e) => set('rank', e.target.value)} placeholder="Juara 1, Harapan 2, Finalis..." />
            </div>
            <div className="md:col-span-1">
                <label className={LABEL}>Guru Pembimbing</label>
                <select className={INPUT} value={form.supervisor_id} onChange={(e) => set('supervisor_id', e.target.value)}>
                    <option value="">-- Pilih Pembimbing --</option>
                    {teachers.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                </select>
            </div>
            <div className="md:col-span-2">
                <label className={LABEL}>Keterangan (Opsional)</label>
                <input className={INPUT} maxLength={2000} value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Penyelenggara, lokasi, catatan lain..." />
            </div>
        </div>
    );
}

export default function Prestasi({ semesterReady, classrooms, teachers, currentTeacherId, isAdmin, today, options, records }: Props) {
    const { errors } = usePage().props as any;

    const blank = (): FormState => ({
        title: '',
        category: options.categories[0] ?? 'akademik',
        level: options.levels[0] ?? 'sekolah',
        rank: '',
        date: today,
        supervisor_id: String(currentTeacherId),
        description: '',
    });

    const [student, setStudent] = useState<PickerStudent | null>(null);
    const [form, setForm] = useState<FormState>(blank);
    const [processing, setProcessing] = useState(false);
    const [formKey, setFormKey] = useState(0);

    const resetForm = () => {
        setStudent(null);
        setForm(blank());
        setFormKey((k) => k + 1);
    };

    const [editing, setEditing] = useState<Record | null>(null);
    const [editForm, setEditForm] = useState<FormState>(blank);
    const [deleting, setDeleting] = useState<Record | null>(null);

    const [search, setSearch] = useState('');
    const [fCategory, setFCategory] = useState('');
    const [fLevel, setFLevel] = useState('');
    const [page, setPage] = useState(1);

    const filtered = useMemo(() => {
        const q = search.trim().toLowerCase();
        return records.filter((r) => {
            if (fCategory && r.category !== fCategory) return false;
            if (fLevel && r.level !== fLevel) return false;
            if (!q) return true;
            return [r.name, r.nis, r.classroom, r.title, r.rank, r.supervisor].some((v) => v && v.toLowerCase().includes(q));
        });
    }, [records, search, fCategory, fLevel]);

    useEffect(() => setPage(1), [search, fCategory, fLevel]);

    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

    const canManage = (r: Record) => isAdmin || r.recorded_by === currentTeacherId || r.supervisor_id === currentTeacherId;

    const payload = (f: FormState) => ({
        ...f,
        supervisor_id: f.supervisor_id ? parseInt(f.supervisor_id, 10) : null,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!student || processing) return;
        router.post(route('guru.mapel.prestasi.store'), { student_id: student.id, ...payload(form) }, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => {
                resetForm();
            },
        });
    };

    const openEdit = (r: Record) => {
        setEditing(r);
        setEditForm({
            title: r.title,
            category: r.category,
            level: r.level,
            rank: r.rank ?? '',
            date: r.date,
            supervisor_id: r.supervisor_id ? String(r.supervisor_id) : '',
            description: r.description ?? '',
        });
    };

    const update = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editing || processing) return;
        router.put(route('guru.mapel.prestasi.update', editing.id), payload(editForm), {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => setEditing(null),
        });
    };

    const destroy = () => {
        if (!deleting || processing) return;
        router.delete(route('guru.mapel.prestasi.destroy', deleting.id), {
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
        const lines = [['No', 'Tanggal', 'NIS', 'Nama', 'Kelas', 'Prestasi', 'Kategori', 'Tingkat', 'Peringkat', 'Pembimbing', 'Keterangan'].join(',')];
        filtered.forEach((r, i) =>
            lines.push([i + 1, r.date, r.nis, r.name, r.classroom, r.title, CATEGORY_LABEL[r.category] ?? r.category, LEVEL_LABEL[r.level] ?? r.level, r.rank, r.supervisor, r.description].map(esc).join(','))
        );
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `daftar-prestasi-${today}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const stats = {
        total: records.length,
        nasional: records.filter((r) => r.level === 'nasional' || r.level === 'internasional').length,
        students: new Set(records.map((r) => r.student_id)).size,
    };

    return (
        <AuthenticatedLayout header="Prestasi Siswa" activeSubRole="guru_mapel">
            <Head title="Prestasi Siswa - Guru Mapel" />

            <div className="p-5 lg:p-8 space-y-6">
                <div>
                    <Link
                        href={route('dashboard', { peran: 'guru_mapel' })}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-white border border-gray-200 hover:bg-gray-50 hover:text-gray-800 transition-colors shadow-sm"
                    >
                        <span>← Kembali ke Menu</span>
                    </Link>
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
                        Semester aktif belum diatur. Hubungi administrator sebelum menginput prestasi.
                    </div>
                )}

                {/* STATISTIK */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {[
                        { label: 'Total Prestasi', value: stats.total },
                        { label: 'Tingkat Nasional+', value: stats.nasional },
                        { label: 'Siswa Berprestasi', value: stats.students },
                    ].map((s) => (
                        <div key={s.label} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
                            <p className="text-2xl font-bold text-gray-800 tabular-nums">{s.value}</p>
                            <p className="text-xs text-gray-500 font-medium mt-1">{s.label}</p>
                        </div>
                    ))}
                </div>

                {/* FORM ISI PRESTASI */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-gray-100 bg-slate-50/50">
                        <h2 className="text-base font-bold text-gray-800">Isi Prestasi</h2>
                        <p className="text-xs text-gray-500 mt-0.5">Pilih siswa, lengkapi data lomba/prestasi beserta guru pembimbing, lalu simpan.</p>
                    </div>
                    <form onSubmit={submit} className="p-6 space-y-6">
                        <div>
                            <p className={LABEL}>1. Pilih Siswa</p>
                            <StudentPicker
                                key={formKey}
                                resetKey={formKey}
                                classrooms={classrooms}
                                searchRoute={route('guru.mapel.prestasi.students')}
                                selected={student}
                                onSelect={setStudent}
                            />
                        </div>
                        <div>
                            <p className={LABEL}>2. Detail Prestasi</p>
                            <Fields form={form} setForm={setForm} teachers={teachers} options={options} today={today} />
                        </div>
                        <div className="flex justify-end">
                            <button
                                type="submit"
                                disabled={!student || !form.title.trim() || !semesterReady || processing}
                                className="px-7 py-3 rounded-xl text-sm font-bold text-white transition-all disabled:opacity-50"
                                style={{ background: student ? 'linear-gradient(135deg, #2563eb, #1e40af)' : '#cbd5e1' }}
                            >
                                {processing ? 'Menyimpan…' : 'Simpan Prestasi'}
                            </button>
                        </div>
                    </form>
                </div>

                {/* DAFTAR PRESTASI */}
                <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6 space-y-4">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                            <h2 className="text-base font-bold text-gray-800">Daftar Prestasi</h2>
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-200">{filtered.length}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari siswa, lomba, pembimbing..."
                                className="h-[40px] w-full sm:w-64 rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                            />
                            <select value={fCategory} onChange={(e) => setFCategory(e.target.value)} className="h-[40px] rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 outline-none">
                                <option value="">Semua Kategori</option>
                                {options.categories.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c] ?? c}</option>)}
                            </select>
                            <select value={fLevel} onChange={(e) => setFLevel(e.target.value)} className="h-[40px] rounded-xl border border-gray-300 bg-gray-100/90 text-xs text-gray-800 px-3 outline-none">
                                <option value="">Semua Tingkat</option>
                                {options.levels.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l] ?? l}</option>)}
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
                                    <th className="px-4 py-3 text-left min-w-[200px]">Prestasi</th>
                                    <th className="px-4 py-3 text-center">Tingkat</th>
                                    <th className="px-4 py-3 text-left">Peringkat</th>
                                    <th className="px-4 py-3 text-left min-w-[150px]">Pembimbing</th>
                                    <th className="px-4 py-3 text-center w-28">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {rows.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                                            {records.length === 0 ? 'Belum ada data prestasi.' : 'Tidak ada data yang cocok dengan filter.'}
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
                                                <p className="font-semibold text-gray-800">{r.title}</p>
                                                <p className="text-xs text-gray-500">{CATEGORY_LABEL[r.category] ?? r.category}{r.description ? ` • ${r.description}` : ''}</p>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border ${LEVEL_STYLE[r.level] ?? ''}`}>
                                                    {LEVEL_LABEL[r.level] ?? r.level}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-gray-700">{r.rank || '-'}</td>
                                            <td className="px-4 py-3 text-xs text-gray-700">
                                                <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100">{r.supervisor || r.by || '-'}</span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                {canManage(r) ? (
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button type="button" onClick={() => openEdit(r)} className="px-2.5 py-1 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100">Ubah</button>
                                                        <button type="button" onClick={() => setDeleting(r)} className="px-2.5 py-1 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100">Hapus</button>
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

            {/* MODAL UBAH */}
            {editing && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
                        <h3 className="text-lg font-bold text-gray-800">Ubah Prestasi</h3>
                        <p className="text-xs text-gray-500 mt-0.5">{editing.name} • Kelas {editing.classroom}</p>
                        <form onSubmit={update} className="mt-4 space-y-5">
                            <Fields form={editForm} setForm={setEditForm} teachers={teachers} options={options} today={today} />
                            <div className="flex justify-end gap-3">
                                <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                                <button type="submit" disabled={processing || !editForm.title.trim()} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50">
                                    {processing ? 'Memperbarui…' : 'Simpan Perubahan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* MODAL HAPUS */}
            {deleting && (
                <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
                    <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-6 shadow-2xl">
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 mb-3" aria-hidden="true">
                            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                        </div>
                        <h3 className="text-lg font-bold text-gray-800">Hapus Prestasi?</h3>
                        <p className="text-xs text-gray-500 mt-1">
                            Prestasi <span className="font-semibold text-gray-800">{deleting.title}</span> milik {deleting.name} akan dihapus.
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
