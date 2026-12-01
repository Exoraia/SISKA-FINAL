import { useEffect, useState } from 'react';

export interface PickerStudent {
    id: number;
    nis: string;
    name: string;
    classroom: string;
    remaining_points?: number;
    deduction?: number;
    violation_count?: number;
}

interface Props {
    classrooms: { id: number; name: string }[];
    searchRoute: string;
    selected: PickerStudent | null;
    onSelect: (s: PickerStudent | null) => void;
    resetKey?: number | string;
}

const INPUT =
    'w-full h-[46px] rounded-xl border border-gray-300 bg-gray-100/90 text-sm text-gray-800 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 px-3.5 shadow-xs transition-all outline-none';

/** Pencarian siswa dinamis (kelas + nama/NIS) untuk form Guru Mapel. */
export default function StudentPicker({ classrooms, searchRoute, selected, onSelect, resetKey }: Props) {
    const [q, setQ] = useState('');
    const [classroomId, setClassroomId] = useState('');
    const [results, setResults] = useState<PickerStudent[]>([]);
    const [searching, setSearching] = useState(false);

    useEffect(() => {
        setQ('');
        setClassroomId('');
        setResults([]);
        setSearching(false);
    }, [resetKey]);

    useEffect(() => {
        if (!q.trim() && !classroomId) {
            setResults([]);
            return;
        }
        const timer = setTimeout(() => {
            setSearching(true);
            fetch(`${searchRoute}?${new URLSearchParams({ q, classroom_id: classroomId })}`, {
                headers: { Accept: 'application/json' },
            })
                .then((r) => r.json())
                .then((d) => setResults(d.students || []))
                .catch(() => setResults([]))
                .finally(() => setSearching(false));
        }, 300);
        return () => clearTimeout(timer);
    }, [q, classroomId, searchRoute]);

    if (selected) {
        return (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200">
                <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shrink-0" aria-hidden="true">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                        </svg>
                    </span>
                    <div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-bold text-sm text-blue-950">{selected.name}</h4>
                            {selected.remaining_points !== undefined && (
                                <span
                                    className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                        selected.remaining_points > 75
                                            ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                            : selected.remaining_points > 50
                                            ? 'bg-amber-100 text-amber-800 border-amber-300'
                                            : selected.remaining_points > 25
                                            ? 'bg-orange-100 text-orange-800 border-orange-300'
                                            : 'bg-rose-100 text-rose-800 border-rose-300'
                                    }`}
                                >
                                    Poin: {selected.remaining_points} / 100
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-blue-800 mt-0.5">
                            NIS: {selected.nis} • Kelas {selected.classroom}
                            {selected.deduction !== undefined && selected.deduction > 0 ? (
                                <span className="text-rose-600 font-semibold"> • Terpotong {selected.deduction} poin ({selected.violation_count} kasus)</span>
                            ) : (
                                <span className="text-emerald-700 font-semibold"> • Belum ada pelanggaran</span>
                            )}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => {
                        onSelect(null);
                        setQ('');
                        setClassroomId('');
                        setResults([]);
                    }}
                    className="self-start sm:self-auto text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3 py-1.5 rounded-lg transition-colors"
                >
                    Ganti Siswa
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Pilih Kelas</label>
                    <select value={classroomId} onChange={(e) => setClassroomId(e.target.value)} className={INPUT}>
                        <option value="">-- Semua Kelas --</option>
                        {classrooms.map((c) => (
                            <option key={c.id} value={c.id}>Kelas {c.name}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-gray-600 mb-2">Cari NIS / Nama Siswa</label>
                    <div className="relative">
                        <input
                            type="search"
                            value={q}
                            onChange={(e) => setQ(e.target.value)}
                            placeholder="Ketik NIS atau nama siswa..."
                            className={`${INPUT} pr-10`}
                        />
                        {searching && (
                        <svg className="w-4 h-4 text-gray-400 absolute right-3 top-3 animate-spin" aria-hidden="true" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                        </svg>
                    )}
                    </div>
                </div>
            </div>

            {(results.length > 0 || (q.trim() && !searching)) && (
                <div className="max-h-56 overflow-y-auto rounded-xl border border-blue-200 bg-blue-50/30 divide-y divide-blue-100 shadow-inner">
                    {results.length === 0 ? (
                        <p className="p-4 text-xs text-gray-500 text-center">Siswa tidak ditemukan.</p>
                    ) : (
                        results.map((s) => (
                            <div
                                key={s.id}
                                onClick={() => {
                                    onSelect(s);
                                    setResults([]);
                                }}
                                className="p-3 hover:bg-blue-100/60 cursor-pointer flex items-center justify-between transition-colors"
                            >
                                <div>
                                    <span className="font-bold text-sm text-gray-800">{s.name}</span>
                                    <span className="text-xs text-gray-500 ml-2">({s.nis} • Kelas {s.classroom})</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    {s.remaining_points !== undefined && (
                                        <span
                                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                                s.remaining_points > 75
                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                    : s.remaining_points > 50
                                                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                                                    : s.remaining_points > 25
                                                    ? 'bg-orange-50 text-orange-700 border-orange-200'
                                                    : 'bg-rose-50 text-rose-700 border-rose-200'
                                            }`}
                                        >
                                            {s.remaining_points} Poin
                                        </span>
                                    )}
                                    <span className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-blue-600 text-white">Pilih</span>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
