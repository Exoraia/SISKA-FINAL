import React, { useState } from 'react';
import { router } from '@inertiajs/react';

export interface ViolationTypeItem {
    id: number;
    name: string;
    category: 'ringan' | 'sedang' | 'berat';
    aspect: string;
    validity_period: string;
    score: number;
    description: string | null;
    is_active: boolean;
}

export interface DisciplineSettingsItem {
    points_alpha: number;
    points_late_pagi: number;
    points_late_istirahat: number;
    sp_thresholds: number[];
    predicate_bands: {
        'Sangat Baik': number;
        Baik: number;
        Cukup: number;
    };
}

interface Props {
    violationTypes: ViolationTypeItem[];
    disciplineSettings: DisciplineSettingsItem;
    attitudeAspects: Record<string, string>;
}

export default function TabDisiplin({ violationTypes, disciplineSettings, attitudeAspects }: Props) {
    const [savingSettings, setSavingSettings] = useState(false);
    const [settingsForm, setSettingsForm] = useState({
        points_alpha: disciplineSettings?.points_alpha ?? 8,
        points_late_pagi: disciplineSettings?.points_late_pagi ?? 6,
        points_late_istirahat: disciplineSettings?.points_late_istirahat ?? 3,
        sp1_max: disciplineSettings?.sp_thresholds?.[0] ?? 70,
        sp2_max: disciplineSettings?.sp_thresholds?.[1] ?? 59,
        sp3_max: disciplineSettings?.sp_thresholds?.[2] ?? 39,
        pred_sangat_baik: disciplineSettings?.predicate_bands?.['Sangat Baik'] ?? 90,
        pred_baik: disciplineSettings?.predicate_bands?.Baik ?? 75,
        pred_cukup: disciplineSettings?.predicate_bands?.Cukup ?? 60,
    });

    const [search, setSearch] = useState('');
    const [showModal, setShowModal] = useState(false);
    const [editingItem, setEditingItem] = useState<ViolationTypeItem | null>(null);
    const [savingType, setSavingType] = useState(false);
    const [vtForm, setVtForm] = useState({
        name: '',
        aspect: Object.keys(attitudeAspects)[0] || 'disiplin',
        score: 5,
        category: 'ringan' as 'ringan' | 'sedang' | 'berat',
        description: '',
    });

    const submitSettings = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingSettings) return;
        router.post(route('admin.master.discipline-settings'), settingsForm, {
            preserveScroll: true,
            onStart: () => setSavingSettings(true),
            onFinish: () => setSavingSettings(false),
        });
    };

    const openCreateModal = () => {
        setEditingItem(null);
        setVtForm({
            name: '',
            aspect: Object.keys(attitudeAspects)[0] || 'disiplin',
            score: 5,
            category: 'ringan',
            description: '',
        });
        setShowModal(true);
    };

    const openEditModal = (vt: ViolationTypeItem) => {
        setEditingItem(vt);
        setVtForm({
            name: vt.name,
            aspect: vt.aspect,
            score: vt.score,
            category: vt.category,
            description: vt.description || '',
        });
        setShowModal(true);
    };

    const submitViolationType = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingType) return;
        const options = {
            preserveScroll: true,
            onStart: () => setSavingType(true),
            onSuccess: () => setShowModal(false),
            onFinish: () => setSavingType(false),
        };
        if (editingItem) {
            router.put(route('admin.master.violation-types.update', editingItem.id), vtForm, options);
        } else {
            router.post(route('admin.master.violation-types.store'), vtForm, options);
        }
    };

    const filteredTypes = violationTypes.filter((vt) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            vt.name.toLowerCase().includes(q) ||
            (attitudeAspects[vt.aspect] || vt.aspect).toLowerCase().includes(q)
        );
    });

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Pengaturan Poin & Ambang SP */}
            <form onSubmit={submitSettings} className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-3">
                    <div>
                        <h3 className="text-sm font-extrabold text-gray-900">
                            Pengaturan Bobot Poin, Ambang SP &amp; Rentang Predikat
                        </h3>
                        <p className="text-xs text-gray-600">
                            Aturan durasi terkunci otomatis: potongan &lt; 30 poin berlaku 1 semester berjalan, sedangkan &ge; 30 poin berlaku 12 bulan (1 tahun).
                        </p>
                    </div>
                    <button
                        type="submit"
                        disabled={savingSettings}
                        className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 shrink-0"
                    >
                        {savingSettings ? 'Menyimpan...' : 'Simpan Aturan Poin'}
                    </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                    <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                        <p className="font-extrabold text-slate-800 uppercase tracking-wider text-[10px]">Potongan Kehadiran &amp; Piket</p>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Alpa per Hari</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={settingsForm.points_alpha}
                                onChange={(e) => setSettingsForm({ ...settingsForm, points_alpha: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Terlambat Pagi</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={settingsForm.points_late_pagi}
                                onChange={(e) => setSettingsForm({ ...settingsForm, points_late_pagi: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Terlambat Istirahat</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={settingsForm.points_late_istirahat}
                                onChange={(e) => setSettingsForm({ ...settingsForm, points_late_istirahat: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                    </div>

                    <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2.5">
                        <p className="font-extrabold text-rose-900 uppercase tracking-wider text-[10px]">Ambang Maksimal SP (Per Aspek)</p>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Batas Atas SP 1 (Sisa Poin &le;)</span>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={settingsForm.sp1_max}
                                onChange={(e) => setSettingsForm({ ...settingsForm, sp1_max: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Batas Atas SP 2 (Sisa Poin &le;)</span>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={settingsForm.sp2_max}
                                onChange={(e) => setSettingsForm({ ...settingsForm, sp2_max: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Batas Atas SP 3 (Sisa Poin &le;)</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={settingsForm.sp3_max}
                                onChange={(e) => setSettingsForm({ ...settingsForm, sp3_max: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                    </div>

                    <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                        <p className="font-extrabold text-emerald-900 uppercase tracking-wider text-[10px]">Skor Minimum Predikat Sikap</p>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Sangat Baik (&ge;)</span>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={settingsForm.pred_sangat_baik}
                                onChange={(e) => setSettingsForm({ ...settingsForm, pred_sangat_baik: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Baik (&ge;)</span>
                            <input
                                type="number"
                                min={1}
                                max={100}
                                value={settingsForm.pred_baik}
                                onChange={(e) => setSettingsForm({ ...settingsForm, pred_baik: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                        <label className="block space-y-1">
                            <span className="text-gray-700 font-semibold">Cukup (&ge;)</span>
                            <input
                                type="number"
                                min={0}
                                max={100}
                                value={settingsForm.pred_cukup}
                                onChange={(e) => setSettingsForm({ ...settingsForm, pred_cukup: Number(e.target.value) })}
                                className="w-full rounded-lg border border-gray-300 px-3 py-1.5 font-bold"
                            />
                        </label>
                    </div>
                </div>
            </form>

            {/* Katalog Jenis Pelanggaran */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-extrabold text-gray-900">
                            Katalog Jenis Pelanggaran ({filteredTypes.length})
                        </h3>
                        <p className="text-xs text-gray-600">
                            Kelola jenis pelanggaran beserta aspek sikap dan poin pengurangannya.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <input
                            type="text"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari pelanggaran / aspek..."
                            className="rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-800"
                        />
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700"
                        >
                            + Tambah Jenis Pelanggaran
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                <th className="py-3 px-4">Nama Pelanggaran</th>
                                <th className="py-3 px-3">Aspek Sikap</th>
                                <th className="py-3 px-3 text-center">Kategori</th>
                                <th className="py-3 px-3 text-center">Poin</th>
                                <th className="py-3 px-3 text-center">Durasi</th>
                                <th className="py-3 px-3 text-center">Status</th>
                                <th className="py-3 px-4 text-center">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {filteredTypes.map((vt) => (
                                <tr key={vt.id} className={`hover:bg-gray-50/70 ${!vt.is_active ? 'opacity-60' : ''}`}>
                                    <td className="py-2.5 px-4 font-semibold text-gray-800">
                                        <div>{vt.name}</div>
                                        {vt.description && <div className="text-[10px] text-gray-500">{vt.description}</div>}
                                    </td>
                                    <td className="py-2.5 px-3 font-bold text-indigo-800">
                                        {attitudeAspects[vt.aspect] || vt.aspect}
                                    </td>
                                    <td className="py-2.5 px-3 text-center uppercase text-[10px] font-bold text-gray-700">
                                        {vt.category}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-black text-rose-700">
                                        -{vt.score}
                                    </td>
                                    <td className="py-2.5 px-3 text-center text-[11px] font-semibold text-gray-700">
                                        {vt.score >= 30 ? '1 Tahun' : '1 Semester'}
                                    </td>
                                    <td className="py-2.5 px-3 text-center">
                                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                            vt.is_active
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                : 'bg-gray-100 text-gray-500 border border-gray-200'
                                        }`}>
                                            {vt.is_active ? 'Aktif' : 'Nonaktif'}
                                        </span>
                                    </td>
                                    <td className="py-2.5 px-4 text-center whitespace-nowrap">
                                        <div className="inline-flex items-center gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(vt)}
                                                className="cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200"
                                            >
                                                Edit
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => router.put(route('admin.master.violation-types.toggle', vt.id), {}, { preserveScroll: true })}
                                                className="cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200"
                                            >
                                                {vt.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
                    <form onSubmit={submitViolationType} className="bg-white rounded-3xl shadow-2xl border border-gray-200 w-full max-w-md overflow-hidden">
                        <div className="px-6 py-4 bg-slate-50 border-b border-gray-200 flex items-center justify-between">
                            <h3 className="text-sm font-extrabold text-gray-900">
                                {editingItem ? 'Edit Jenis Pelanggaran' : 'Tambah Jenis Pelanggaran'}
                            </h3>
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="cursor-pointer text-gray-500 hover:text-gray-800 font-bold"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-5 space-y-3 text-xs">
                            <label className="block space-y-1">
                                <span className="font-bold text-gray-700">Nama Pelanggaran *</span>
                                <input
                                    type="text"
                                    required
                                    value={vtForm.name}
                                    onChange={(e) => setVtForm({ ...vtForm, name: e.target.value })}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2"
                                />
                            </label>
                            <div className="grid grid-cols-2 gap-3">
                                <label className="block space-y-1">
                                    <span className="font-bold text-gray-700">Aspek Sikap *</span>
                                    <select
                                        value={vtForm.aspect}
                                        onChange={(e) => setVtForm({ ...vtForm, aspect: e.target.value })}
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold"
                                    >
                                        {Object.entries(attitudeAspects).map(([k, v]) => (
                                            <option key={k} value={k}>{v}</option>
                                        ))}
                                    </select>
                                </label>
                                <label className="block space-y-1">
                                    <span className="font-bold text-gray-700">Kategori *</span>
                                    <select
                                        value={vtForm.category}
                                        onChange={(e) => setVtForm({ ...vtForm, category: e.target.value as 'ringan' | 'sedang' | 'berat' })}
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold"
                                    >
                                        <option value="ringan">Ringan</option>
                                        <option value="sedang">Sedang</option>
                                        <option value="berat">Berat</option>
                                    </select>
                                </label>
                            </div>
                            <label className="block space-y-1">
                                <span className="font-bold text-gray-700">Potongan Poin (1 - 100) *</span>
                                <input
                                    type="number"
                                    min={1}
                                    max={100}
                                    required
                                    value={vtForm.score}
                                    onChange={(e) => setVtForm({ ...vtForm, score: Number(e.target.value) })}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 font-bold"
                                />
                                <span className="text-[10px] text-gray-500">
                                    Durasi otomatis: {vtForm.score >= 30 ? 'Berlaku 12 Bulan (1 Tahun)' : 'Berlaku 1 Semester'}
                                </span>
                            </label>
                            <label className="block space-y-1">
                                <span className="font-bold text-gray-700">Keterangan</span>
                                <input
                                    type="text"
                                    value={vtForm.description}
                                    onChange={(e) => setVtForm({ ...vtForm, description: e.target.value })}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2"
                                />
                            </label>
                        </div>
                        <div className="px-5 py-3.5 bg-gray-50 border-t border-gray-200 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setShowModal(false)}
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-300"
                            >
                                Batal
                            </button>
                            <button
                                type="submit"
                                disabled={savingType}
                                className="cursor-pointer px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50"
                            >
                                {savingType ? 'Menyimpan...' : 'Simpan'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
