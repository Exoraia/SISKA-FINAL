import { usePage } from '@inertiajs/react';
import { ImgHTMLAttributes } from 'react';

/** Logo sekolah dinamis (diatur admin di menu Pengaturan). */
export default function ApplicationLogo(props: ImgHTMLAttributes<HTMLImageElement>) {
    const { school } = usePage().props as any;

    return (
        <img
            src={school?.logo_url ?? '/images/fav.ico'}
            alt={school?.name ? `Logo ${school.name}` : 'Logo Portal Sekolah'}
            {...props}
        />
    );
}
