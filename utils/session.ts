import axios from 'axios';

/**
 * Current identity for API calls. AuthProvider keeps this in sync; useApi reads it for the
 * WebSocket URL (axios gets it through default headers).
 */
let token: string | null = null;
let guestId: string | null = null;

export const getSession = () => ({token, guestId});

export const setSession = (next: { token: string | null; guestId: string | null }) => {
    token = next.token;
    guestId = next.guestId;
    if (token) {
        axios.defaults.headers.common.Authorization = `Bearer ${token}`;
        delete axios.defaults.headers.common['X-Guest-Id'];
    } else {
        delete axios.defaults.headers.common.Authorization;
        if (guestId) axios.defaults.headers.common['X-Guest-Id'] = guestId;
    }
};

/** Query string the chat WebSocket uses to identify the caller. */
export const socketAuthQuery = () =>
    token ? `token=${encodeURIComponent(token)}` : `guest_id=${encodeURIComponent(guestId ?? '')}`;

export type GuestLimitDetail = { code: 'guest_limit'; kind: 'scan' | 'chat'; limit: number; message: string };

/** Pull the guest-limit detail out of an axios error, if that is what it is. */
export const guestLimitFrom = (error: any): GuestLimitDetail | null => {
    const detail = error?.response?.data?.detail;
    return error?.response?.status === 403 && detail?.code === 'guest_limit' ? detail : null;
};

/** Login refused because the email isn't verified yet -> the email to show / resend to. */
export const unverifiedEmailFrom = (error: any): string | null => {
    const detail = error?.response?.data?.detail;
    return error?.response?.status === 403 && detail?.code === 'email_unverified' ? detail.email ?? '' : null;
};

/** Human message from a FastAPI error ({detail: string}) or a network failure. */
export const apiErrorMessage = (error: any, fallback: string): string => {
    const detail = error?.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (typeof detail?.message === 'string') return detail.message;
    if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, '');
    return fallback;
};
