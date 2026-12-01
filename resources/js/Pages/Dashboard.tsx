import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import { getSubRoleConfig, adminNavConfig } from '@/config/navigation';

// Color utilities
const colorGradientMap: Record<string, string> = {
    emerald: 'linear-gradient(135deg, #10b981, #059669)',
    blue: 'linear-gradient(135deg, #3b82f6, #2563eb)',
    amber: 'linear-gradient(135deg, #f59e0b, #d97706)',
    violet: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
    rose: 'linear-gradient(135deg, #f43f5e, #e11d48)',
};

const colorLightBg: Record<string, string> = {
    emerald: '#ecfdf5',
    blue: '#eff6ff',
    amber: '#fffbeb',
    violet: '#f5f3ff',
    rose: '#fff1f2',
};

const colorText: Record<string, string> = {
    emerald: '#059669',
    blue: '#2563eb',
    amber: '#d97706',
    violet: '#7c3aed',
    rose: '#e11d48',
};

const colorBorder: Record<string, string> = {
    emerald: '#a7f3d0',
    blue: '#bfdbfe',
    amber: '#fde68a',
    violet: '#ddd6fe',
    rose: '#fecdd3',
};

// Metadata mapping for actions (description, colors, accents)
interface ActionMetaItem {
    desc: string;
    gradient: string;
    lightBg: string;
    textColor: string;
    borderColor: string;
    accentColor: string;
}

const actionMetaMap: Record<string, ActionMetaItem> = {
    'Rekap Kelas': {
        desc: 'Pantau rekapitulasi data kelas binaan: daftar siswa, kehadiran, penilaian sikap, dan laporan semester.',
        gradient: 'linear-gradient(135deg, #10b981, #059669)',
        lightBg: '#ecfdf5',
        textColor: '#059669',
        borderColor: '#a7f3d0',
        accentColor: '#10b981',
    },
    'Input Absensi': {
        desc: 'Catat dan kelola presensi harian siswa (hadir, sakit, izin, atau alpa) secara cepat dan akurat.',
        gradient: 'linear-gradient(135deg, #10b981, #059669)',
        lightBg: '#ecfdf5',
        textColor: '#059669',
        borderColor: '#a7f3d0',
        accentColor: '#10b981',
    },
    'Rekap Kehadiran': {
        desc: 'Pantau rekapitulasi data kehadiran siswa serta riwayat absensi kelas secara lengkap.',
        gradient: 'linear-gradient(135deg, #0f766e, #115e59)',
        lightBg: '#f0fdfa',
        textColor: '#0f766e',
        borderColor: '#99f6e4',
        accentColor: '#0d9488',
    },
    'Daftar Siswa': {
        desc: 'Kelola informasi profil, data induk, dan daftar lengkap siswa binaan kelas.',
        gradient: 'linear-gradient(135deg, #1d4ed8, #1e40af)',
        lightBg: '#eff6ff',
        textColor: '#1d4ed8',
        borderColor: '#bfdbfe',
        accentColor: '#2563eb',
    },
    'Penilaian Sikap': {
        desc: 'Input dan pantau evaluasi catatan perkembangan sikap serta karakter siswa.',
        gradient: 'linear-gradient(135deg, #b45309, #92400e)',
        lightBg: '#fffbeb',
        textColor: '#b45309',
        borderColor: '#fde68a',
        accentColor: '#d97706',
    },
    'Laporan Semester': {
        desc: 'Lihat ringkasan evaluasi hasil belajar, nilai rapor, dan laporan akhir semester.',
        gradient: 'linear-gradient(135deg, #1e3a5f, #142847)',
        lightBg: '#eef2f7',
        textColor: '#1e3a5f',
        borderColor: '#cbd5e1',
        accentColor: '#1e3a5f',
    },
    'Input Nilai': {
        desc: 'Kelola nilai tugas, ulangan harian, PTS, dan PAS siswa per mata pelajaran.',
        gradient: 'linear-gradient(135deg, #3b82f6, #1d4ed8)',
        lightBg: '#eff6ff',
        textColor: '#1d4ed8',
        borderColor: '#bfdbfe',
        accentColor: '#3b82f6',
    },
    'Catat Pelanggaran': {
        desc: 'Dokumentasikan catatan pelanggaran tata tertib siswa dan pengurangan 100 poin perilaku.',
        gradient: 'linear-gradient(135deg, #ef4444, #dc2626)',
        lightBg: '#fef2f2',
        textColor: '#dc2626',
        borderColor: '#fecaca',
        accentColor: '#ef4444',
    },
    'Pelanggaran': {
        desc: 'Dokumentasikan catatan pelanggaran tata tertib siswa dan pengurangan 100 poin perilaku.',
        gradient: 'linear-gradient(135deg, #ef4444, #dc2626)',
        lightBg: '#fef2f2',
        textColor: '#dc2626',
        borderColor: '#fecaca',
        accentColor: '#ef4444',
    },
    'Prestasi Siswa': {
        desc: 'Catat capaian prestasi akademik maupun non-akademik siswa yang membanggakan.',
        gradient: 'linear-gradient(135deg, #eab308, #ca8a04)',
        lightBg: '#fefce8',
        textColor: '#ca8a04',
        borderColor: '#fef08a',
        accentColor: '#eab308',
    },
    'Catat Keterlambatan': {
        desc: 'Input pencatatan keterlambatan siswa saat jam masuk pagi maupun setelah istirahat.',
        gradient: 'linear-gradient(135deg, #f97316, #ea580c)',
        lightBg: '#fff7ed',
        textColor: '#ea580c',
        borderColor: '#fed7aa',
        accentColor: '#f97316',
    },
    'Rekap Terlambat': {
        desc: 'Lihat rekapitulasi data dan frekuensi keterlambatan siswa per periode.',
        gradient: 'linear-gradient(135deg, #8b5cf6, #6d28d9)',
        lightBg: '#f5f3ff',
        textColor: '#6d28d9',
        borderColor: '#ddd6fe',
        accentColor: '#8b5cf6',
    },
    'Absensi Harian': {
        desc: 'Pantau rekapitulasi absensi harian umum untuk seluruh kelas pada hari berjalan.',
        gradient: 'linear-gradient(135deg, #14b8a6, #0d9488)',
        lightBg: '#f0fdfa',
        textColor: '#0d9488',
        borderColor: '#99f6e4',
        accentColor: '#14b8a6',
    },
    'Kelola Pengguna': {
        desc: 'Kelola akun guru, staf, siswa, serta hak akses pengguna di sistem portal.',
        gradient: 'linear-gradient(135deg, #3b82f6, #2563eb)',
        lightBg: '#eff6ff',
        textColor: '#2563eb',
        borderColor: '#bfdbfe',
        accentColor: '#3b82f6',
    },
    'Kelola Guru': {
        desc: 'Kelola penugasan mengajar mata pelajaran, penetapan wali kelas, dan petugas piket harian.',
        gradient: 'linear-gradient(135deg, #4f46e5, #4338ca)',
        lightBg: '#eef2ff',
        textColor: '#4338ca',
        borderColor: '#c7d2fe',
        accentColor: '#4f46e5',
    },
    'Data Master': {
        desc: 'Kelola basis data kelas, tahun ajaran, mata pelajaran, dan data acuan lainnya.',
        gradient: 'linear-gradient(135deg, #10b981, #059669)',
        lightBg: '#ecfdf5',
        textColor: '#059669',
        borderColor: '#a7f3d0',
        accentColor: '#10b981',
    },
    'Kelola Role': {
        desc: 'Atur peran pengguna, pembagian sub-role, dan hak akses modul di sistem.',
        gradient: 'linear-gradient(135deg, #8b5cf6, #7c3aed)',
        lightBg: '#f5f3ff',
        textColor: '#7c3aed',
        borderColor: '#ddd6fe',
        accentColor: '#8b5cf6',
    },
    'Periode Akademik': {
        desc: 'Atur tahun ajaran aktif, pergantian semester on-going, dan impor data periode.',
        gradient: 'linear-gradient(135deg, #f59e0b, #d97706)',
        lightBg: '#fffbeb',
        textColor: '#d97706',
        borderColor: '#fde68a',
        accentColor: '#f59e0b',
    },
    'Audit Log': {
        desc: 'Pantau jejak aktivitas, riwayat perubahan data krusial, dan log transaksi sistem.',
        gradient: 'linear-gradient(135deg, #64748b, #475569)',
        lightBg: '#f8fafc',
        textColor: '#475569',
        borderColor: '#e2e8f0',
        accentColor: '#64748b',
    },
};

export default function Dashboard() {
    const { props, url } = usePage();
    const user = props.auth.user;
    const secretaryStats = (props as any).secretaryStats as {
        classroom_name: string;
        total_students: number;
        sessions_count: number;
        hadir: number;
        sakit: number;
        izin: number;
        alpha: number;
    } | null;
    const waliKelasSpPending = (props as any).waliKelasSpPending as {
        classroom_id: number;
        classroom_name: string;
        total_sp_students: number;
        unresolved_count: number;
        students: {
            id: number;
            nis: string;
            name: string;
            points_left: number;
            sp_level: 1 | 2 | 3;
            sp_label: string;
        }[];
    } | null;
    const roleData = user.role_data;
    const isAdmin = roleData.main === 'admin';
    const isSekretaris = !isAdmin && Array.isArray(roleData?.sub) && roleData.sub.includes('sekretaris');
    const isWaliKelas = !isAdmin && Array.isArray(roleData?.sub) && roleData.sub.includes('wali_kelas');

    // Ruang Kerja peran bisa dibuka langsung lewat ?peran=sekretaris (mis. dari halaman Input Absensi)
    // Khusus peran wali_kelas, guru_mapel, & guru_piket langsung diarahkan ke halaman utama tanpa halaman perantara.
    const requestedPeran = new URLSearchParams(url.split('?')[1] ?? '').get('peran');
    const [currentSubRole, setCurrentSubRole] = useState<string | null>(() => {
        if (requestedPeran === 'wali_kelas' || requestedPeran === 'guru_mapel' || requestedPeran === 'guru_piket') return null;
        return requestedPeran && roleData.sub.includes(requestedPeran) ? requestedPeran : null;
    });

    useEffect(() => {
        if (requestedPeran === 'wali_kelas' && roleData.sub.includes('wali_kelas')) {
            router.visit('/guru/wali-kelas/siswa', { replace: true });
        } else if (requestedPeran === 'guru_mapel' && roleData.sub.includes('guru_mapel')) {
            router.visit('/guru/mapel/nilai', { replace: true });
        } else if (requestedPeran === 'guru_piket' && roleData.sub.includes('guru_piket')) {
            router.visit('/guru/piket/keterlambatan', { replace: true });
        }
    }, [requestedPeran, roleData.sub]);

    const classroomLabel = currentSubRole === 'guru_piket'
        ? null
        : (roleData?.classroom?.name ? `Kelas ${roleData.classroom.name}` : null);

    const configFor = (name: string | null) => (name ? getSubRoleConfig(name, roleData) : null);

    // Get distinct menu items for the current user
    const availableActions = (!isAdmin
        ? roleData.sub.flatMap((subRoleName: string) => {
            const config = configFor(subRoleName);
            return config ? config.menuItems : [];
        })
        : adminNavConfig.menuItems
    ).filter((item, index, self) => 
        index === self.findIndex((t) => t.href === item.href)
    );

    // Actions specific to the currently selected role
    const activeRoleActions = currentSubRole && configFor(currentSubRole)
        ? configFor(currentSubRole)!.menuItems
        : availableActions;

    return (
        <AuthenticatedLayout
            header={
                currentSubRole
                    ? (configFor(currentSubRole)?.displayName
                        ? `Ruang Kerja ${configFor(currentSubRole)!.displayName}`
                        : 'Ruang Kerja')
                    : 'Beranda Portal Sekolah'
            }
            activeSubRole={currentSubRole}
            onSubRoleChange={setCurrentSubRole}
        >
            <Head title={currentSubRole ? (configFor(currentSubRole)?.displayName || 'Ruang Kerja') : 'Dashboard'} />

            <div className="p-5 lg:p-8 space-y-6">
                {/* ============================================================== */}
                {/* 1. DASHBOARD VIEW (Hanya muncul saat di Dashboard / !currentSubRole) */}
                {/* ============================================================== */}
                {!currentSubRole && (
                    <>
                        {/* ===== WELCOME BANNER ===== */}
                        <div
                            id="welcome-banner-static"
                            className="welcome-banner-static relative overflow-hidden rounded-2xl animate-fade-in-up"
                            style={{
                                backgroundImage: 'url(/images/Sambutan-SISKA.png)',
                                backgroundSize: 'cover',
                                backgroundPosition: 'center left',
                                backgroundRepeat: 'no-repeat',
                                boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                            }}
                        >
                            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 py-6 px-8 lg:py-8 lg:px-10 pl-8 lg:pl-12 min-h-[220px]">
                                {/* Left: Text */}
                                <div className="flex-1 max-w-xl">
                                    {/* Status Peran Aktif */}
                                    <div className="inline-flex items-center gap-2 mb-3">
                                        <span
                                            className="px-3 py-1.5 rounded-full text-xs font-semibold tracking-wide"
                                            style={{
                                                backgroundColor: '#065f46',
                                                color: '#ffffff',
                                            }}
                                        >
                                            <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ backgroundColor: '#34d399' }} />
                                            {isAdmin
                                                ? 'Mode Administrator Sistem'
                                                : `Peran Aktif: ${user.name}${roleData?.classroom?.name ? ` (${roleData.classroom.name})` : ''}`}
                                        </span>
                                    </div>

                                    <h1
                                        className="banner-heading-black text-2xl lg:text-3xl font-bold mb-3"
                                        style={{ color: '#1a202c', lineHeight: 1.2 }}
                                    >
                                        Selamat datang di Portal Sekolah!
                                    </h1>
                                    <p className="banner-text-dark text-sm lg:text-base" style={{ color: '#4a5568', lineHeight: 1.6, maxWidth: '520px' }}>
                                        {isAdmin
                                            ? 'Kelola sistem Portal Sekolah dari dashboard administrator. Pantau dan kelola seluruh data sekolah.'
                                            : 'Pantau data siswa, presensi, penilaian mata pelajaran, dan laporan wali kelas dalam satu ruang kerja yang ringkas dan mudah dipahami.'
                                        }
                                    </p>
                                </div>

                                {/* Right: Illustration */}
                                <div className="hidden lg:flex items-center justify-center w-60 xl:w-72 flex-shrink-0 animate-float">
                                    <img
                                        src="/images/Ilustrasi-siswa.png"
                                        alt="Ilustrasi siswa dan guru di Portal Sekolah"
                                        width={288}
                                        height={180}
                                        fetchPriority="high"
                                        className="w-full h-auto max-h-[180px]"
                                        style={{
                                            filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.08))',
                                            objectFit: 'contain',
                                        }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* ===== STATISTIK PRESENSI HARI INI (Khusus Sekretaris Kelas) ===== */}
                        {isSekretaris && (
                            <div
                                className="rounded-2xl p-6 lg:p-7 bg-white animate-fade-in-up delay-150"
                                style={{
                                    border: '1px solid rgba(0,0,0,0.06)',
                                    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                                }}
                            >
                                {/* Widget Top Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-100">
                                    <div className="flex items-center gap-3.5">
                                        <div
                                            className="w-12 h-12 rounded-2xl flex items-center justify-center text-xl flex-shrink-0 shadow-sm"
                                            style={{
                                                backgroundColor: '#eff6ff',
                                                border: '1px solid #bfdbfe',
                                            }}
                                        >
                                            <svg className="w-5 h-5 text-blue-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" /></svg>
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-lg font-bold text-gray-800">
                                                    Statistik Presensi Kelas Hari Ini
                                                </h3>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} •{' '}
                                                {secretaryStats && secretaryStats.sessions_count > 0
                                                    ? `${secretaryStats.sessions_count} sesi absensi tercatat di Kelas ${secretaryStats.classroom_name}`
                                                    : 'Belum ada absensi hari ini'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Action */}
                                    <div className="flex items-center gap-3">
                                        <Link
                                            href={route('siswa.sekretaris.absensi')}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition-colors"
                                        >
                                            <span>Input Absensi</span>
                                            <svg className="w-3.5 h-3.5" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z" />
                                            </svg>
                                        </Link>
                                    </div>
                                </div>

                                {/* 4 Metric Cards */}
                                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 my-5">
                                    {/* Hadir */}
                                    <div
                                        className="p-4 rounded-xl transition-all duration-200 hover:shadow-sm"
                                        style={{
                                            backgroundColor: '#f0fdf4',
                                            border: '1px solid #bbf7d0',
                                        }}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wide">Hadir</span>
                                            <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-bold">✓</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl lg:text-3xl font-extrabold text-emerald-900">{secretaryStats?.hadir ?? 0}</span>
                                            <span className="text-xs text-emerald-700 font-medium">Siswa</span>
                                        </div>
                                    </div>

                                    {/* Sakit */}
                                    <div
                                        className="p-4 rounded-xl transition-all duration-200 hover:shadow-sm"
                                        style={{
                                            backgroundColor: '#fffbeb',
                                            border: '1px solid #fde68a',
                                        }}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-semibold text-amber-800 uppercase tracking-wide">Sakit</span>
                                            <span className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-extrabold">S</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl lg:text-3xl font-extrabold text-amber-900">{secretaryStats?.sakit ?? 0}</span>
                                            <span className="text-xs text-amber-700 font-medium">Siswa</span>
                                        </div>
                                    </div>

                                    {/* Izin */}
                                    <div
                                        className="p-4 rounded-xl transition-all duration-200 hover:shadow-sm"
                                        style={{
                                            backgroundColor: '#eff6ff',
                                            border: '1px solid #bfdbfe',
                                        }}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-semibold text-blue-800 uppercase tracking-wide">Izin</span>
                                            <span className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-extrabold">I</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl lg:text-3xl font-extrabold text-blue-900">{secretaryStats?.izin ?? 0}</span>
                                            <span className="text-xs text-blue-700 font-medium">Siswa</span>
                                        </div>
                                    </div>

                                    {/* Alpa */}
                                    <div
                                        className="p-4 rounded-xl transition-all duration-200 hover:shadow-sm"
                                        style={{
                                            backgroundColor: '#fff1f2',
                                            border: '1px solid #fecdd3',
                                        }}
                                    >
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-xs font-semibold text-rose-800 uppercase tracking-wide">Alpa</span>
                                            <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center text-sm font-bold">✕</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-2xl lg:text-3xl font-extrabold text-rose-900">{secretaryStats?.alpha ?? 0}</span>
                                            <span className="text-xs text-rose-700 font-medium">Siswa</span>
                                        </div>
                                    </div>
                                </div>

                                {/* Progress Bar & Class Total */}
                                <div className="pt-4 border-t border-gray-100">
                                    <div className="flex items-center justify-between text-xs mb-2">
                                        <span className="font-semibold text-gray-700">Total Siswa Aktif Kelas</span>
                                        <span className="font-bold text-gray-500">{secretaryStats?.total_students ?? 0} Siswa</span>
                                    </div>
                                    <div className="w-full h-3 bg-gray-100 rounded-full overflow-hidden flex">
                                        <div
                                            className="bg-emerald-500 h-full transition-all duration-500"
                                            style={{ width: `${secretaryStats && secretaryStats.total_students > 0 ? (secretaryStats.hadir / secretaryStats.total_students) * 100 : 0}%` }}
                                            title="Hadir"
                                        />
                                        <div
                                            className="bg-amber-400 h-full transition-all duration-500"
                                            style={{ width: `${secretaryStats && secretaryStats.total_students > 0 ? (secretaryStats.sakit / secretaryStats.total_students) * 100 : 0}%` }}
                                            title="Sakit"
                                        />
                                        <div
                                            className="bg-blue-400 h-full transition-all duration-500"
                                            style={{ width: `${secretaryStats && secretaryStats.total_students > 0 ? (secretaryStats.izin / secretaryStats.total_students) * 100 : 0}%` }}
                                            title="Izin"
                                        />
                                        <div
                                            className="bg-rose-500 h-full transition-all duration-500"
                                            style={{ width: `${secretaryStats && secretaryStats.total_students > 0 ? (secretaryStats.alpha / secretaryStats.total_students) * 100 : 0}%` }}
                                            title="Alpa"
                                        />
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Ringkasan Siswa SP Belum Teratasi (Khusus Wali Kelas) */}
                        {isWaliKelas && waliKelasSpPending && (
                            <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5 lg:p-6 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-base font-bold text-gray-800">
                                                Siswa dengan SP Belum Teratasi — Kelas {waliKelasSpPending.classroom_name}
                                            </h3>
                                            <span
                                                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                                                    waliKelasSpPending.unresolved_count > 0
                                                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                }`}
                                            >
                                                {waliKelasSpPending.unresolved_count > 0
                                                    ? `${waliKelasSpPending.unresolved_count} Belum Diproses`
                                                    : 'Semua SP Teratasi'}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Total siswa masuk kategori SP di kelas binaan: <b>{waliKelasSpPending.total_sp_students} siswa</b>. Siswa di bawah ini belum diunduh/dicetak surat peringatannya pada tingkat SP saat ini.
                                        </p>
                                    </div>
                                    <Link
                                        href="/guru/wali-kelas/surat-peringatan"
                                        className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
                                    >
                                        Kelola Surat Peringatan
                                    </Link>
                                </div>

                                {waliKelasSpPending.students.length === 0 ? (
                                    <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs font-semibold text-emerald-800">
                                        Tidak ada siswa dengan Surat Peringatan yang belum diproses di kelas ini.
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto rounded-xl border border-gray-200">
                                        <table className="min-w-full text-xs">
                                            <thead>
                                                <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-gray-200">
                                                    <th className="px-4 py-2.5 text-center w-12">No</th>
                                                    <th className="px-4 py-2.5 text-left">Siswa</th>
                                                    <th className="px-4 py-2.5 text-center">Sisa Poin</th>
                                                    <th className="px-4 py-2.5 text-center">Tingkat SP</th>
                                                    <th className="px-4 py-2.5 text-right">Aksi</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-100">
                                                {waliKelasSpPending.students.map((st, idx) => (
                                                    <tr key={st.id} className="hover:bg-rose-50/30 transition-colors">
                                                        <td className="px-4 py-2.5 text-center text-gray-400 font-medium">{idx + 1}.</td>
                                                        <td className="px-4 py-2.5">
                                                            <p className="font-bold text-gray-800">{st.name}</p>
                                                            <p className="text-[11px] text-gray-500">NIS: {st.nis}</p>
                                                        </td>
                                                        <td className="px-4 py-2.5 text-center font-bold text-rose-700 tabular-nums">
                                                            {st.points_left} / 100
                                                        </td>
                                                        <td className="px-4 py-2.5 text-center">
                                                            <span
                                                                className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${
                                                                    st.sp_level === 3
                                                                        ? 'bg-rose-100 text-rose-800 border-rose-300'
                                                                        : st.sp_level === 2
                                                                            ? 'bg-orange-100 text-orange-800 border-orange-300'
                                                                            : 'bg-amber-100 text-amber-800 border-amber-300'
                                                                }`}
                                                            >
                                                                {st.sp_label}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                                            <a
                                                                href={route('guru.wali-kelas.surat-peringatan.pdf', {
                                                                    classroom_id: waliKelasSpPending.classroom_id,
                                                                    student_id: st.id,
                                                                    sp_level: st.sp_level,
                                                                    print: 1,
                                                                })}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="inline-flex items-center px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors"
                                                            >
                                                                Unduh Word ({st.sp_label})
                                                            </a>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Menu & Layanan Utama */}
                        {availableActions.length > 0 && (
                            <div className="space-y-4">
                                <h3 className="text-base font-bold" style={{ color: '#1a202c' }}>
                                    Menu & Layanan
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {availableActions.map((item, index) => {
                                        const meta = actionMetaMap[item.label] || {
                                            desc: `Akses menu ${item.label} untuk mengelola data terkait.`,
                                            gradient: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                            lightBg: '#eff6ff',
                                            textColor: '#2563eb',
                                            borderColor: '#bfdbfe',
                                            accentColor: '#3b82f6',
                                        };

                                        return (
                                            <Link
                                                key={item.routeName}
                                                href={item.href}
                                                className="group relative flex flex-col justify-between p-6 lg:p-7 rounded-2xl bg-white transition-all duration-300 hover:-translate-y-1.5"
                                                style={{
                                                    border: '1px solid rgba(0,0,0,0.06)',
                                                    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                                                    animationDelay: `${(index + 2) * 100}ms`,
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.boxShadow = '0 12px 30px rgba(0,0,0,0.09)';
                                                    e.currentTarget.style.borderColor = meta.borderColor;
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.04)';
                                                    e.currentTarget.style.borderColor = 'rgba(0,0,0,0.06)';
                                                }}
                                            >
                                                <div>
                                                    {/* Icon container */}
                                                    <div
                                                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-5 transition-transform duration-300 group-hover:scale-110 shadow-sm"
                                                        style={{
                                                            background: meta.lightBg,
                                                            border: `1px solid ${meta.borderColor}`,
                                                        }}
                                                    >
                                                        <svg className="w-6 h-6" aria-hidden="true" style={{ color: meta.textColor }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                                                        </svg>
                                                    </div>

                                                    {/* Title */}
                                                    <h4
                                                        className="text-lg font-bold mb-2 transition-colors duration-200"
                                                        style={{ color: '#1a202c' }}
                                                    >
                                                        {item.label}
                                                    </h4>

                                                    {/* Description */}
                                                    <p className="text-sm text-gray-500 leading-relaxed mb-6">
                                                        {meta.desc}
                                                    </p>
                                                </div>

                                                {/* Footer Action */}
                                                <div className="flex items-center justify-between pt-4 mt-auto border-t border-gray-100">
                                                    <span
                                                        className="text-xs font-semibold uppercase tracking-wider transition-colors duration-200"
                                                        style={{ color: meta.textColor }}
                                                    >
                                                        Buka Layanan
                                                    </span>
                                                    <div
                                                        className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 group-hover:translate-x-1.5"
                                                        style={{
                                                            backgroundColor: meta.lightBg,
                                                            color: meta.textColor,
                                                        }}
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                                        </svg>
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </>
                )}

                {/* ============================================================== */}
                {/* 2. HALAMAN PERAN (SEKRETARIS) VIEW (Muncul saat memilih peran) */}
                {/* ============================================================== */}
                {currentSubRole && (
                    <div className="space-y-6 animate-fade-in-up">
                        {/* Header Ruang Kerja Peran */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-2xl bg-white border border-slate-200 shadow-sm">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl bg-blue-50 border border-blue-200 shadow-sm">
                                    <svg className="w-6 h-6 text-slate-700" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                                    </svg>
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-xl font-bold text-slate-900">
                                            Ruang Kerja {configFor(currentSubRole)?.displayName || 'Sekretaris'}
                                        </h2>
                                        {classroomLabel && (
                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200">
                                                {classroomLabel}
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-slate-600 mt-1">
                                        Kelola pencatatan dan rekapitulasi data akademik kelas binaan secara terpadu.
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setCurrentSubRole(null)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors self-start sm:self-auto"
                            >
                                <span>← Kembali ke Dashboard</span>
                            </button>
                        </div>

                        {/* Menu & Layanan (Grid Rasio 1:1:1) */}
                        {activeRoleActions.length > 0 && (
                            <div>
                                <h3 className="text-base font-bold mb-4" style={{ color: '#1a202c' }}>
                                    Menu & Layanan
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    {activeRoleActions.map((item, index) => {
                                        const meta = actionMetaMap[item.label] || {
                                            desc: `Akses menu ${item.label} untuk mengelola data terkait.`,
                                            gradient: 'linear-gradient(135deg, #3b82f6, #2563eb)',
                                            lightBg: '#eff6ff',
                                            textColor: '#2563eb',
                                            borderColor: '#bfdbfe',
                                            accentColor: '#3b82f6',
                                        };

                                        return (
                                            <Link
                                                key={item.routeName}
                                                href={item.href}
                                                className="group relative flex flex-col justify-between p-6 lg:p-7 rounded-2xl bg-white transition-all duration-300 hover:-translate-y-1.5"
                                                style={{
                                                    border: '1px solid rgba(0,0,0,0.06)',
                                                    boxShadow: '0 4px 20px rgba(0,0,0,0.04)',
                                                    animationDelay: `${(index + 2) * 100}ms`,
                                                }}
                                                onMouseEnter={(e) => {
                                                    e.currentTarget.style.boxShadow = '0 12px 30px rgba(0,0,0,0.09)';
                                                    e.currentTarget.style.borderColor = meta.borderColor;
                                                }}
                                                onMouseLeave={(e) => {
                                                    e.currentTarget.style.boxShadow = '0 4px 20px rgba(0,0,0,0.04)';
                                                    e.currentTarget.style.borderColor = 'rgba(0,0,0,0.06)';
                                                }}
                                            >
                                                <div>
                                                    {/* Icon container */}
                                                    <div
                                                        className="w-14 h-14 rounded-2xl flex items-center justify-center text-2xl mb-5 transition-transform duration-300 group-hover:scale-110 shadow-sm"
                                                        style={{
                                                            background: meta.lightBg,
                                                            border: `1px solid ${meta.borderColor}`,
                                                        }}
                                                    >
                                                        <svg className="w-6 h-6" aria-hidden="true" style={{ color: meta.textColor }} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
                                                        </svg>
                                                    </div>

                                                    {/* Title */}
                                                    <h4
                                                        className="text-lg font-bold mb-2 transition-colors duration-200"
                                                        style={{ color: '#1a202c' }}
                                                    >
                                                        {item.label}
                                                    </h4>

                                                    {/* Description */}
                                                    <p className="text-sm text-gray-500 leading-relaxed mb-6">
                                                        {meta.desc}
                                                    </p>
                                                </div>

                                                {/* Footer Action */}
                                                <div className="flex items-center justify-between pt-4 mt-auto border-t border-gray-100">
                                                    <span
                                                        className="text-xs font-semibold uppercase tracking-wider transition-colors duration-200"
                                                        style={{ color: meta.textColor }}
                                                    >
                                                        Buka Layanan
                                                    </span>
                                                    <div
                                                        className="w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300 group-hover:translate-x-1.5"
                                                        style={{
                                                            backgroundColor: meta.lightBg,
                                                            color: meta.textColor,
                                                        }}
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                                                            <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                                                        </svg>
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
