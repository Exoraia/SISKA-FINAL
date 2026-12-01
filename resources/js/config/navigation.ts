/**
 * Konfigurasi navigasi berdasarkan sub-role.
 * Menentukan menu apa saja yang muncul di top navbar (area kuning)
 * ketika sub-role tertentu dipilih di sidebar (area merah).
 */

export interface NavMenuItem {
    label: string;
    href: string;
    routeName: string;
    icon: string; // emoji icon for simplicity
}

export interface SubRoleNavConfig {
    name: string;
    displayName: string;
    icon: string;
    color: string; // tailwind color class
    menuItems: NavMenuItem[];
}

// Menu items per sub-role (MVP Fase 1: Fokus Absensi & Penilaian)
export const subRoleNavConfigs: Record<string, SubRoleNavConfig> = {
    wali_kelas: {
        name: 'wali_kelas',
        displayName: 'Wali Kelas',
        icon: '',
        color: 'emerald',
        menuItems: [
            { label: 'Rekap Kelas', href: '/guru/wali-kelas/siswa', routeName: 'guru.wali-kelas', icon: '' },
            { label: 'Surat Peringatan (SP)', href: '/guru/wali-kelas/surat-peringatan', routeName: 'guru.wali-kelas.surat-peringatan', icon: '' },
            { label: 'Rekap Terlambat', href: '/guru/piket/rekap', routeName: 'guru.piket.rekap', icon: '' },
        ],
    },
    struktural: {
        name: 'struktural',
        displayName: 'Struktural',
        icon: '',
        color: 'indigo',
        menuItems: [
            { label: 'Pantau Sikap & Poin', href: '/guru/struktural/rekap', routeName: 'guru.struktural.rekap', icon: '' },
            { label: 'Rekap Terlambat', href: '/guru/piket/rekap', routeName: 'guru.piket.rekap', icon: '' },
        ],
    },
    guru_mapel: {
        name: 'guru_mapel',
        displayName: 'Guru Mapel',
        icon: '',
        color: 'blue',
        menuItems: [
            { label: 'Input Nilai', href: '/guru/mapel/nilai', routeName: 'guru.mapel.nilai', icon: '' },
            { label: 'Catat Pelanggaran', href: '/guru/mapel/pelanggaran', routeName: 'guru.mapel.pelanggaran', icon: '' },
            { label: 'Rekap Terlambat', href: '/guru/piket/rekap', routeName: 'guru.piket.rekap', icon: '' },
        ],
    },
    guru_piket: {
        name: 'guru_piket',
        displayName: 'Guru Piket',
        icon: '',
        color: 'amber',
        menuItems: [
            { label: 'Catat Keterlambatan', href: '/guru/piket/keterlambatan', routeName: 'guru.piket.keterlambatan', icon: '' },
            { label: 'Rekap Terlambat', href: '/guru/piket/rekap', routeName: 'guru.piket.rekap', icon: '' },
        ],
    },
    sekretaris: {
        name: 'sekretaris',
        displayName: 'Sekretaris',
        icon: '',
        color: 'violet',
        menuItems: [
            { label: 'Input Absensi', href: '/siswa/sekretaris/absensi', routeName: 'siswa.sekretaris.absensi', icon: '' },
        ],
    },
};

// Menu untuk main role tanpa sub-role (admin)
export const adminNavConfig: SubRoleNavConfig = {
    name: 'admin',
    displayName: 'Administrator',
    icon: '',
    color: 'rose',
    menuItems: [
        { label: 'Data Master', href: '/admin/master', routeName: 'admin.master', icon: '' },
        { label: 'Kelola Pengguna', href: '/admin/users', routeName: 'admin.users', icon: '' },
        { label: 'Kelola Guru', href: '/admin/guru', routeName: 'admin.guru', icon: '' },
        { label: 'Audit Log', href: '/admin/audit', routeName: 'admin.audit', icon: '' },
    ],
};

/**
 * Config sub-role dinamis. Daftar menu diambil dari hak akses yang diatur admin
 * (role_data.menus). Role buatan admin yang tidak punya config statis memakai tampilan default.
 */
export function getSubRoleConfig(
    name: string,
    roleData: {
        menus?: Record<string, NavMenuItem[]>;
        sub_details?: { name: string; display_name: string }[];
    },
): SubRoleNavConfig | null {
    const base = subRoleNavConfigs[name];
    const detail = roleData.sub_details?.find((s) => s.name === name);
    const menus = roleData.menus?.[name];

    if (!base && !detail) return null;

    // Pastikan jika menus kosong/belum diset, otomatis fallback ke menu bawaan agar tidak kosong/putih
    const resolvedMenus = (menus && menus.length > 0) ? menus : (base?.menuItems ?? []);

    return {
        name,
        displayName: detail?.display_name ?? base?.displayName ?? name,
        icon: base?.icon ?? '',
        color: base?.color ?? 'blue',
        menuItems: resolvedMenus,
    };
}

// Dashboard items per main role
export const dashboardConfig: Record<string, { title: string; description: string }> = {
    admin: { title: 'Dashboard Administrator', description: 'Kelola pengguna, role, dan pengaturan sistem' },
    guru: { title: 'Dashboard Guru', description: 'Pilih peran di sidebar untuk memulai' },
    siswa: { title: 'Dashboard Siswa', description: 'Pilih peran di sidebar untuk memulai' },
};
