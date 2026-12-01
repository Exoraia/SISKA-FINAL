import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useEffect, useState, useTransition } from 'react';

interface AuditDetailRow {
    key: string;
    label: string;
    value: string;
}

interface AuditItem {
    id: number;
    action: string;
    action_label: string;
    actor_name: string;
    actor_role: string;
    actor_email: string | null;
    auditable_type: string | null;
    auditable_label?: string | null;
    auditable_id: number | null;
    old_values: Record<string, any> | null;
    new_values: Record<string, any> | null;
    old_details?: AuditDetailRow[];
    new_details?: AuditDetailRow[];
    reason: string | null;
    ip_address: string;
    created_at: string;
    created_at_relative: string;
}

interface ActionOption {
    value: string;
    label: string;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    logs: {
        data: AuditItem[];
        current_page: number;
        last_page: number;
        per_page: number;
        total: number;
        from: number;
        to: number;
        links: PaginationLink[];
    };
    stats: {
        total: number;
        today: number;
        unique_actors: number;
    };
    available_actions: ActionOption[];
    filters: {
        search: string;
        action: string;
        date_from: string;
        date_to: string;
        per_page: number;
    };
}

export default function Audit({ logs, stats, available_actions, filters }: Props) {
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [selectedAction, setSelectedAction] = useState(filters.action || '');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [perPage, setPerPage] = useState(filters.per_page || 25);
    const [selectedLog, setSelectedLog] = useState<AuditItem | null>(null);
    const [isPending, startTransition] = useTransition();

    const updateParams = (newFilters: Partial<typeof filters>) => {
        const merged = {
            search: searchTerm,
            action: selectedAction,
            date_from: dateFrom,
            date_to: dateTo,
            per_page: perPage,
            page: 1,
            ...newFilters,
        };

        // Clean empty keys
        const query: Record<string, any> = {};
        if (merged.search) query.search = merged.search;
        if (merged.action) query.action = merged.action;
        if (merged.date_from) query.date_from = merged.date_from;
        if (merged.date_to) query.date_to = merged.date_to;
        if (merged.per_page && merged.per_page !== 25) query.per_page = merged.per_page;
        if (merged.page && merged.page > 1) query.page = merged.page;

        startTransition(() => {
            router.get(route('admin.audit'), query, {
                preserveState: true,
                preserveScroll: true,
            });
        });
    };

    // Close detail modal on Escape
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && selectedLog) {
                setSelectedLog(null);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedLog]);

    const resetFilters = () => {
        setSearchTerm('');
        setSelectedAction('');
        setDateFrom('');
        setDateTo('');
        setPerPage(25);
        startTransition(() => {
            router.get(route('admin.audit'), {}, { preserveState: true, preserveScroll: true });
        });
    };

    const hasActiveFilters = Boolean(searchTerm || selectedAction || dateFrom || dateTo || perPage !== 25);

    const exportCsv = () => {
        const params = new URLSearchParams();
        if (searchTerm) params.append('search', searchTerm);
        if (selectedAction) params.append('action', selectedAction);
        if (dateFrom) params.append('date_from', dateFrom);
        if (dateTo) params.append('date_to', dateTo);
        window.location.href = `${route('admin.audit.export')}?${params.toString()}`;
    };

    const getActionBadgeColor = (action: string) => {
        if (action.includes('delete') || action.includes('destroy')) {
            return 'bg-rose-50 text-rose-700 border-rose-200';
        }
        if (action.includes('lock')) {
            return 'bg-amber-50 text-amber-700 border-amber-200';
        }
        if (action.includes('attendance') || action.includes('absen')) {
            return 'bg-teal-50 text-teal-700 border-teal-200';
        }
        if (action.includes('attitude') || action.includes('sikap')) {
            return 'bg-violet-50 text-violet-700 border-violet-200';
        }
        if (action.includes('assessment') || action.includes('grade') || action.includes('nilai')) {
            return 'bg-indigo-50 text-indigo-700 border-indigo-200';
        }
        if (action.includes('import') || action.includes('bulk')) {
            return 'bg-purple-50 text-purple-700 border-purple-200';
        }
        if (action.includes('enrollment') || action.includes('mutasi')) {
            return 'bg-emerald-50 text-emerald-700 border-emerald-200';
        }
        return 'bg-sky-50 text-sky-700 border-sky-200';
    };

    return (
        <AuthenticatedLayout header="Riwayat Audit Sistem" activeSubRole="admin">
            <Head title="Riwayat Audit Sistem - Administrator" />

            <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
                {/* ── Header ── */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                            Riwayat Audit Sistem
                        </h1>
                        <p className="text-xs sm:text-sm text-gray-500 mt-1">
                            Pencatatan otomatis seluruh perubahan penting, pengaturan nilai, mutasi siswa, dan aktivitas akun.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={exportCsv}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-gray-700 bg-white border border-gray-200 hover:bg-gray-50 transition-colors shadow-2xs"
                        >
                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                            </svg>
                            <span>Ekspor CSV</span>
                        </button>
                    </div>
                </div>

                {/* ── Stat Cards ── */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs">
                        <span className="text-xs font-medium text-gray-500">Total Aktivitas</span>
                        <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.total.toLocaleString('id-ID')}</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs">
                        <span className="text-xs font-medium text-gray-500">Aktivitas Hari Ini</span>
                        <p className="text-2xl font-bold text-indigo-600 mt-1 tabular-nums">{stats.today.toLocaleString('id-ID')}</p>
                    </div>
                    <div className="p-5 rounded-2xl bg-white border border-gray-200/90 shadow-2xs">
                        <span className="text-xs font-medium text-gray-500">Pengguna Terlibat</span>
                        <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{stats.unique_actors.toLocaleString('id-ID')}</p>
                    </div>
                </div>

                {/* ── Filter Bar ── */}
                <div className="bg-white p-4 rounded-2xl border border-gray-200/90 shadow-2xs space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                        {/* Search Input */}
                        <div className="lg:col-span-2">
                            <label htmlFor="audit-search" className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                Cari
                            </label>
                            <input
                                id="audit-search"
                                type="search"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && updateParams({ search: searchTerm })}
                                placeholder="Cari aksi, pelaku, email, IP..."
                                className="w-full h-10 px-3.5 rounded-xl border border-gray-300 text-xs text-gray-800 placeholder-gray-400 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                            />
                        </div>

                        {/* Action Filter */}
                        <div>
                            <label htmlFor="audit-action" className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                Jenis Aksi
                            </label>
                            <select
                                id="audit-action"
                                value={selectedAction}
                                onChange={(e) => {
                                    setSelectedAction(e.target.value);
                                    updateParams({ action: e.target.value });
                                }}
                                className="w-full h-10 px-3 rounded-xl border border-gray-300 text-xs font-medium text-gray-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                            >
                                <option value="">Semua Aksi</option>
                                {available_actions.map((act) => (
                                    <option key={act.value} value={act.value}>
                                        {act.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Date From */}
                        <div>
                            <label htmlFor="audit-date-from" className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                Dari Tanggal
                            </label>
                            <input
                                id="audit-date-from"
                                type="date"
                                value={dateFrom}
                                onChange={(e) => {
                                    setDateFrom(e.target.value);
                                    updateParams({ date_from: e.target.value });
                                }}
                                className="w-full h-10 px-3 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                            />
                        </div>

                        {/* Date To */}
                        <div>
                            <label htmlFor="audit-date-to" className="block text-[11px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
                                Sampai Tanggal
                            </label>
                            <input
                                id="audit-date-to"
                                type="date"
                                value={dateTo}
                                onChange={(e) => {
                                    setDateTo(e.target.value);
                                    updateParams({ date_to: e.target.value });
                                }}
                                className="w-full h-10 px-3 rounded-xl border border-gray-300 text-xs text-gray-800 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/20"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-gray-100">
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-gray-400">Tampilkan:</span>
                            <select
                                value={perPage}
                                onChange={(e) => {
                                    const val = Number(e.target.value);
                                    setPerPage(val);
                                    updateParams({ per_page: val });
                                }}
                                className="h-8 px-2.5 rounded-lg border border-gray-300 text-xs font-semibold text-gray-700 focus:outline-none"
                            >
                                <option value={15}>15 / hal</option>
                                <option value={25}>25 / hal</option>
                                <option value={50}>50 / hal</option>
                                <option value={100}>100 / hal</option>
                            </select>
                        </div>

                        {hasActiveFilters && (
                            <button
                                type="button"
                                onClick={resetFilters}
                                className="text-xs font-semibold text-rose-600 hover:text-rose-700 hover:underline"
                            >
                                Reset Filter
                            </button>
                        )}
                    </div>
                </div>

                {/* ── Table ── */}
                <div className="bg-white rounded-2xl border border-gray-200/90 shadow-2xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 bg-slate-50/80 text-gray-600 font-bold uppercase tracking-wider">
                                    <th className="py-3.5 px-4">Waktu</th>
                                    <th className="py-3.5 px-4">Pelaku</th>
                                    <th className="py-3.5 px-4">Aksi</th>
                                    <th className="py-3.5 px-4">Entitas Terkait</th>
                                    <th className="py-3.5 px-4">IP Address</th>
                                    <th className="py-3.5 px-4 text-right">Rincian</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {logs.data.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-12 text-center text-gray-400 text-xs">
                                            Tidak ada riwayat audit ditemukan.
                                        </td>
                                    </tr>
                                ) : (
                                    logs.data.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                                            {/* Waktu */}
                                            <td className="py-3.5 px-4 whitespace-nowrap">
                                                <div className="font-semibold text-gray-900">{item.created_at}</div>
                                                <div className="text-[11px] text-gray-400 mt-0.5">{item.created_at_relative}</div>
                                            </td>

                                            {/* Pelaku */}
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-2">
                                                    <div className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-[10px] text-slate-700 shrink-0">
                                                        {item.actor_name.slice(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div className="font-semibold text-gray-900">{item.actor_name}</div>
                                                        <div className="text-[11px] text-gray-400 capitalize">{item.actor_role}</div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Aksi */}
                                            <td className="py-3.5 px-4">
                                                <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold border ${getActionBadgeColor(item.action)}`}>
                                                    {item.action_label}
                                                </span>
                                                <div className="text-[10px] text-gray-400 font-mono mt-0.5">{item.action}</div>
                                            </td>

                                            {/* Entitas */}
                                            <td className="py-3.5 px-4">
                                                {item.auditable_type ? (
                                                    <span className="text-gray-700 text-[11px] font-semibold bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md">
                                                        {item.auditable_label || item.auditable_type} #{item.auditable_id}
                                                    </span>
                                                ) : (
                                                    <span className="text-gray-300">-</span>
                                                )}
                                            </td>

                                            {/* IP Address */}
                                            <td className="py-3.5 px-4 font-mono text-gray-500 text-[11px]">
                                                {item.ip_address}
                                            </td>

                                            {/* Rincian */}
                                            <td className="py-3.5 px-4 text-right">
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedLog(item)}
                                                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-600 bg-indigo-50 hover:bg-indigo-100 transition-colors"
                                                >
                                                    Detail
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* ── Footer Pagination ── */}
                    <div className="p-4 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-3 bg-slate-50/50">
                        <span className="text-xs text-gray-500">
                            Menampilkan <span className="font-semibold text-gray-900">{logs.from}</span> –{' '}
                            <span className="font-semibold text-gray-900">{logs.to}</span> dari{' '}
                            <span className="font-semibold text-gray-900">{logs.total}</span> data
                        </span>

                        <div className="flex items-center gap-1">
                            {logs.links.map((link, idx) => (
                                <button
                                    key={idx}
                                    type="button"
                                    disabled={!link.url}
                                    onClick={() => link.url && router.get(link.url, {}, { preserveState: true, preserveScroll: true })}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                        link.active
                                            ? 'bg-slate-900 text-white'
                                            : link.url
                                            ? 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
                                            : 'bg-transparent text-gray-300 cursor-not-allowed'
                                    }`}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                />
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Detail Modal ── */}
            {selectedLog && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/60 backdrop-blur-xs">
                    <div className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden max-h-[85vh] flex flex-col">
                        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-bold text-gray-900">
                                    Detail Riwayat Audit #{selectedLog.id}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">{selectedLog.action_label} • {selectedLog.created_at}</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setSelectedLog(null)}
                                className="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center text-sm font-bold"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-5 overflow-y-auto space-y-4 text-xs">
                            {/* Meta info */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-gray-400">Pelaku</span>
                                    <p className="font-semibold text-gray-900 mt-0.5">{selectedLog.actor_name}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-gray-400">Role</span>
                                    <p className="font-semibold text-gray-900 mt-0.5 capitalize">{selectedLog.actor_role}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-gray-400">IP Address</span>
                                    <p className="font-mono text-gray-900 mt-0.5">{selectedLog.ip_address}</p>
                                </div>
                                <div>
                                    <span className="text-[10px] uppercase font-bold text-gray-400">Entitas</span>
                                    <p className="font-semibold text-gray-900 mt-0.5">
                                        {selectedLog.auditable_label || selectedLog.auditable_type || '-'}
                                        {selectedLog.auditable_id ? ` #${selectedLog.auditable_id}` : ''}
                                    </p>
                                </div>
                            </div>

                            {selectedLog.reason && (
                                <div>
                                    <span className="font-semibold text-gray-700 block mb-1">Alasan / Catatan:</span>
                                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                                        {selectedLog.reason}
                                    </div>
                                </div>
                            )}

                            {/* Rincian Data Ramah Baca (Tanpa JSON) */}
                            {(() => {
                                const oldRows = selectedLog.old_details ?? [];
                                const newRows = selectedLog.new_details ?? [];

                                if (oldRows.length > 0 && newRows.length > 0) {
                                    const allKeys = Array.from(new Set([...oldRows.map((r) => r.key), ...newRows.map((r) => r.key)]));
                                    const oldMap = Object.fromEntries(oldRows.map((r) => [r.key, r]));
                                    const newMap = Object.fromEntries(newRows.map((r) => [r.key, r]));

                                    return (
                                        <div>
                                            <span className="font-semibold text-gray-700 block mb-2">Perubahan Data:</span>
                                            <div className="rounded-xl border border-gray-200 overflow-hidden">
                                                <table className="w-full text-left text-xs border-collapse">
                                                    <thead>
                                                        <tr className="bg-slate-50 border-b border-gray-200 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                                                            <th className="py-2.5 px-3">Keterangan</th>
                                                            <th className="py-2.5 px-3">Sebelum</th>
                                                            <th className="py-2.5 px-3">Sesudah</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-gray-100">
                                                        {allKeys.map((k) => {
                                                            const label = newMap[k]?.label ?? oldMap[k]?.label ?? k;
                                                            const beforeVal = oldMap[k]?.value ?? '-';
                                                            const afterVal = newMap[k]?.value ?? '-';
                                                            const changed = beforeVal !== afterVal;
                                                            return (
                                                                <tr key={k} className={changed ? 'bg-amber-50/40' : 'bg-white'}>
                                                                    <td className="py-2.5 px-3 font-semibold text-gray-700 whitespace-nowrap">{label}</td>
                                                                    <td className="py-2.5 px-3 text-gray-500 break-words">{beforeVal}</td>
                                                                    <td className={`py-2.5 px-3 break-words ${changed ? 'font-bold text-emerald-700' : 'text-gray-800'}`}>
                                                                        {afterVal}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    );
                                }

                                const activeRows = newRows.length > 0 ? newRows : oldRows;
                                const heading = oldRows.length > 0 && newRows.length === 0 ? 'Data Sebelum Dihapus:' : 'Rincian Data Tercatat:';

                                return (
                                    <div>
                                        <span className="font-semibold text-gray-700 block mb-2">{heading}</span>
                                        {activeRows.length === 0 ? (
                                            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-gray-400">
                                                Tidak ada rincian data tambahan.
                                            </div>
                                        ) : (
                                            <div className="rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100">
                                                {activeRows.map((row) => (
                                                    <div key={row.key} className="grid grid-cols-1 sm:grid-cols-3 gap-1 sm:gap-3 px-3.5 py-2.5 bg-white">
                                                        <span className="font-semibold text-gray-500">{row.label}</span>
                                                        <span className="sm:col-span-2 font-medium text-gray-900 break-words">{row.value}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()}
                        </div>

                        <div className="px-5 py-3 border-t border-gray-100 bg-slate-50 flex justify-end">
                            <button
                                type="button"
                                onClick={() => setSelectedLog(null)}
                                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-gray-300 text-gray-700 hover:bg-gray-100"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}

