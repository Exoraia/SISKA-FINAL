import ApplicationLogo from '@/Components/ApplicationLogo';
import LoginCarousel from '@/Components/LoginCarousel';
import { Link, usePage } from '@inertiajs/react';
import { PropsWithChildren } from 'react';

export default function Guest({ children }: PropsWithChildren) {
    const { school } = usePage().props as any;
    return (
        <div
            className="relative flex min-h-screen overflow-hidden"
            style={{
                fontFamily: "'Inter', system-ui, sans-serif",
                backgroundColor: '#faf6f0',
            }}
        >
            {/* ===== ATAS KIRI: Judul Halaman ===== */}
            <div className="absolute top-6 left-6 sm:top-8 sm:left-10 lg:top-10 lg:left-14 z-20">
                <h1
                    className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight select-none"
                    style={{ color: '#1a365d' }}
                >
                    Login
                </h1>
            </div>

            {/* ===== KIRI: Form ===== */}
            <div className="relative z-10 flex w-full lg:w-[45%] flex-col items-center justify-center px-6 py-10 sm:px-12">
                <div
                    className="w-full max-w-md overflow-hidden bg-white p-7 sm:p-9 rounded-2xl border border-gray-100"
                    style={{
                        boxShadow:
                            '0 12px 40px -6px rgba(26, 54, 93, 0.08), 0 4px 16px rgba(0, 0, 0, 0.04)',
                    }}
                >
                    {/* Logo & Header */}
                    <div className="flex flex-col items-center text-center mb-6">
                        <Link href="/" className="group flex flex-col items-center">
                            <div
                                className="w-20 h-20 rounded-full flex items-center justify-center mb-3.5 overflow-hidden transition-transform duration-200 group-hover:scale-105"
                                style={{
                                    background: 'linear-gradient(135deg, #e8f0fe 0%, #d0e3ff 100%)',
                                    border: '3px solid rgba(26, 54, 93, 0.12)',
                                    boxShadow: '0 6px 18px rgba(26, 54, 93, 0.1)',
                                }}
                            >
                                <ApplicationLogo className={school?.has_logo ? 'w-full h-full object-cover' : 'w-12 h-12 object-contain'} />
                            </div>
                            <h1
                                className="text-xl sm:text-2xl font-black tracking-tight"
                                style={{ color: '#1a365d' }}
                            >
                                PORTAL SEKOLAH
                            </h1>
                            <p
                                className="text-xs sm:text-sm font-medium mt-1"
                                style={{ color: '#64748b' }}
                            >
                                {school?.name}
                            </p>
                        </Link>
                    </div>

                    {/* Form Content */}
                    {children}
                </div>

                <p className="mt-6 text-xs text-center text-gray-400">
                    &copy; {new Date().getFullYear()} Portal Sekolah • {school?.name}
                </p>
            </div>

            {/* ===== KANAN: Bentuk miring (hanya tampil di layar besar) ===== */}
            {/* Kemiringan lebih curam: atas mulai di 76%, bawah menjangkau ke 24% */}
            <div
                className="absolute inset-0 hidden lg:block"
                style={{
                    background: 'linear-gradient(160deg, #1a365d 0%, #12264a 100%)',
                    clipPath: 'polygon(76% 0, 100% 0, 100% 100%, 24% 100%)',
                }}
            />

            {/* Carousel di area kanan yang terlihat */}
            <div className="absolute inset-y-0 right-0 hidden lg:flex w-[42%] items-center justify-center pr-10 pl-6 py-10">
                <div className="w-full max-w-md">
                    <LoginCarousel />
                </div>
            </div>

            {/* ===== Ayat Alkitab (Bawah Tengah Halaman) ===== */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30 text-center w-full max-w-lg px-4 pointer-events-none">
                <p className="text-xs sm:text-sm italic text-white/95 leading-relaxed font-serif drop-shadow-sm">
                    "Takut akan TUHAN adalah permulaan pengetahuan, tetapi orang bodoh menghina hikmat dan didikan."
                </p>
                <p className="mt-1 text-xs font-semibold text-white/85 tracking-wider drop-shadow-sm">
                    - Amsal 1:7 -
                </p>
            </div>
        </div>
    );
}
