import { Head, Link, usePage } from '@inertiajs/react';

export default function Maintenance() {
    const { school, auth } = usePage().props as any;

    return (
        <div
            className="flex min-h-screen flex-col items-center justify-center px-6 text-center"
            style={{ backgroundColor: '#faf6f0', fontFamily: "'Inter', system-ui, sans-serif" }}
        >
            <Head title="Sistem Sedang Dalam Perbaikan" />
            <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white p-9 shadow-lg">
                <img src={school?.logo_url ?? '/images/fav.ico'} alt="Logo" className="mx-auto mb-5 h-20 w-20 object-contain" />
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                    <svg className="w-7 h-7" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11.42 15.17L17.25 21A2.652 2.652 0 0021 17.25l-5.877-5.877M11.42 15.17l2.496-3.03c.317-.384.74-.626 1.208-.766M11.42 15.17l-4.655 5.653a2.548 2.548 0 11-3.586-3.586l6.837-5.63m5.108-.233c.55-.164 1.163-.188 1.743-.14a4.5 4.5 0 004.486-6.336l-3.276 3.277a3.004 3.004 0 01-2.25-2.25l3.276-3.276a4.5 4.5 0 00-6.336 4.486c.091 1.076-.071 2.264-.904 2.95l-.102.085m-1.745 1.437L5.909 7.5H4.5L2.25 3.75l1.5-1.5L7.5 4.5v1.409l4.26 4.26m-1.745 1.437l1.745-1.437m6.615 8.206L15.75 15.75M4.867 19.125h.008v.008h-.008v-.008z" />
                    </svg>
                </div>
                <h1 className="text-xl font-black text-[#1a365d]">Sistem Sedang Dalam Perbaikan</h1>
                <p className="mt-2 text-sm text-gray-500">
                    Portal sedang dalam pemeliharaan. Silakan coba lagi beberapa saat lagi. Terima kasih atas pengertiannya.
                </p>
                {auth?.user ? (
                    <Link
                        href={route('logout')}
                        method="post"
                        as="button"
                        className="mt-6 inline-block cursor-pointer rounded-xl bg-[#1a365d] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                    >
                        Keluar &amp; Ganti Akun Administrator
                    </Link>
                ) : (
                    <Link href="/login" className="mt-6 inline-block text-xs font-semibold text-[#1a365d] underline">
                        Login Administrator
                    </Link>
                )}
            </div>
            <p className="mt-6 text-xs text-gray-400">{school?.name}</p>
        </div>
    );
}
