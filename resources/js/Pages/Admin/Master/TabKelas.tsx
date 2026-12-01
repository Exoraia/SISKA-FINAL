import { router } from '@inertiajs/react';
import React, { useMemo, useState } from 'react';

export interface ClassLevelOption {
    id: number;
    name: string;
    order?: number;
    requires_program?: boolean;
}

export interface ClassProgramOption {
    id: number;
    code: string;
    name: string;
    description?: string | null;
}

export interface ClassroomDetailItem {
    id: number;
    name: string;
    class_level_id: number;
    class_level_name: string;
    class_program_id?: number | null;
    program_code?: string | null;
    program_name?: string | null;
    section?: string | null;
    homeroom_teacher_id?: number | null;
    homeroom_teacher_name?: string | null;
    homeroom_teacher_code?: string | null;
    active_students_count: number;
    teaching_count: number;
}

export interface TeacherSimpleOption {
    id: number;
    name: string;
    code: string | null;
    nip: string | null;
}

interface TabKelasProps {
    academicYearId: number;
    academicYearName: string;
    classrooms: ClassroomDetailItem[];
    classLevels: ClassLevelOption[];
    classPrograms: ClassProgramOption[];
    teachers: TeacherSimpleOption[];
    onManageMembers: (classroomId: number) => void;
}

export default function TabKelas({
    academicYearId,
    academicYearName,
    classrooms,
    classLevels,
    classPrograms,
    teachers,
    onManageMembers,
}: TabKelasProps) {
    const [showFormModal, setShowFormModal] = useState(false);
    const [editingItem, setEditingItem] = useState<ClassroomDetailItem | null>(null);
    const [saving, setSaving] = useState(false);

    // Form Kelas
    const [levelId, setLevelId] = useState<number>(classLevels[0]?.id ?? 1);
    const [programId, setProgramId] = useState<string>('');
    const [section, setSection] = useState<string>('A');
    const [customName, setCustomName] = useState<string>('');
    const [homeroomId, setHomeroomId] = useState<string>('');
    const [teacherSearch, setTeacherSearch] = useState<string>('');

    // Form Tambah Peminatan Baru
    const [showProgramModal, setShowProgramModal] = useState(false);
    const [progCode, setProgCode] = useState('');
    const [progName, setProgName] = useState('');
    const [progDesc, setProgDesc] = useState('');
    const [savingProg, setSavingProg] = useState(false);

    const selectedLevel = useMemo(
        () => classLevels.find((l) => l.id === Number(levelId)) ?? null,
        [classLevels, levelId]
    );

    const requiresProgram = Boolean(selectedLevel?.requires_program);

    const selectedProgram = useMemo(
        () => classPrograms.find((p) => p.id === Number(programId)) ?? null,
        [classPrograms, programId]
    );

    const previewName = useMemo(() => {
        if (customName.trim() !== '') return customName.trim();
        const parts: string[] = [];
        if (selectedLevel) parts.push(selectedLevel.name);
        if (requiresProgram && selectedProgram) parts.push(selectedProgram.code);
        if (section.trim() !== '') parts.push(section.trim().toUpperCase());
        return parts.join(' ') || '-';
    }, [customName, selectedLevel, requiresProgram, selectedProgram, section]);

    const filteredTeachers = useMemo(() => {
        const q = teacherSearch.trim().toLowerCase();
        if (!q) return teachers;
        return teachers.filter(
            (t) =>
                t.name.toLowerCase().includes(q) ||
                (t.code && t.code.toLowerCase().includes(q)) ||
                (t.nip && t.nip.toLowerCase().includes(q))
        );
    }, [teachers, teacherSearch]);

    const openCreateModal = () => {
        setEditingItem(null);
        const firstLevel = classLevels[0];
        setLevelId(firstLevel?.id ?? 1);
        setProgramId('');
        setSection('A');
        setCustomName('');
        setHomeroomId('');
        setTeacherSearch('');
        setShowFormModal(true);
    };

    const openEditModal = (item: ClassroomDetailItem) => {
        setEditingItem(item);
        setLevelId(item.class_level_id);
        setProgramId(item.class_program_id ? String(item.class_program_id) : '');
        setSection(item.section || '');
        setCustomName(item.name);
        setHomeroomId(item.homeroom_teacher_id ? String(item.homeroom_teacher_id) : '');
        setTeacherSearch('');
        setShowFormModal(true);
    };

    const handleSubmitClassroom = (e: React.FormEvent) => {
        e.preventDefault();
        if (saving) return;

        const payload = {
            academic_year_id: academicYearId,
            class_level_id: Number(levelId),
            class_program_id: requiresProgram && programId ? Number(programId) : null,
            section: section.trim().toUpperCase() || null,
            name: customName.trim() || null,
            homeroom_teacher_id: homeroomId ? Number(homeroomId) : null,
        };

        if (editingItem) {
            router.put(route('admin.master.kelas.update', editingItem.id), payload, {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setShowFormModal(false),
            });
        } else {
            router.post(route('admin.master.kelas.store'), payload, {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
                onSuccess: () => setShowFormModal(false),
            });
        }
    };

    const handleDeleteClassroom = (item: ClassroomDetailItem) => {
        if (item.active_students_count > 0 || item.teaching_count > 0) {
            alert(
                `Kelas ${item.name} masih memiliki ${item.active_students_count} siswa aktif dan ${item.teaching_count} penugasan guru. Kosongkan terlebih dahulu sebelum menghapus.`
            );
            return;
        }
        if (!confirm(`Hapus Kelas ${item.name} dari Tahun Ajaran ${academicYearName}?`)) return;

        router.delete(route('admin.master.kelas.destroy', item.id), {
            preserveScroll: true,
        });
    };

    const handleSubmitProgram = (e: React.FormEvent) => {
        e.preventDefault();
        if (savingProg) return;

        router.post(
            route('admin.master.peminatan.store'),
            {
                code: progCode.trim().toUpperCase(),
                name: progName.trim(),
                description: progDesc.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setSavingProg(true),
                onFinish: () => setSavingProg(false),
                onSuccess: () => {
                    setShowProgramModal(false);
                    setProgCode('');
                    setProgName('');
                    setProgDesc('');
                },
            }
        );
    };

    return (
        <div className="space-y-5">
            {/* Bar Atas Kelola Kelas */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-base font-bold text-gray-900">
                        Daftar Rombel Kelas ({classrooms.length} Kelas)
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Kelas X bersifat umum/general. Kelas XI & XII menggunakan pilihan peminatan Kurikulum Merdeka.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => setShowProgramModal(true)}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors cursor-pointer"
                    >
                        + Opsi Peminatan ({classPrograms.length})
                    </button>
                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shadow-xs cursor-pointer"
                    >
                        + Tambah Kelas Dinamis
                    </button>
                </div>
            </div>

            {/* Tabel Kelas */}
            <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-200 bg-gray-50/80 text-gray-600 text-[11px] font-bold uppercase tracking-wider">
                                <th className="py-3.5 px-5">Nama Rombel</th>
                                <th className="py-3.5 px-4">Tingkat</th>
                                <th className="py-3.5 px-4">Kurikulum / Peminatan</th>
                                <th className="py-3.5 px-5">Wali Kelas</th>
                                <th className="py-3.5 px-4 text-center">Anggota Siswa</th>
                                <th className="py-3.5 px-4 text-center">Guru Mapel</th>
                                <th className="py-3.5 px-5 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100 text-xs text-gray-700">
                            {classrooms.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-12 text-center text-gray-400">
                                        Belum ada kelas pada tahun ajaran ini. Klik tombol "+ Tambah Kelas Dinamis" di kanan atas.
                                    </td>
                                </tr>
                            ) : (
                                classrooms.map((c) => (
                                    <tr key={c.id} className="hover:bg-gray-50/70">
                                        <td className="py-3.5 px-5 font-bold text-gray-900 text-sm">
                                            Kelas {c.name}
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-bold text-xs">
                                                Tingkat {c.class_level_name}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            {c.program_code ? (
                                                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs">
                                                    {c.program_code} — {c.program_name}
                                                </span>
                                            ) : (
                                                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold text-xs">
                                                    Umum / General
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-5">
                                            {c.homeroom_teacher_name ? (
                                                <span className="font-semibold text-gray-800">
                                                    {c.homeroom_teacher_name}
                                                </span>
                                            ) : (
                                                <span className="text-gray-400 italic">Belum diatur</span>
                                            )}
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <button
                                                type="button"
                                                onClick={() => onManageMembers(c.id)}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold text-xs cursor-pointer"
                                            >
                                                <span>{c.active_students_count} Siswa</span>
                                                <span>&rarr;</span>
                                            </button>
                                        </td>
                                        <td className="py-3.5 px-4 text-center">
                                            <span className="font-semibold text-gray-700">
                                                {c.teaching_count} Mapel
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-5 text-right whitespace-nowrap space-x-1.5">
                                            <button
                                                type="button"
                                                onClick={() => onManageMembers(c.id)}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
                                            >
                                                Anggota
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(c)}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 cursor-pointer"
                                            >
                                                Ubah
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDeleteClassroom(c)}
                                                className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                                            >
                                                Hapus
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Tambah / Ubah Kelas */}
            {showFormModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-2xs"
                    onClick={() => setShowFormModal(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-lg w-full overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold">
                                    {editingItem ? `Ubah Kelas ${editingItem.name}` : 'Tambah Kelas Baru'}
                                </h3>
                                <p className="text-xs text-slate-300">
                                    Tahun Ajaran {academicYearName}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowFormModal(false)}
                                className="text-slate-300 hover:text-white font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitClassroom} className="p-6 space-y-4 text-xs">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1.5">
                                        Tingkat Kelas *
                                    </label>
                                    <select
                                        value={levelId}
                                        onChange={(e) => {
                                            setLevelId(Number(e.target.value));
                                            setCustomName('');
                                        }}
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-bold text-gray-800"
                                        required
                                    >
                                        {classLevels.map((lvl) => (
                                            <option key={lvl.id} value={lvl.id}>
                                                Kelas {lvl.name} {lvl.requires_program ? '(Peminatan)' : '(Umum)'}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1.5">
                                        Kode Rombel (A–E, dst)
                                    </label>
                                    <input
                                        type="text"
                                        value={section}
                                        onChange={(e) => {
                                            setSection(e.target.value);
                                            setCustomName('');
                                        }}
                                        placeholder="Contoh: A, B, C, D, E..."
                                        maxLength={10}
                                        className="w-full rounded-xl border border-gray-300 px-3 py-2 font-bold text-gray-800 uppercase"
                                    />
                                </div>
                            </div>

                            {requiresProgram ? (
                                <div>
                                    <label className="block font-bold uppercase text-gray-600 mb-1.5">
                                        Peminatan / Kurikulum Merdeka (Wajib untuk XI & XII) *
                                    </label>
                                    <select
                                        value={programId}
                                        onChange={(e) => {
                                            setProgramId(e.target.value);
                                            setCustomName('');
                                        }}
                                        className="w-full rounded-xl border border-indigo-300 bg-indigo-50/40 px-3 py-2 font-bold text-gray-800"
                                        required
                                    >
                                        <option value="">-- Pilih Peminatan Kelas --</option>
                                        {classPrograms.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.code} — {p.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : (
                                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium">
                                    Kelas {selectedLevel?.name} bersifat <strong>Umum / General</strong> (belum ada penjurusan).
                                </div>
                            )}

                            <div>
                                <label className="block font-bold uppercase text-gray-600 mb-1.5">
                                    Nama Kelas (Otomatis: <span className="text-indigo-600">{previewName}</span>)
                                </label>
                                <input
                                    type="text"
                                    value={customName}
                                    onChange={(e) => setCustomName(e.target.value)}
                                    placeholder={`Kosongkan untuk memakai "${previewName}"`}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-gray-800"
                                />
                            </div>

                            {/* Pilih Wali Kelas dengan Pencarian */}
                            <div className="space-y-2">
                                <label className="block font-bold uppercase text-gray-600">
                                    Wali Kelas (Cari & Pilih Guru)
                                </label>
                                <input
                                    type="text"
                                    value={teacherSearch}
                                    onChange={(e) => setTeacherSearch(e.target.value)}
                                    placeholder="Ketik nama atau kode guru untuk memfilter..."
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-gray-800"
                                />
                                <select
                                    value={homeroomId}
                                    onChange={(e) => setHomeroomId(e.target.value)}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 font-semibold text-gray-800"
                                >
                                    <option value="">-- Belum Ada Wali Kelas --</option>
                                    {filteredTeachers.map((t) => (
                                        <option key={t.id} value={t.id}>
                                            {t.name} {t.code ? `(${t.code})` : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowFormModal(false)}
                                    className="px-4 py-2 rounded-xl font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-4 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
                                >
                                    {saving ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Tambah Kelas'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal Tambah Opsi Peminatan */}
            {showProgramModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/50 backdrop-blur-2xs"
                    onClick={() => setShowProgramModal(false)}
                >
                    <div
                        className="bg-white rounded-2xl border border-gray-200 shadow-2xl max-w-md w-full overflow-hidden"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                            <h3 className="text-base font-bold">Tambah Opsi Peminatan Kurikulum</h3>
                            <button
                                type="button"
                                onClick={() => setShowProgramModal(false)}
                                className="text-slate-300 hover:text-white font-bold cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSubmitProgram} className="p-6 space-y-4 text-xs">
                            <div>
                                <label className="block font-bold uppercase text-gray-600 mb-1">
                                    Kode Singkat *
                                </label>
                                <input
                                    type="text"
                                    value={progCode}
                                    onChange={(e) => setProgCode(e.target.value)}
                                    placeholder="Contoh: MIPA, IPS, SAINTEK, SOSHUM"
                                    maxLength={20}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 font-bold uppercase"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-gray-600 mb-1">
                                    Nama Peminatan / Paket *
                                </label>
                                <input
                                    type="text"
                                    value={progName}
                                    onChange={(e) => setProgName(e.target.value)}
                                    placeholder="Contoh: Paket Pilihan Teknik & Kedokteran"
                                    maxLength={50}
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block font-bold uppercase text-gray-600 mb-1">
                                    Keterangan (Opsional)
                                </label>
                                <input
                                    type="text"
                                    value={progDesc}
                                    onChange={(e) => setProgDesc(e.target.value)}
                                    placeholder="Deskripsi singkat peminatan"
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2"
                                />
                            </div>
                            <div className="pt-2 flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowProgramModal(false)}
                                    className="px-4 py-2 rounded-xl font-bold text-gray-600 hover:bg-gray-100 cursor-pointer"
                                >
                                    Tutup
                                </button>
                                <button
                                    type="submit"
                                    disabled={savingProg}
                                    className="px-4 py-2 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 cursor-pointer"
                                >
                                    {savingProg ? 'Menyimpan...' : 'Simpan Peminatan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}

