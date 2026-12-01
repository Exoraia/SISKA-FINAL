import React, { useState } from 'react';

export interface DisciplineReasonItem {
    id: string;
    date: string;
    date_formatted: string;
    source: string;
    source_label: string;
    subject_id?: number | null;
    subject_name?: string | null;
    aspect: string;
    aspect_label: string;
    validity_period?: string;
    validity_label?: string;
    clean_date_label?: string;
    label: string;
    category?: string;
    notes?: string | null;
    by: string;
    points: number;
}

export interface DisciplineAspectSummary {
    label: string;
    deductions: number;
    points_left: number;
    suggested: string;
    score: number;
    sp_level?: number | null;
    sp_label?: string | null;
}

export interface StudentDisciplineSummary {
    points_left: number;
    total_deductions: number;
    deductions: {
        mapel: number;
        alpha: number;
        late: number;
    };
    counts: {
        violations: number;
        alpha: number;
        late_pagi: number;
        late_istirahat: number;
        late_total: number;
    };
    sp_level: number | null;
    sp_label: string | null;
    suggested_predicate: string;
    suggested_score: number;
    aspects: Record<string, DisciplineAspectSummary>;
    reasons: DisciplineReasonItem[];
}

interface ReasonDrawerProps {
    open: boolean;
    onClose: () => void;
    studentName: string;
    studentNis: string;
    classroomName?: string;
    finalPredicate?: string | null;
    discipline: StudentDisciplineSummary;
}

export default function ReasonDrawer({
    open,
    onClose,
    studentName,
    studentNis,
    classroomName,
    finalPredicate,
    discipline,
}: ReasonDrawerProps) {
    const [activeAspectFilter, setActiveAspectFilter] = useState<string>('all');

    if (!open) return null;

    const reasons = discipline.reasons || [];
    const filteredReasons =
        activeAspectFilter === 'all'
            ? reasons
            : reasons.filter((r) => r.aspect === activeAspectFilter);

    const aspectEntries = Object.entries(discipline.aspects || {});

    return (
        <div
            className="fixed inset-0 z-50 flex justify-end bg-gray-900/50 backdrop-blur-2xs animate-fade-in"
            onClick={onClose}
        >
            <div
                className="relative w-full max-w-2xl bg-white h-full shadow-2xl border-l border-gray-200 flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                                Rincian Historis Sikap & Poin
                            </span>
                            {classroomName && (
                                <span className="text-xs font-semibold text-emerald-400">
                                    Kelas {classroomName}
                                </span>
                            )}
                        </div>
                        <h3 className="text-lg font-bold mt-1">{studentName}</h3>
                        <p className="text-xs text-slate-300 font-mono">NIS: {studentNis}</p>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center font-bold cursor-pointer"
                        title="Tutup panel"
                    >
                        ✕
                    </button>
                </div>

                {/* Body */}
                <div className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Ringkasan Saldo 100 Poin & Predikat */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                Sisa Poin Sikap
                            </span>
                            <div className="mt-1 flex items-baseline gap-1">
                                <span
                                    className={`text-2xl font-black ${
                                        discipline.points_left > 70
                                            ? 'text-emerald-600'
                                            : discipline.points_left >= 60
                                            ? 'text-amber-600'
                                            : discipline.points_left >= 40
                                            ? 'text-orange-600'
                                            : 'text-rose-600'
                                    }`}
                                >
                                    {discipline.points_left}
                                </span>
                                <span className="text-xs text-slate-400 font-semibold">/ 100</span>
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                Status SP
                            </span>
                            <div className="mt-1.5">
                                {discipline.sp_label ? (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                        {discipline.sp_label}
                                    </span>
                                ) : (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200" title="Tidak ada kategori yang melebihi batas SP">
                                        Aman (Bebas SP)
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                Saran Historis
                            </span>
                            <div className="mt-1 text-sm font-bold text-slate-900">
                                {discipline.suggested_predicate}
                            </div>
                        </div>

                        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <span className="text-[11px] font-bold uppercase text-slate-500 block">
                                Predikat Final
                            </span>
                            <div className="mt-1 text-sm font-bold text-indigo-700">
                                {finalPredicate || discipline.suggested_predicate}
                            </div>
                        </div>
                    </div>

                    {/* Rincian Potongan per Sumber */}
                    <div className="grid grid-cols-3 gap-3 text-xs">
                        <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200 flex items-center justify-between">
                            <div>
                                <span className="font-bold text-rose-900 block">Pelanggaran Mapel</span>
                                <span className="text-rose-600">{discipline.counts.violations} catatan</span>
                            </div>
                            <span className="text-sm font-black text-rose-700">
                                -{discipline.deductions.mapel}
                            </span>
                        </div>
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex items-center justify-between">
                            <div>
                                <span className="font-bold text-amber-900 block">Alpa Harian</span>
                                <span className="text-amber-700">{discipline.counts.alpha} hari</span>
                            </div>
                            <span className="text-sm font-black text-amber-800">
                                -{discipline.deductions.alpha}
                            </span>
                        </div>
                        <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200 flex items-center justify-between">
                            <div>
                                <span className="font-bold text-orange-900 block">Keterlambatan</span>
                                <span className="text-orange-700">
                                    {discipline.counts.late_pagi} pagi, {discipline.counts.late_istirahat} siang
                                </span>
                            </div>
                            <span className="text-sm font-black text-orange-800">
                                -{discipline.deductions.late}
                            </span>
                        </div>
                    </div>

                    {/* Filter Pelanggaran Per Aspek Sikap */}
                    {aspectEntries.length > 0 && (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                            <label
                                htmlFor="reason-aspect-filter"
                                className="text-xs font-bold uppercase tracking-wider text-gray-600 shrink-0"
                            >
                                Pelanggaran Aspek Sikap
                            </label>
                            <select
                                id="reason-aspect-filter"
                                value={activeAspectFilter}
                                onChange={(e) => setActiveAspectFilter(e.target.value)}
                                className="cursor-pointer w-full sm:w-auto min-w-[230px] rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs font-bold text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none"
                            >
                                <option value="all">Semua Aspek ({reasons.length} Catatan)</option>
                                {aspectEntries.map(([key, asp]) => (
                                    <option key={key} value={key}>
                                        {asp.label}: {asp.suggested}
                                        {asp.deductions > 0 ? ` (-${asp.deductions} poin)` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Daftar Alasan Historis */}
                    <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                            Daftar Alasan & Kejadian ({filteredReasons.length} Catatan)
                        </h4>

                        {filteredReasons.length === 0 ? (
                            <div className="p-8 rounded-2xl border border-gray-200 bg-gray-50 text-center">
                                <p className="text-sm font-semibold text-gray-700">
                                    Tidak ada catatan pemotongan poin pada kategori ini.
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    Siswa mempertahankan nilai sikap dengan baik.
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 border border-gray-200 rounded-2xl overflow-hidden bg-white">
                                {filteredReasons.map((r) => (
                                    <div
                                        key={r.id}
                                        className="p-3.5 hover:bg-gray-50/80 flex items-start justify-between gap-4 text-xs"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className="font-mono font-bold text-gray-600">
                                                    {r.date_formatted}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase ${
                                                        r.source === 'piket'
                                                            ? 'bg-orange-50 text-orange-800 border border-orange-200'
                                                            : r.source === 'alpha'
                                                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                                                    }`}
                                                >
                                                    {r.source_label}
                                                </span>
                                                <span className="px-2 py-0.5 rounded-md bg-gray-100 text-gray-700 font-semibold text-[10px]">
                                                    Aspek: {r.aspect_label}
                                                </span>
                                                {r.validity_label && (
                                                    <span
                                                        className={`px-2 py-0.5 rounded-md font-semibold text-[10px] ${
                                                            r.validity_period === '1_tahun'
                                                                ? 'bg-purple-50 text-purple-800 border border-purple-200'
                                                                : 'bg-slate-100 text-slate-600'
                                                        }`}
                                                    >
                                                        {r.validity_label}
                                                    </span>
                                                )}
                                                {r.clean_date_label && (
                                                    <span className="px-2 py-0.5 rounded-full font-semibold text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200">
                                                        {r.clean_date_label}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="font-bold text-gray-900 text-sm">
                                                {r.label}
                                            </div>
                                            {r.notes && (
                                                <p className="text-gray-600 italic">
                                                    "{r.notes}"
                                                </p>
                                            )}
                                            <div className="text-[11px] text-gray-400">
                                                Dicatat oleh: <strong className="text-gray-600">{r.by}</strong>
                                            </div>
                                        </div>
                                        <div className="shrink-0 text-right">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-black bg-rose-50 text-rose-700 border border-rose-200">
                                                -{r.points} poin
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-200 flex items-center justify-end shrink-0">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
                    >
                        Tutup Panel
                    </button>
                </div>
            </div>
        </div>
    );
}

