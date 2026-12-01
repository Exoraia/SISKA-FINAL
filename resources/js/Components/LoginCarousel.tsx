import { useEffect, useState } from 'react';

interface CarouselSlide {
    title: string;
    date: string;
    gradient: string;
}

// TODO: Ganti dengan data kegiatan/pencapaian sekolah yang sebenarnya
// (tambahkan properti `image` bila foto sudah tersedia).
const slides: CarouselSlide[] = [
    {
        title: 'Judul Kegiatan atau Pencapaian Sekolah 1',
        date: '1 Januari 2026',
        gradient: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)',
    },
    {
        title: 'Judul Kegiatan atau Pencapaian Sekolah 2',
        date: '2 Januari 2026',
        gradient: 'linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)',
    },
    {
        title: 'Judul Kegiatan atau Pencapaian Sekolah 3',
        date: '3 Januari 2026',
        gradient: 'linear-gradient(135deg, #10b981 0%, #047857 100%)',
    },
    {
        title: 'Judul Kegiatan atau Pencapaian Sekolah 4',
        date: '4 Januari 2026',
        gradient: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
    },
];

const AUTOPLAY_INTERVAL = 3000;

export default function LoginCarousel() {
    const [active, setActive] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (paused) return;

        const timer = setInterval(() => {
            setActive((current) => (current + 1) % slides.length);
        }, AUTOPLAY_INTERVAL);

        return () => clearInterval(timer);
    }, [paused, active]);

    return (
        <div
            className="w-full max-w-xl"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            {/* Kartu carousel */}
            <div
                className="relative w-full overflow-hidden rounded-3xl"
                style={{
                    aspectRatio: '4 / 3',
                    boxShadow: '0 20px 50px rgba(0, 0, 0, 0.35)',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                }}
            >
                {slides.map((slide, index) => (
                    <div
                        key={index}
                        className="absolute inset-0 flex flex-col items-center justify-center transition-opacity duration-700 ease-in-out"
                        style={{
                            background: slide.gradient,
                            opacity: index === active ? 1 : 0,
                        }}
                        aria-hidden={index !== active}
                    >
                        <svg className="w-16 h-16 text-white/80 mb-3" aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909m-18 3.75h16.5a1.5 1.5 0 001.5-1.5V6a1.5 1.5 0 00-1.5-1.5H3.75A1.5 1.5 0 002.25 6v12a1.5 1.5 0 001.5 1.5zm10.5-11.25h.008v.008h-.008V8.25zm.375 0a.375.375 0 11-.75 0 .375.375 0 01.75 0z" />
                        </svg>
                        <span
                            className="text-xs font-semibold uppercase tracking-widest"
                            style={{ color: 'rgba(255,255,255,0.75)' }}
                        >
                            Placeholder Foto Kegiatan
                        </span>
                    </div>
                ))}
            </div>

            {/* Heading kegiatan & tanggal */}
            <div className="mt-6 text-center">
                <div className="grid">
                    {slides.map((slide, index) => (
                        <div
                            key={index}
                            className="col-start-1 row-start-1 transition-all duration-700 ease-in-out"
                            style={{
                                opacity: index === active ? 1 : 0,
                                transform: index === active ? 'translateY(0)' : 'translateY(8px)',
                            }}
                            aria-hidden={index !== active}
                        >
                            <h2 className="text-xl font-bold text-white leading-snug">{slide.title}</h2>
                            <p className="mt-1.5 text-sm" style={{ color: 'rgba(255,255,255,0.65)' }}>
                                {slide.date}
                            </p>
                        </div>
                    ))}
                </div>

                {/* Indikator */}
                <div className="mt-5 flex items-center justify-center gap-2">
                    {slides.map((_, index) => (
                        <button
                            key={index}
                            type="button"
                            onClick={() => setActive(index)}
                            aria-label={`Tampilkan slide ${index + 1}`}
                            className="h-2 rounded-full transition-all duration-300"
                            style={{
                                width: index === active ? '28px' : '8px',
                                backgroundColor:
                                    index === active ? '#ffffff' : 'rgba(255,255,255,0.35)',
                            }}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}
