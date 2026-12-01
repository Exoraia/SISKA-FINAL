import { router } from '@inertiajs/react';
import axios from 'axios';
import React, { useEffect, useMemo, useState } from 'react';
import { ClassroomDetailItem } from './TabKelas';

interface MemberItem {
    enrollment_id: number;
    student_id: number;
    nis: string;
    nisn: string;
    name: string;
    gender: string;
    status: string;
}

interface AvailableStudentItem {
    id: number;
    nis: string;
    nisn: string | null;
    name: string;
    gender: string;
}

interface TabAnggotaProps {
    classrooms: ClassroomDetailItem[];
    initialClassroomId: number | null;
}

export default function TabAnggota({ classrooms, initialClassroomId }: TabAnggotaProps) {
    const [selectedClassId, setSelectedClassId] = useState<number>(
        initialClassroomId || classrooms[0]?.id || 0
    );
    const [members, setMembers] = useState<MemberItem[]>([]);
    const [availableStudents, setAvailableStudents] = useState<AvailableStudentItem[]>([]);
    const [loading, setLoading] = useState(false);

    const [memberSearch, setMemberSearch] = useState('');
    const [candidateSearch, setCandidateSearch] = useState('');
    const [selectedCandidateIds, setSelectedCandidateIds] = useState<number[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [archivingCandidate, setArchivingCandidate] = useState<AvailableStudentItem | null>(null);
    const [archiveStatus, setArchiveStatus] = useState<'keluar' | 'pindah_sekolah'>('keluar');
    const [archiveReason, setArchiveReason] = useState('');
    const [submittingArchive, setSubmittingArchive] = useState(false);

    const handleArchiveCandidate = (e: React.FormEvent) => {
        e.preventDefault();
        if (!archivingCandidate || submittingArchive) return;

        router.post(
            route('admin.master.siswa.archive', archivingCandidate.id),
            {
                status: archiveStatus,
                reason: archiveReason.trim() || null,
            },
            {
                preserveScroll: true,
                onStart: () => setSubmittingArchive(true),
                onFinish: () => setSubmittingArchive(false),
                onSuccess: () => {
                    setArchivingCandidate(null);
                    setArchiveReason('');
                    fetchRoster(selectedClassId);
                },
            }
        );
    };

    useEffect(() => {
        if (initialClassroomId && initialClassroomId !== selectedClassId) {
            setSelectedClassId(initialClassroomId);
        }
    }, [initialClassroomId]);

    const fetchRoster = async (classId: number) => {
        if (!classId) return;
        setLoading(true);
        try {
            const res = await axios.get(route('admin.master.anggota', classId));
            setMembers(res.data.members || []);
            setAvailableStudents(res.data.available_students || []);
            setSelectedCandidateIds([]);
        } catch (err) {
            console.error('Gagal memuat anggota kelas:', err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (selectedClassId) {
            fetchRoster(selectedClassId);
        }
    }, [selectedClassId]);

    const filteredMembers = useMemo(() => {
        const q = memberSearch.trim().toLowerCase();
        if (!q) return members;
        return members.filter(
            (m) => m.name.toLowerCase().includes(q) || m.nis.toLowerCase().includes(q)
        );
    }, [members, memberSearch]);

    const filteredCandidates = useMemo(() => {
        const q = candidateSearch.trim().toLowerCase();
        if (!q) return availableStudents;
        return availableStudents.filter(
            (s) => s.name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
        );
    }, [availableStudents, candidateSearch]);

    const toggleCandidate = (id: number) => {
        setSelectedCandidateIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleEnrollSelected = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedClassId || selectedCandidateIds.length === 0 || submitting) return;

        router.post(
            route('admin.master.anggota.store', selectedClassId),
            { student_ids: selectedCandidateIds },
            {
                preserveScroll: true,
                onStart: () => setSubmitting(true),
                onFinish: () => setSubmitting(false),
                onSuccess: () => fetchRoster(selectedClassId),
            }
        );
    };

    const handleRemoveMember = (m: MemberItem) => {
        if (!confirm(`Keluarkan ${m.name} dari kelas ini?`)) return;

        router.delete(route('admin.master.anggota.destroy', m.enrollment_id), {
            preserveScroll: true,
            onSuccess: () => fetchRoster(selectedClassId),
        });
    };

    const currentClassroom = classrooms.find((c) => c.id === selectedClassId);

    return (
        <div className="space-y-5">
            {/* Bar Pilih Kelas */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-2xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h2 className="text-base font-bold text-gray-900">
                        Mapping Anggota Siswa per Kelas
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Pilih rombel kelas untuk melihat anggota aktif atau menambahkan siswa yang belum memiliki kelas.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-600">Pilih Rombel:</span>
                    <select
                        value={selectedClassId}
                        onChange={(e) => setSelectedClassId(Number(e.target.value))}
                        className="rounded-xl border border-gray-300 bg-gray-50 px-3.5 py-2 text-xs font-bold text-gray-900"
                    >
                        {classrooms.map((c) => (
                            <option key={c.id} value={c.id}>
                                Kelas {c.name} ({c.active_students_count} siswa)
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                {/* Kolom Kiri: Anggota Kelas Aktif (7 kolom) */}
                <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col">
                    <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                        <div>
                            <h3 className="text-sm font-bold text-gray-900">
                                Anggota Kelas {currentClassroom?.name ?? '-'} ({members.length} Siswa)
                            </h3>
                            <p className="text-[11px] text-gray-500">
                                Wali Kelas: {currentClassroom?.homeroom_teacher_name || 'Belum diatur'}
                            </p>
                        </div>
                        <input
                            type="text"
                            value={memberSearch}
                            onChange={(e) => setMemberSearch(e.target.value)}
                            placeholder="Filter anggota kelas..."
                            className="rounded-xl border border-gray-200 px-3 py-1.5 text-xs"
                        />
                    </div>

                    <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase text-gray-500">
                                    <th className="py-2.5 px-4">NIS</th>
                                    <th className="py-2.5 px-4">Nama Siswa</th>
                                    <th className="py-2.5 px-3 text-center">L/P</th>
                                    <th className="py-2.5 px-4 text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {loading ? (
                                    <tr>
                                        <td colSpan={4} className="py-10 text-center text-gray-400">
                                            Memuat data anggota kelas...
                                        </td>
                                    </tr>
                                ) : filteredMembers.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-10 text-center text-gray-400">
                                            Belum ada siswa terdaftar di kelas ini.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredMembers.map((m) => (
                                        <tr key={m.enrollment_id} className="hover:bg-gray-50">
                                            <td className="py-2.5 px-4 font-mono font-semibold text-gray-700">
                                                {m.nis}
                                            </td>
                                            <td className="py-2.5 px-4 font-semibold text-gray-900">
                                                {m.name}
                                            </td>
                                            <td className="py-2.5 px-3 text-center">{m.gender}</td>
                                            <td className="py-2.5 px-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveMember(m)}
                                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                                                >
                                                    Keluarkan
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Kolom Kanan: Tambah Siswa ke Kelas (5 kolom) */}
                <form
                    onSubmit={handleEnrollSelected}
                    className="lg:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden flex flex-col"
                >
                    <div className="p-4 border-b border-gray-100 space-y-2">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-gray-900">
                                Tambah Siswa ke Kelas {currentClassroom?.name ?? ''}
                            </h3>
                            <span className="text-xs font-bold text-indigo-600">
                                {selectedCandidateIds.length} dipilih
                            </span>
                        </div>
                        <input
                            type="text"
                            value={candidateSearch}
                            onChange={(e) => setCandidateSearch(e.target.value)}
                            placeholder="Cari nama atau NIS siswa yang belum punya kelas..."
                            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs"
                        />
                    </div>

                    <div className="flex-1 max-h-[380px] overflow-y-auto divide-y divide-gray-100 p-2">
                        {filteredCandidates.length === 0 ? (
                            <div className="py-10 text-center text-xs text-gray-400">
                                Tidak ada kandidat siswa tanpa kelas yang cocok.
                            </div>
                        ) : (
                            filteredCandidates.map((s) => {
                                const checked = selectedCandidateIds.includes(s.id);
                                return (
                                    <div
                                        key={s.id}
                                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl text-xs transition-colors ${
                                            checked ? 'bg-indigo-50/80' : 'hover:bg-gray-50'
                                        }`}
                                    >
                                        <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleCandidate(s.id)}
                                                className="rounded border-gray-300 text-indigo-600 shrink-0"
                                            />
                                            <div className="min-w-0">
                                                <div className="font-bold text-gray-900 truncate">{s.name}</div>
                                                <div className="text-[11px] text-gray-500 font-mono">
                                                    NIS: {s.nis} • {s.gender}
                                                </div>
                                            </div>
                                        </label>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setArchivingCandidate(s);
                                                setArchiveStatus('keluar');
                                                setArchiveReason('');
                                            }}
                                            className="cursor-pointer shrink-0 px-2 py-1 rounded-lg text-[10px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                                            title="Hapus permanen dari daftar aktif (tetap tersimpan di Master Data sebagai siswa berhenti/pindah)"
                                        >
                                            Hapus Permanen
                                        </button>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    <div className="p-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() =>
                                setSelectedCandidateIds(
                                    selectedCandidateIds.length === filteredCandidates.length
                                        ? []
                                        : filteredCandidates.map((c) => c.id)
                                )
                            }
                            className="text-xs font-bold text-gray-600 hover:underline cursor-pointer"
                        >
                            {selectedCandidateIds.length === filteredCandidates.length && filteredCandidates.length > 0
                                ? 'Batal Pilih Semua'
                                : 'Pilih Semua Hasil'}
                        </button>
                        <button
                            type="submit"
                            disabled={selectedCandidateIds.length === 0 || submitting}
                            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                        >
                            {submitting
                                ? 'Menambahkan...'
                                : `+ Masukkan ke Kelas (${selectedCandidateIds.length})`}
                        </button>
                    </div>
                </form>
            </div>

            {archivingCandidate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
                    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">Hapus Permanen dari Siswa Aktif</h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    {archivingCandidate.name} (NIS: {archivingCandidate.nis || '-'})
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setArchivingCandidate(null)}
                                className="cursor-pointer w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleArchiveCandidate} className="p-5 space-y-4 text-xs">
                            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
                                Siswa akan <b>dinonaktifkan permanen</b> dan tidak dapat dimasukkan ke kelas lagi, namun datanya <b>tetap tercatat di Master Data</b> sebagai siswa berhenti/pindah.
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
                                        <p className="text-[11px] opacity-75 mt-0.5">Berhenti sekolah</p>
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
                                        <p className="text-[11px] opacity-75 mt-0.5">Mutasi ke sekolah lain</p>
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
                                    placeholder="Misal: Pindah sekolah mengikuti orang tua..."
                                    className="w-full rounded-xl border border-gray-300 px-3 py-2 text-xs text-gray-800 focus:border-rose-500 focus:ring-2 focus:ring-rose-200 outline-none"
                                />
                            </div>

                            <div className="pt-3 flex items-center justify-end gap-2 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setArchivingCandidate(null)}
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
        </div>
    );
}

