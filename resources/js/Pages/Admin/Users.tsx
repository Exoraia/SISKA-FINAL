import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, usePage } from '@inertiajs/react';
import { useEffect, useMemo, useState } from 'react';

// ───────────────────────────── Types ─────────────────────────────

interface UserItem {
    id: number;
    name: string;
    email: string;
    nip: string | null;
    code: string | null;
    phone: string | null;
    role?: string;
    is_active?: boolean;
    is_admin?: boolean;
    main_role: string | null;
    main_role_display: string | null;
    sub_roles: string[];
    homerooms?: string[];
    homeroom_id?: number | null;
    created_at: string | null;
}

const isUserAdmin = (user: UserItem): boolean => Boolean(user.is_admin || user.main_role === 'admin');

interface ClassroomOption {
    id: number;
    name: string;
    homeroom_teacher_name: string | null;
}

interface RoleOption {
    id: number;
    name: string;
    display_name: string;
    type: 'main' | 'sub';
    parent_role_id: number | null;
}

interface Props {
    users: UserItem[];
    classrooms?: ClassroomOption[];
    roles?: RoleOption[];
    filters: { q: string; role: string };
}

// ───────────────────────────── Styling ─────────────────────────────

const ROLE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
    admin:       { bg: '#fef2f2', text: '#991b1b', border: '#fecaca' },
    guru:        { bg: '#eff6ff', text: '#1e40af', border: '#bfdbfe' },
    siswa:       { bg: '#f0fdf4', text: '#166534', border: '#bbf7d0' },
    wali_kelas:  { bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0' },
    guru_mapel:  { bg: '#eef2ff', text: '#3730a3', border: '#c7d2fe' },
    guru_piket:  { bg: '#fffbeb', text: '#92400e', border: '#fde68a' },
    struktural:  { bg: '#f0f9ff', text: '#0369a1', border: '#bae6fd' },
    sekretaris:  { bg: '#f5f3ff', text: '#5b21b6', border: '#ddd6fe' },
};

const ROLE_DISPLAY: Record<string, string> = {
    admin: 'Administrator',
    guru: 'Guru',
    siswa: 'Siswa',
    wali_kelas: 'Wali Kelas',
    guru_mapel: 'Guru Mapel',
    guru_piket: 'Guru Piket',
    struktural: 'Struktural',
    sekretaris: 'Sekretaris',
};

const INPUT = 'w-full h-[44px] rounded-xl border border-gray-300 bg-white text-sm text-gray-800 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 px-3.5 shadow-xs transition-all outline-none';
const LABEL = 'block text-xs font-bold uppercase tracking-wider text-gray-600 mb-1.5';

function RoleBadge({ role }: { role: string }) {
    const c = ROLE_COLORS[role] ?? { bg: '#f3f4f6', text: '#374151', border: '#d1d5db' };
    return (
        <span
            className="role-badge inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border"
            style={{ backgroundColor: c.bg, color: c.text, borderColor: c.border }}
        >
            {ROLE_DISPLAY[role] ?? role}
        </span>
    );
}

// ───────────────────────────── Component ─────────────────────────────

export default function Users({ users = [], classrooms = [], roles = [], filters }: Props) {
    const { errors } = usePage().props as any;

    // Search & Filter
    const [search, setSearch] = useState(filters?.q || '');
    const [roleFilter, setRoleFilter] = useState(filters?.role || '');

    // Modals
    const [showCreate, setShowCreate] = useState(false);
    const [showEditRoles, setShowEditRoles] = useState<UserItem | null>(null);
    const [editRoleForm, setEditRoleForm] = useState<{
        main_role: 'guru' | 'siswa';
        sub_roles: string[];
        classroom_id: number | null;
    }>({ main_role: 'guru', sub_roles: [], classroom_id: null });
    const [showResetPw, setShowResetPw] = useState<UserItem | null>(null);
    const [showDelete, setShowDelete] = useState<UserItem | null>(null);

    // Create form (identitas akun pengguna + role langsung)
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        nip: '',
        code: '',
        phone: '',
        role: 'guru',
        classroom_id: null as number | null,
    });

    // Reset password form
    const [newPassword, setNewPassword] = useState('password');

    const [processing, setProcessing] = useState(false);

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (showCreate) setShowCreate(false);
                if (showEditRoles) setShowEditRoles(null);
                if (showResetPw) setShowResetPw(null);
                if (showDelete) setShowDelete(null);
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [showCreate, showEditRoles, showResetPw, showDelete]);

    const openEditRolesModal = (user: UserItem) => {
        const mainRole = user.main_role === 'siswa' ? 'siswa' : 'guru';
        setEditRoleForm({
            main_role: mainRole,
            sub_roles: user.sub_roles || [],
            classroom_id: user.homeroom_id ?? null,
        });
        setShowEditRoles(user);
    };

    const toggleEditSubRole = (roleName: string) => {
        setEditRoleForm((prev) => {
            const exists = prev.sub_roles.includes(roleName);
            return {
                ...prev,
                sub_roles: exists ? prev.sub_roles.filter((r) => r !== roleName) : [...prev.sub_roles, roleName],
            };
        });
    };

    const handleSaveRoles = (e: React.FormEvent) => {
        e.preventDefault();
        if (!showEditRoles || processing || isUserAdmin(showEditRoles)) return;
        router.put(route('admin.users.updateRoles', { user: showEditRoles.id }), editRoleForm, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => setShowEditRoles(null),
        });
    };

    const exportUsersCSV = () => {
        if (!filteredUsers.length) return;
        const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const head = ['No', 'Nama', 'Email', 'NIP', 'Kode Guru', 'Peran Utama', 'Sub Peran', 'Status'];
        const lines = [head.join(',')];
        filteredUsers.forEach((u, i) => {
            lines.push(
                [
                    i + 1,
                    u.name,
                    u.email,
                    u.nip ?? '',
                    u.code ?? '',
                    u.main_role_display ?? u.role ?? '',
                    (u.sub_roles || []).join('; '),
                    u.is_active === false ? 'Nonaktif' : 'Aktif',
                ]
                    .map(esc)
                    .join(',')
            );
        });
        const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'daftar-pengguna-portal.csv';
        a.click();
        URL.revokeObjectURL(url);
    };

    // Apply backend filter
    const applyFilter = (q?: string, role?: string) => {
        const params: Record<string, string> = {};
        const effectiveQ = q !== undefined ? q : search;
        const effectiveRole = role !== undefined ? role : roleFilter;
        if (effectiveQ) params.q = effectiveQ;
        if (effectiveRole) params.role = effectiveRole;
        router.get(route('admin.users'), params, { preserveState: true, preserveScroll: true });
    };

    // Client-side search filtering (instant)
    const filteredUsers = useMemo(() => {
        let list = [...users];
        if (search.trim()) {
            const q = search.toLowerCase();
            list = list.filter(
                (u) =>
                    u.name.toLowerCase().includes(q) ||
                    u.email.toLowerCase().includes(q) ||
                    (u.nip && u.nip.toLowerCase().includes(q)) ||
                    (u.code && u.code.toLowerCase().includes(q)),
            );
        }
        return list;
    }, [users, search]);

    // Create user
    const handleCreate = (e: React.FormEvent) => {
        e.preventDefault();
        if (processing) return;
        router.post(route('admin.users.store'), form, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => {
                setShowCreate(false);
                setForm({
                    name: '',
                    email: '',
                    password: '',
                    nip: '',
                    code: '',
                    phone: '',
                    role: 'guru',
                    classroom_id: null,
                });
            },
        });
    };

    // Reset password
    const handleResetPw = () => {
        if (!showResetPw || processing || isUserAdmin(showResetPw)) return;
        router.put(route('admin.users.resetPassword', { user: showResetPw.id }), { new_password: newPassword }, {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => { setShowResetPw(null); setNewPassword('password'); },
        });
    };

    // Delete user
    const handleDelete = () => {
        if (!showDelete || processing || isUserAdmin(showDelete)) return;
        router.delete(route('admin.users.destroy', { user: showDelete.id }), {
            preserveScroll: true,
            onStart: () => setProcessing(true),
            onFinish: () => setProcessing(false),
            onSuccess: () => setShowDelete(null),
        });
    };

    return (
        <AuthenticatedLayout header="Kelola Pengguna" activeSubRole="admin">
            <Head title="Kelola Pengguna - Administrator" />

            <div className="p-5 lg:p-8 space-y-6">
                {Object.keys(errors ?? {}).length > 0 && (
                    <div className="px-5 py-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1 animate-fade-in">
                        {Object.values(errors).map((err, i) => (
                            <p key={i} className="text-sm font-semibold">{String(err)}</p>
                        ))}
                    </div>
                )}

                {/* ===== HEADER ===== */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-2xl bg-white border border-gray-100 shadow-sm">
                    <div className="flex items-center gap-4">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-rose-50 border border-rose-200 shadow-sm shrink-0">
                            <svg className="w-6 h-6 text-blue-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}><path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" /></svg>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-gray-800">Kelola Pengguna</h1>
                            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">
                                Daftar dan pengaturan akun pengguna sistem.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <button
                            type="button"
                            onClick={exportUsersCSV}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-blue-800 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition-all shadow-xs"
                        >
                            Unduh CSV
                        </button>
                        <button
                            type="button"
                            onClick={() => setShowCreate(true)}
                            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-all shadow-sm hover:shadow-md"
                            style={{ background: 'linear-gradient(135deg, #4f46e5, #4338ca)' }}
                        >
                            <span className="text-lg">+</span> Tambah Pengguna
                        </button>
                    </div>
                </div>

                {/* ===== FILTER BAR ===== */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 p-5 rounded-2xl bg-white border border-gray-100 shadow-sm">
                    <div className="relative flex-1">
                        <input
                            type="text"
                            placeholder="Cari nama, email, NIP, atau kode guru..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && applyFilter(search)}
                            className="w-full text-sm pl-9 pr-3 py-2.5 rounded-xl border border-gray-300 bg-white shadow-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 transition-all outline-none"
                        />
                        <svg className="w-4 h-4 text-gray-400 absolute left-3 top-3 pointer-events-none" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35m0 0A7.5 7.5 0 105.65 5.65a7.5 7.5 0 0010.6 10.6z" /></svg>
                    </div>
                    <select
                        value={roleFilter}
                        onChange={(e) => { setRoleFilter(e.target.value); applyFilter(search, e.target.value); }}
                        className="text-sm rounded-xl border border-gray-300 bg-white shadow-xs focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 py-2.5 px-3 transition-all outline-none"
                    >
                        <option value="">Semua Role / Jabatan</option>
                        <option value="admin">Administrator</option>
                        <option value="guru">Guru (Mapel)</option>
                        <option value="wali_kelas">Wali Kelas</option>
                        <option value="guru_piket">Guru Piket</option>
                        <option value="struktural">Struktural</option>
                        <option value="siswa">Siswa</option>
                        <option value="sekretaris">Sekretaris Kelas</option>
                    </select>
                    <div className="text-xs text-gray-500 font-medium self-center shrink-0">
                        {filteredUsers.length} pengguna
                    </div>
                </div>

                {/* ===== USER TABLE ===== */}
                <div className="rounded-2xl bg-white overflow-hidden border border-gray-200 shadow-sm">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 text-[11px] font-bold uppercase tracking-wider text-gray-500">
                                    <th className="py-3.5 px-4 w-12 text-center">No</th>
                                    <th className="py-3.5 px-4">Nama</th>
                                    <th className="py-3.5 px-4">Email</th>
                                    <th className="py-3.5 px-4">NIP / Kode</th>
                                    <th className="py-3.5 px-4 text-center">Role / Jabatan</th>
                                    <th className="py-3.5 px-4 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {filteredUsers.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-12 text-center text-gray-400 text-sm">
                                            Tidak ada pengguna ditemukan.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredUsers.map((user, idx) => (
                                        <tr key={user.id} className="group hover:bg-gray-50/80 transition-colors">
                                            <td className="py-3 px-4 text-center text-gray-400 group-hover:text-gray-700 font-medium text-xs">{idx + 1}</td>
                                            <td className="py-3 px-4">
                                                <div className="flex items-center gap-1.5 font-semibold text-gray-800 group-hover:text-gray-950">
                                                    {user.name}
                                                    {isUserAdmin(user) && (
                                                        <span
                                                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 shadow-2xs"
                                                            title="Akun Administrator Utama"
                                                        >
                                                            Sistem
                                                        </span>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="py-3 px-4 text-gray-600 group-hover:text-gray-800 text-xs font-medium">{user.email}</td>
                                            <td className="py-3 px-4 text-xs text-gray-500 group-hover:text-gray-800 font-mono">
                                                {(() => {
                                                    if (user.nip && user.code) {
                                                        return user.nip === user.code ? (
                                                            <span>{user.nip}</span>
                                                        ) : (
                                                            <span>{user.nip} • {user.code}</span>
                                                        );
                                                    }
                                                    return user.nip || user.code || <span className="text-gray-300">-</span>;
                                                })()}
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                {(() => {
                                                    const subRoles = user.sub_roles || [];
                                                    const badges = subRoles.length > 0 ? subRoles : [user.role || user.main_role || 'guru'];
                                                    const hasClass = user.homerooms && user.homerooms.length > 0;
                                                    return (
                                                        <div className="flex flex-col items-center justify-center gap-1">
                                                            <div className="flex flex-wrap items-center justify-center gap-1">
                                                                {badges.map((r) => (
                                                                    <RoleBadge key={r} role={r} />
                                                                ))}
                                                            </div>
                                                            {badges.includes('wali_kelas') && (
                                                                <span className="inline-flex items-center text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100/90 text-emerald-950 border border-emerald-300 font-mono shadow-2xs">
                                                                    {hasClass ? `Kelas ${user.homerooms!.join(', ')}` : 'Belum diatur'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    );
                                                })()}
                                            </td>
                                            <td className="py-3 px-4 text-center">
                                                {isUserAdmin(user) ? (
                                                    <span
                                                        className="action-badge-locked inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold cursor-not-allowed select-none shadow-xs border transition-all"
                                                        title="Akun administrator dilindungi dan tidak dapat diubah"
                                                    >
                                                        <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
                                                        <span>Terkunci</span>
                                                    </span>
                                                ) : (
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditRolesModal(user)}
                                                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 transition-all shadow-xs cursor-pointer"
                                                            title="Ubah Role / Jabatan"
                                                        >
                                                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
                                                            <span>Role</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                router.put(route('admin.users.toggleActive', { user: user.id }), {}, { preserveScroll: true });
                                                            }}
                                                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shadow-xs cursor-pointer ${
                                                                user.is_active
                                                                    ? 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                                                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                                            }`}
                                                            title={user.is_active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                                                        >
                                                            <span>{user.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                                                            <span>{user.is_active ? 'Nonaktifkan' : 'Aktifkan'}</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => { setShowResetPw(user); setNewPassword('password'); }}
                                                            className="action-btn-reset inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shadow-xs cursor-pointer"
                                                            title="Reset Password"
                                                        >
                                                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg>
                                                            <span>Reset</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowDelete(user)}
                                                            className="action-btn-delete inline-flex items-center justify-center w-8 h-8 rounded-xl text-xs font-semibold border transition-all shadow-xs cursor-pointer"
                                                            title="Hapus Pengguna"
                                                        >
                                                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>


            {/* ============================================================== */}
            {/* MODAL: TAMBAH PENGGUNA                                         */}
            {/* ============================================================== */}
            {showCreate && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreate(false)}>
                    <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Tambah Pengguna Baru</h3>
                                <p className="text-xs text-gray-500 mt-0.5">Satu-satunya cara membuat akun baru di sistem.</p>
                            </div>
                            <button type="button" onClick={() => setShowCreate(false)} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center font-bold text-sm">✕</button>
                        </div>

                        <form onSubmit={handleCreate} className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="sm:col-span-2">
                                    <label className={LABEL}>Nama Lengkap *</label>
                                    <input className={INPUT} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nama lengkap" required />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={LABEL}>Email *</label>
                                    <input type="email" className={INPUT} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@sekolah.test" required />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={LABEL}>Password *</label>
                                    <input type="text" className={INPUT} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Minimal 4 karakter" required minLength={4} />
                                </div>
                                <div>
                                    <label className={LABEL}>NIP</label>
                                    <input className={INPUT} value={form.nip} onChange={(e) => setForm({ ...form, nip: e.target.value })} placeholder="Opsional" />
                                </div>
                                <div>
                                    <label className={LABEL}>Kode Guru</label>
                                    <input className={INPUT} maxLength={10} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="Contoh: WK" />
                                </div>
                                <div className="sm:col-span-2">
                                    <label className={LABEL}>No. Telepon</label>
                                    <input className={INPUT} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Opsional" />
                                </div>
                            </div>

                            {/* Pilihan Role & Jabatan Akun */}
                            <div className="pt-3 border-t border-gray-100 space-y-3.5">
                                <div>
                                    <label htmlFor="user-role" className={LABEL}>Role / Jabatan Pengguna *</label>
                                    <select
                                        id="user-role"
                                        value={form.role}
                                        onChange={(e) => setForm({ ...form, role: e.target.value, classroom_id: null })}
                                        className={INPUT}
                                        required
                                    >
                                        <option value="guru">Guru (Guru Mata Pelajaran)</option>
                                        <option value="wali_kelas">Wali Kelas</option>
                                        <option value="guru_piket">Guru Piket</option>
                                        <option value="struktural">Struktural (Kepsek / Waka / BK)</option>
                                        <option value="siswa">Siswa</option>
                                        <option value="sekretaris">Sekretaris Kelas (Siswa)</option>
                                        <option value="admin">Administrator</option>
                                    </select>
                                    <p className="text-[11px] text-gray-500 mt-1">
                                        Data akun dan jabatan langsung disimpan sekaligus ke dalam tabel database.
                                    </p>
                                </div>

                                {/* Jika Wali Kelas dipilih: Pilih Kelas Binaan */}
                                {form.role === 'wali_kelas' && (
                                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                                        <label htmlFor="form-classroom-wali" className="block text-xs font-bold text-emerald-900">
                                            Tentukan Kelas Binaan *:
                                        </label>
                                        <select
                                            id="form-classroom-wali"
                                            value={form.classroom_id ?? ''}
                                            onChange={(e) => setForm({ ...form, classroom_id: e.target.value ? Number(e.target.value) : null })}
                                            className="w-full text-xs rounded-xl border border-emerald-300 bg-white px-3 py-2 text-emerald-950 font-medium outline-none focus:ring-2 focus:ring-emerald-200"
                                            required
                                        >
                                            <option value="">-- Pilih Kelas untuk Wali Kelas --</option>
                                            {classrooms.map((c) => (
                                                <option key={c.id} value={c.id}>
                                                    Kelas {c.name} {c.homeroom_teacher_name ? `(Menggantikan: ${c.homeroom_teacher_name})` : '(Tersedia)'}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {/* Jika Sekretaris Kelas dipilih: Pilih Kelas */}
                                {form.role === 'sekretaris' && (
                                    <div className="p-3.5 rounded-2xl bg-violet-50/70 border border-violet-200 space-y-1.5">
                                        <label htmlFor="form-classroom-sekre" className="block text-xs font-bold text-violet-900">
                                            Pilih Kelas Siswa *:
                                        </label>
                                        <select
                                            id="form-classroom-sekre"
                                            value={form.classroom_id ?? ''}
                                            onChange={(e) => setForm({ ...form, classroom_id: e.target.value ? Number(e.target.value) : null })}
                                            className="w-full text-xs rounded-xl border border-violet-300 bg-white px-3 py-2 text-violet-950 font-medium outline-none focus:ring-2 focus:ring-violet-200"
                                            required
                                        >
                                            <option value="">-- Pilih Kelas Siswa --</option>
                                            {classrooms.map((c) => (
                                                <option key={c.id} value={c.id}>Kelas {c.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}

                                {form.role === 'admin' && (
                                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                                        <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" /></svg>
                                        <span>Akun Administrator memiliki akses sistem penuh untuk mengelola aplikasi.</span>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 transition-colors">
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={processing || !form.name || !form.email || !form.password}
                                    className="px-6 py-2.5 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-50 shadow-sm"
                                    style={{ background: 'linear-gradient(135deg, #4f46e5, #4338ca)' }}
                                >
                                    {processing ? 'Menyimpan...' : 'Buat Pengguna'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL: UBAH ROLE / JABATAN PENGGUNA (ROLE BAWAAN)              */}
            {/* ============================================================== */}
            {showEditRoles && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowEditRoles(null)}>
                    <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100">
                            <div>
                                <h3 className="text-lg font-bold text-gray-800">Ubah Role Pengguna</h3>
                                <p className="text-xs text-gray-500 mt-0.5">{showEditRoles.name} ({showEditRoles.email})</p>
                            </div>
                            <button type="button" aria-label="Tutup modal ubah role" onClick={() => setShowEditRoles(null)} className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500 flex items-center justify-center font-bold text-sm cursor-pointer">✕</button>
                        </div>

                        <form onSubmit={handleSaveRoles} className="space-y-4">
                            <div>
                                <label htmlFor="edit-main-role" className={LABEL}>Peran Utama *</label>
                                <select
                                    id="edit-main-role"
                                    value={editRoleForm.main_role}
                                    onChange={(e) => setEditRoleForm({
                                        main_role: e.target.value as 'guru' | 'siswa',
                                        sub_roles: [],
                                        classroom_id: null,
                                    })}
                                    className={INPUT}
                                >
                                    <option value="guru">Guru</option>
                                    <option value="siswa">Siswa</option>
                                </select>
                            </div>

                            <div className="space-y-2">
                                <span className={LABEL}>Sub-Role / Jabatan</span>
                                <div className="space-y-2">
                                    {(editRoleForm.main_role === 'guru'
                                        ? [
                                            { name: 'guru_mapel', label: 'Guru Mapel' },
                                            { name: 'wali_kelas', label: 'Wali Kelas' },
                                            { name: 'guru_piket', label: 'Guru Piket' },
                                            { name: 'struktural', label: 'Struktural (Kepsek / Waka / BK)' },
                                        ]
                                        : [
                                            { name: 'sekretaris', label: 'Sekretaris Kelas' },
                                        ]
                                    ).map((opt) => (
                                        <label key={opt.name} className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 hover:bg-gray-50 cursor-pointer text-xs font-semibold text-gray-800">
                                            <input
                                                type="checkbox"
                                                checked={editRoleForm.sub_roles.includes(opt.name)}
                                                onChange={() => toggleEditSubRole(opt.name)}
                                                className="w-4 h-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                            />
                                            <span>{opt.label}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            {(editRoleForm.sub_roles.includes('wali_kelas') || editRoleForm.sub_roles.includes('sekretaris')) && (
                                <div>
                                    <label htmlFor="edit-role-classroom" className={LABEL}>
                                        {editRoleForm.sub_roles.includes('wali_kelas') ? 'Kelas Binaan Wali Kelas' : 'Kelas Sekretaris'}
                                    </label>
                                    <select
                                        id="edit-role-classroom"
                                        value={editRoleForm.classroom_id ?? ''}
                                        onChange={(e) => setEditRoleForm({
                                            ...editRoleForm,
                                            classroom_id: e.target.value ? Number(e.target.value) : null,
                                        })}
                                        className={INPUT}
                                    >
                                        <option value="">-- Pilih Kelas --</option>
                                        {classrooms.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                Kelas {c.name} {c.homeroom_teacher_name ? `(Wali: ${c.homeroom_teacher_name})` : ''}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}

                            <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                                <button type="button" onClick={() => setShowEditRoles(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 cursor-pointer">Batal</button>
                                <button type="submit" disabled={processing} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 cursor-pointer">
                                    {processing ? 'Menyimpan...' : 'Simpan Role'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL: RESET PASSWORD                                          */}
            {/* ============================================================== */}
            {showResetPw && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowResetPw(null)}>
                    <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
                        <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700" aria-hidden="true"><svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 5.25a3 3 0 013 3m3 0a6 6 0 01-7.029 5.912c-.563-.097-1.159.026-1.563.43L10.5 17.25H8.25v2.25H6v2.25H2.25v-2.818c0-.597.237-1.17.659-1.591l6.499-6.499c.404-.404.527-1 .43-1.563A6 6 0 1121.75 8.25z" /></svg></div>
                        <h3 className="text-lg font-bold text-gray-800">Reset Password</h3>
                        <p className="text-xs text-gray-500">
                            Reset password untuk <span className="font-semibold text-gray-800">{showResetPw.name}</span> ({showResetPw.email})
                        </p>
                        <div>
                            <label className={LABEL}>Password Baru</label>
                            <input
                                type="text"
                                className={INPUT}
                                value={newPassword}
                                onChange={(e) => setNewPassword(e.target.value)}
                                placeholder="Password baru"
                            />
                            <p className="text-[10px] text-gray-400 mt-1">Default: "password". Pengguna dapat mengubahnya setelah login.</p>
                        </div>
                        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                            <button type="button" onClick={() => setShowResetPw(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                            <button type="button" onClick={handleResetPw} disabled={processing || !newPassword} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-50">
                                {processing ? 'Mereset...' : 'Reset Password'}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ============================================================== */}
            {/* MODAL: HAPUS PENGGUNA                                          */}
            {/* ============================================================== */}
            {showDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm" onClick={() => setShowDelete(null)}>
                    <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4" onClick={(e) => e.stopPropagation()}>
                        <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600" aria-hidden="true"><svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></div>
                        <h3 className="text-lg font-bold text-gray-800">Hapus Pengguna?</h3>
                        <p className="text-xs text-gray-500">
                            Akun <span className="font-semibold text-gray-800">{showDelete.name}</span> ({showDelete.email}) akan dihapus permanen. Semua data terkait pengguna ini juga akan dihapus.
                        </p>
                        <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                            <button type="button" onClick={() => setShowDelete(null)} className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200">Batal</button>
                            <button type="button" onClick={handleDelete} disabled={processing} className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50">
                                {processing ? 'Menghapus...' : 'Ya, Hapus'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AuthenticatedLayout>
    );
}
