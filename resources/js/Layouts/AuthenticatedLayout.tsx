import { adminNavConfig, getSubRoleConfig, type SubRoleNavConfig } from '@/config/navigation';
import { Link, router, usePage } from '@inertiajs/react';
import { PropsWithChildren, ReactNode, useState, useEffect } from 'react';

// ──────────────────────── SVG Icons ────────────────────────



function UsersIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
    );
}

function TeacherIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4.26 10.147a60.436 60.436 0 00-.491 6.347A48.627 48.627 0 0112 20.904a48.627 48.627 0 018.232-4.41 60.46 60.46 0 00-.491-6.347m-15.482 0a50.57 50.57 0 00-2.658-.813A59.905 59.905 0 0112 3.493a59.902 59.902 0 0110.399 5.84c-.896.248-1.783.52-2.658.814m-15.482 0A50.697 50.697 0 0112 13.489a50.702 50.702 0 017.74-3.342M6.75 15a.75.75 0 100-1.5.75.75 0 000 1.5zm0 0v-3.675A55.378 55.378 0 0112 8.443m-5.25 6.557q0 .17.016.34" />
        </svg>
    );
}

function RoleIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
        </svg>
    );
}

function PeriodIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );
}

function MasterDataIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125m16.5 5.625c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125" />
        </svg>
    );
}

function AuditIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m5.231 13.481L15 17.25m-4.5-15H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9zm3.75 11.625a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
        </svg>
    );
}


function BookOpenIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
        </svg>
    );
}

function ClockIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
    );
}

function ClipboardIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.75}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25zM6.75 12h.008v.008H6.75V12zm0 3h.008v.008H6.75V15zm0 3h.008v.008H6.75V18z" />
        </svg>
    );
}

function getSubRoleSvgIcon(roleName: string, className = 'w-5 h-5') {
    switch (roleName) {
        case 'wali_kelas':
            return <UsersIcon className={className} />;
        case 'guru_mapel':
            return <BookOpenIcon className={className} />;
        case 'guru_piket':
            return <ClockIcon className={className} />;
        case 'sekretaris':
            return <ClipboardIcon className={className} />;
        default:
            return <RoleIcon className={className} />;
    }
}

function ChevronIcon({ open, className = 'w-4 h-4' }: { open: boolean; className?: string }) {
    return (
        <svg
            className={`${className} transition-transform duration-200 ${open ? 'rotate-90' : ''}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}
        >
            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
        </svg>
    );
}

function MenuIcon({ className = 'w-6 h-6' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
        </svg>
    );
}

function CloseIcon({ className = 'w-6 h-6' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
    );
}

function CalendarIcon({ className = 'w-5 h-5', style }: { className?: string; style?: React.CSSProperties }) {
    return (
        <svg className={className} style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
        </svg>
    );
}

function SearchIcon({ className = 'w-5 h-5', style }: { className?: string; style?: React.CSSProperties }) {
    return (
        <svg className={className} style={style} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
        </svg>
    );
}

function HelpIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
        </svg>
    );
}

function LogoutIcon({ className = 'w-5 h-5' }: { className?: string }) {
    return (
        <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
        </svg>
    );
}

// ──────────────────────── Main Layout ────────────────────────

export default function Authenticated({
    header,
    children,
    activeSubRole,
    onSubRoleChange,
}: PropsWithChildren<{
    header?: ReactNode;
    activeSubRole?: string | null;
    onSubRoleChange?: (role: string | null) => void;
}>) {
    const { auth, school, activePeriod, flash } = usePage().props as any;
    const user = auth.user;
    const roleData = user.role_data;

    const [selectedSubRole, setSelectedSubRole] = useState<string | null>(activeSubRole || null);
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Pop-up global indikasi penyimpanan data berhasil / gagal untuk seluruh pengguna
    const [savePopup, setSavePopup] = useState<{
        id: string;
        type: 'success' | 'error';
        title: string;
        message: string;
    } | null>(null);

    // Get the nav configs for this user's sub-roles
    const userSubRoleConfigs: SubRoleNavConfig[] = roleData.sub
        .map((s: string) => getSubRoleConfig(s, roleData))
        .filter((c: SubRoleNavConfig | null): c is SubRoleNavConfig => Boolean(c));

    // For admin, use adminNavConfig
    const isAdmin = roleData.main === 'admin';

    useEffect(() => {
        if (activeSubRole !== undefined) {
            setSelectedSubRole(activeSubRole);
        }
    }, [activeSubRole]);

    // Pantau flash.success & flash.error dari seluruh controller backend
    useEffect(() => {
        if (flash?.success) {
            setSavePopup({
                id: flash.id || `success_${Date.now()}`,
                type: 'success',
                title: 'Penyimpanan Data Berhasil',
                message: String(flash.success),
            });
        } else if (flash?.error) {
            setSavePopup({
                id: flash.id || `error_${Date.now()}`,
                type: 'error',
                title: 'Penyimpanan Gagal',
                message: String(flash.error),
            });
        }
    }, [flash?.id, flash?.success, flash?.error]);

    // Pantau event penyimpanan dari sisi klien (misal pengaturan tampilan)
    useEffect(() => {
        const handleClientPopup = (e: any) => {
            if (e.detail?.message) {
                const isErr = e.detail.type === 'error';
                setSavePopup({
                    id: `client_${Date.now()}`,
                    type: isErr ? 'error' : 'success',
                    title: e.detail.title || (isErr ? 'Penyimpanan Gagal' : 'Penyimpanan Data Berhasil'),
                    message: String(e.detail.message),
                });
            }
        };
        window.addEventListener('portal-save-popup', handleClientPopup);
        return () => window.removeEventListener('portal-save-popup', handleClientPopup);
    }, []);

    // Tutup otomatis pop-up setelah 5 detik atau saat menekan Escape
    useEffect(() => {
        if (!savePopup) return;
        const timer = window.setTimeout(() => {
            setSavePopup(null);
        }, 5000);

        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSavePopup(null);
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener('keydown', handleKey);
        };
    }, [savePopup]);

    // Get current date formatted in Indonesian
    const todayFormatted = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    // Tahun ajaran & semester aktif dari menu Pengaturan
    const academicYear = activePeriod?.year ? activePeriod.year.replace('/', ' / ') : 'Belum diatur';
    const semester = activePeriod?.semester ?? '-';

    return (
        <div
            className="min-h-screen flex transition-colors duration-300"
            style={{
                background: 'var(--color-surface, #f5f2eb)',
                fontFamily: "'Inter', system-ui, sans-serif",
            }}
        >
            {/* ===== MOBILE OVERLAY ===== */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-40 lg:hidden"
                    style={{ backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
                    onClick={() => setSidebarOpen(false)}
                />
            )}

            {/* ===== SIDEBAR ===== */}
            <aside
                className={`
                    fixed inset-y-0 left-0 z-50 flex flex-col items-center
                    transform transition-transform duration-300 ease-in-out
                    lg:translate-x-0 lg:sticky lg:top-0 lg:h-screen lg:self-start lg:z-auto
                    ${sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}
                `}
                style={{
                    width: '84px',
                    minWidth: '84px',
                    background: 'var(--color-surface-sidebar, #142847)',
                    borderRight: '1px solid rgba(255, 255, 255, 0.08)',
                }}
            >
                {/* School Logo & Brand - Simple & Slim */}
                <div className="flex flex-col items-center pt-5 pb-3 px-1 w-full border-b border-white/10">
                    <Link
                        href={route('dashboard')}
                        onClick={() => {
                            setSelectedSubRole(null);
                            onSubRoleChange?.(null);
                        }}
                        title={school?.name ?? 'Portal Sekolah'}
                        className="group flex flex-col items-center text-center transition-transform duration-200 hover:scale-105"
                    >
                        <div className="w-11 h-11 rounded-full p-1 bg-white/10 border border-white/20 flex items-center justify-center overflow-hidden">
                            <img
                                src={school?.logo_url ?? '/images/fav.ico'}
                                alt="Logo Sekolah"
                                className={school?.has_logo ? 'w-full h-full object-cover' : 'w-7 h-7 object-contain'}
                            />
                        </div>
                        <span className="text-[10px] font-bold text-white/90 mt-1.5 tracking-wider uppercase">
                            PORTAL
                        </span>
                    </Link>

                    {/* Close button for mobile */}
                    <button
                        onClick={() => setSidebarOpen(false)}
                        className="lg:hidden mt-2 p-1 rounded-lg text-white/60 hover:text-white hover:bg-white/10"
                        title="Tutup Menu"
                    >
                        <CloseIcon className="w-5 h-5" />
                    </button>
                </div>

                {/* Navigation Links (Slim - Icon on top, Text below) */}
                <nav className="flex-1 overflow-y-auto w-full px-1.5 py-2.5 space-y-1.5 flex flex-col items-center">
                    {/* Admin menus */}
                    {isAdmin && [
                        { label: 'Master', href: '/admin/master', routeName: 'admin.master', icon: MasterDataIcon, fullLabel: 'Data Master' },
                        { label: 'User', href: '/admin/users', routeName: 'admin.users', icon: UsersIcon, fullLabel: 'Kelola User' },
                        { label: 'Guru', href: '/admin/guru', routeName: 'admin.guru', icon: TeacherIcon, fullLabel: 'Kelola Guru' },
                        { label: 'Audit', href: '/admin/audit', routeName: 'admin.audit', icon: AuditIcon, fullLabel: 'Riwayat Audit' },
                    ].map((item) => {
                        const isCurrent = window.location.pathname === item.href;
                        return (
                            <Link
                                key={item.routeName}
                                href={item.href}
                                prefetch="hover"
                                title={item.fullLabel}
                                className={`group flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all duration-150 text-center w-full ${
                                    isCurrent
                                        ? 'bg-white/20 text-white font-semibold ring-1 ring-white/25 shadow-sm'
                                        : 'text-white/70 hover:text-white hover:bg-white/10 font-normal'
                                }`}
                            >
                                <item.icon className="w-5 h-5 transition-transform duration-150 group-hover:scale-110" />
                                <span className="text-[10px] mt-1 leading-tight tracking-tight">
                                    {item.label}
                                </span>
                            </Link>
                        );
                    })}

                    {/* Non-admin Sub-roles */}
                    {!isAdmin && userSubRoleConfigs.map((config) => {
                        const isWaliKelas = config.name === 'wali_kelas';
                        const isGuruMapel = config.name === 'guru_mapel';
                        const isGuruPiket = config.name === 'guru_piket';
                        const isActive = isWaliKelas
                            ? window.location.pathname.startsWith('/guru/wali-kelas')
                            : isGuruMapel
                            ? window.location.pathname.startsWith('/guru/mapel')
                            : isGuruPiket
                            ? window.location.pathname.startsWith('/guru/piket')
                            : selectedSubRole === config.name;
                        const shortName = isWaliKelas
                            ? 'Wali Kelas'
                            : isGuruMapel
                            ? 'Mapel'
                            : isGuruPiket
                            ? 'Piket'
                            : config.displayName;

                        const directHref = isWaliKelas
                            ? '/guru/wali-kelas/siswa'
                            : isGuruMapel
                            ? '/guru/mapel/nilai'
                            : isGuruPiket
                            ? '/guru/piket/keterlambatan'
                            : null;

                        if (directHref) {
                            return (
                                <Link
                                    key={config.name}
                                    href={directHref}
                                    prefetch="hover"
                                    onClick={() => setSidebarOpen(false)}
                                    title={config.displayName}
                                    className={`cursor-pointer group flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all duration-150 text-center w-full ${
                                        isActive
                                            ? 'bg-white/20 text-white font-semibold ring-1 ring-white/25 shadow-sm'
                                            : 'text-white/70 hover:text-white hover:bg-white/10 font-normal'
                                    }`}
                                >
                                    <div className="transition-transform duration-150 group-hover:scale-110">
                                        {getSubRoleSvgIcon(config.name, 'w-5 h-5')}
                                    </div>
                                    <span className="text-[10px] mt-1 leading-tight tracking-tight">
                                        {shortName}
                                    </span>
                                </Link>
                            );
                        }

                        return (
                            <button
                                key={config.name}
                                type="button"
                                onClick={() => {
                                    if (onSubRoleChange) {
                                        const nextRole = isActive ? null : config.name;
                                        setSelectedSubRole(nextRole);
                                        onSubRoleChange(nextRole);
                                        return;
                                    }
                                    router.visit(route('dashboard'), { data: { peran: config.name } });
                                }}
                                title={config.displayName}
                                className={`cursor-pointer group flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-all duration-150 text-center w-full ${
                                    isActive
                                        ? 'bg-white/20 text-white font-semibold ring-1 ring-white/25 shadow-sm'
                                        : 'text-white/70 hover:text-white hover:bg-white/10 font-normal'
                                }`}
                            >
                                <div className="transition-transform duration-150 group-hover:scale-110">
                                    {getSubRoleSvgIcon(config.name, 'w-5 h-5')}
                                </div>
                                <span className="text-[10px] mt-1 leading-tight tracking-tight">
                                    {shortName}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                {/* Bottom info & Logout */}
                <div className="flex flex-col items-center w-full pt-2 pb-3 px-1 border-t border-white/10">
                    {/* Tahun Ajaran */}
                    <div
                        className="flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-white/60 hover:text-white/90 transition-colors cursor-default text-center w-full mb-1"
                        title={`Tahun Ajaran: ${academicYear} • Semester: ${semester}`}
                    >
                        <CalendarIcon className="w-4 h-4 mb-0.5" />
                        <span className="text-[9.5px] font-semibold leading-tight">
                            {activePeriod?.year ? activePeriod.year.split('/')[0]?.trim().slice(-2) + '/' + activePeriod.year.split('/')[1]?.trim().slice(-2) : 'TA'}
                        </span>
                    </div>

                    {/* Logout */}
                    <Link
                        href={route('logout')}
                        method="post"
                        as="button"
                        title="Keluar dari akun"
                        className="group flex flex-col items-center justify-center py-2 px-1 rounded-xl text-white/60 hover:text-red-300 hover:bg-white/10 transition-all duration-150 text-center w-full"
                    >
                        <LogoutIcon className="w-5 h-5 transition-transform duration-150 group-hover:scale-110" />
                        <span className="text-[10px] mt-1 leading-tight tracking-tight">
                            Keluar
                        </span>
                    </Link>
                </div>
            </aside>


            {/* ===== MAIN AREA ===== */}
            <div className="flex-1 flex flex-col min-w-0">
                {/* ===== TOP BAR ===== */}
                <header
                    className="sticky top-0 z-30 transition-colors duration-200"
                    style={{
                        background: 'var(--color-surface-topbar, linear-gradient(135deg, #1e3a5f 0%, #2b547e 100%))',
                        boxShadow: '0 2px 12px rgba(15, 23, 42, 0.14)',
                        borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
                    }}
                >
                    <div className="flex items-center h-20 px-5 lg:px-8">
                        {/* Mobile hamburger */}
                        <button
                            type="button"
                            aria-label="Buka Menu Navigasi"
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden mr-4 p-2 rounded-lg transition-colors"
                            style={{ color: 'rgba(255,255,255,0.8)' }}
                            onMouseEnter={(e) => {
                                e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.1)';
                            }}
                            onMouseLeave={(e) => {
                                e.currentTarget.style.backgroundColor = 'transparent';
                            }}
                        >
                            <MenuIcon className="w-5 h-5" />
                        </button>

                        {/* Page title, quick return & date */}
                        <div className="flex-1 flex items-center gap-3 min-w-0">
                            {typeof window !== 'undefined' && window.location.pathname !== '/dashboard' && (
                                <Link
                                    href={route('dashboard')}
                                    title="Kembali ke Menu Utama Beranda"
                                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white border border-white/30 bg-white/15 hover:bg-white/25 transition-colors shrink-0"
                                >
                                    <span>←</span>
                                    <span className="hidden sm:inline">Beranda</span>
                                </Link>
                            )}
                            <div className="min-w-0">
                                <h2 className="text-white font-bold text-lg truncate">
                                    {header ? (
                                        typeof header === 'string' ? header : 'Portal Sekolah'
                                    ) : (
                                        'Beranda Portal Sekolah'
                                    )}
                                </h2>
                                <p className="text-xs truncate" style={{ color: 'rgba(255,255,255,0.75)' }}>
                                    {todayFormatted}
                                </p>
                            </div>
                        </div>

                        {/* Right Area: User Profile */}
                        <div className="flex items-center gap-2.5 sm:gap-4 flex-shrink-0 ml-4">
                            {/* Separator Divider */}
                            <div className="h-7 w-px bg-white/20 hidden sm:block flex-shrink-0" />

                            {/* User avatar & profile badge */}
                            <div className="flex items-center gap-3 flex-shrink-0">
                                <div className="text-right hidden sm:block">
                                    <p className="text-white text-xs font-semibold leading-tight">
                                        {user.name}
                                    </p>
                                    <p className="text-[11px] text-white/70 capitalize leading-tight">
                                        {roleData?.main_display ?? user.role}
                                    </p>
                                </div>
                                <div
                                    className="w-11 h-11 rounded-full flex items-center justify-center text-sm font-bold overflow-hidden border-2 border-white/40 shadow-sm flex-shrink-0"
                                    style={{
                                        background: 'linear-gradient(135deg, #fbbf24, #f59e0b)',
                                        color: '#1a365d',
                                    }}
                                >
                                    {user.avatar_url ? (
                                        <img src={user.avatar_url} alt={user.name} className="w-full h-full object-cover" />
                                    ) : (
                                        user.name.charAt(0).toUpperCase()
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                {/* ===== MAIN CONTENT ===== */}
                <main className="flex-1 overflow-y-auto">
                    {savePopup && (
                        <div className="sticky top-4 z-40 px-5 lg:px-8 pt-5 pointer-events-none">
                            <div
                                role="status"
                                aria-live="polite"
                                className="pointer-events-auto flex items-center justify-between gap-3 px-5 py-4 rounded-2xl shadow-sm transition-all animate-fade-in-up"
                                style={{
                                    backgroundColor: savePopup.type === 'success' ? '#ecfdf5' : '#fff1f2',
                                    border: savePopup.type === 'success' ? '1.5px solid #6ee7b7' : '1.5px solid #fda4af',
                                    color: savePopup.type === 'success' ? '#065f46' : '#9f1239',
                                }}
                            >
                                <div className="flex items-center gap-3 min-w-0">
                                    <span className="flex items-center justify-center shrink-0" aria-hidden="true">
                                        {savePopup.type === 'success' ? (
                                            <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        ) : (
                                            <svg className="w-5 h-5 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                                            </svg>
                                        )}
                                    </span>
                                    <p className="text-sm font-semibold leading-snug break-words">
                                        {savePopup.message}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Tutup pesan"
                                    onClick={() => setSavePopup(null)}
                                    className="text-xl leading-none px-2 py-0.5 rounded-lg opacity-75 hover:opacity-100 transition-opacity cursor-pointer shrink-0"
                                    style={{
                                        color: savePopup.type === 'success' ? '#047857' : '#be123c',
                                    }}
                                    title="Tutup (X)"
                                >
                                    ×
                                </button>
                            </div>
                        </div>
                    )}
                    {children}
                </main>

                {/* ===== FOOTER ===== */}
                <footer
                    className="px-6 py-4 transition-colors duration-200"
                    style={{
                        borderTop: '1px solid rgba(0,0,0,0.05)',
                    }}
                >
                    <p className="text-xs text-center" style={{ color: '#475569' }}>
                        © {new Date().getFullYear()} {school?.name || 'SMA Kristen Immanuel'} • Portal Sekolah
                    </p>
                </footer>
            </div>
        </div>
    );
}
