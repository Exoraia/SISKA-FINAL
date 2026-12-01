import GuestLayout from '@/Layouts/GuestLayout';
import { Head, Link } from '@inertiajs/react';

export default function ForgotPassword() {
    return (
        <GuestLayout>
            <Head title="Lupa Kata Sandi" />

            <div className="space-y-4">
                <h1 className="text-lg font-bold text-gray-900">
                    Lupa Kata Sandi?
                </h1>
                <p className="text-sm text-gray-600 leading-relaxed">
                    Pengaturan ulang (reset) kata sandi pada Portal Sekolah dikelola secara terpusat demi keamanan akun.
                </p>
                <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 text-xs text-blue-900 leading-relaxed">
                    Silakan hubungi <strong>Administrator Sekolah</strong> untuk melakukan reset kata sandi melalui menu <strong>Kelola Pengguna</strong>. Setelah di-reset, Anda dapat langsung masuk kembali menggunakan kata sandi baru yang diberikan.
                </div>

                <div className="pt-2 flex items-center justify-end">
                    <Link
                        href={route('login')}
                        className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                    >
                        Kembali ke Halaman Login
                    </Link>
                </div>
            </div>
        </GuestLayout>
    );
}
