export interface SubRoleDetail {
    name: string;
    display_name: string;
}

export interface RoleData {
    main: string | null;
    main_display: string | null;
    sub: string[];
    sub_details: SubRoleDetail[];
    all: string[];
    menus?: Record<string, { label: string; href: string; routeName: string; icon: string }[]>;
    classroom?: {
        id: number;
        name: string;
    } | null;
}

export interface User {
    id: number;
    name: string;
    email: string;
    email_verified_at?: string;
    nip?: string;
    nis?: string;
    phone?: string;
    parent_phone?: string;
    avatar?: string;
    avatar_url?: string;
    signature?: string;
    signature_url?: string;
    is_active: boolean;
    role_data: RoleData;
}

export type PageProps<
    T extends Record<string, unknown> = Record<string, unknown>,
> = T & {
    auth: {
        user: User;
    };
    school: {
        name: string;
        address: string;
        phone: string;
        email: string;
        logo_url: string;
        has_logo: boolean;
    };
    activePeriod: {
        year: string | null;
        semester: string | null;
    };
    flash: {
        success?: string | null;
        error?: string | null;
    };
};
