import React, {createContext, ReactNode, useCallback, useContext, useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import {fetchMe, fetchUsage, LocationBody, loginApi, SignupBody, signupApi, updateMeApi, Usage, User} from '@/hooks/useApi';
import {guestLimitFrom, setSession} from '@/utils/session';
import {generateUUID} from '@/utils/uuid';
import {clearRecentScans} from '@/utils/storage';

// shortcut: token sits in AsyncStorage, not the keychain; move to expo-secure-store with the next APK build
const KEYS = {token: '@zk_token', user: '@zk_user', guestId: '@zk_guest_id', guestChosen: '@zk_guest_chosen'};

type AuthContextType = {
    ready: boolean;
    user: User | null;
    isGuest: boolean;
    /** True once the person picked "continue as guest" or logged in; the auth screen is skipped after that. */
    hasChosen: boolean;
    usage: Usage['usage'];
    limitKind: 'scan' | 'chat' | null;
    /** identifier = email or phone number; phoneCountry is used when it is a phone number. */
    login: (identifier: string, phoneCountry: string, password: string) => Promise<void>;
    /** Creates the account and emails a verification link; no session until the email is verified. */
    signup: (body: SignupBody) => Promise<string>;
    logout: () => Promise<void>;
    continueAsGuest: () => Promise<void>;
    updateProfile: (body: Partial<LocationBody> & { name?: string }) => Promise<void>;
    refreshUsage: () => Promise<void>;
    showLimit: (kind: 'scan' | 'chat' | null) => void;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({children}: { children: ReactNode }) {
    const [ready, setReady] = useState(false);
    const [token, setToken] = useState<string | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [guestId, setGuestId] = useState<string | null>(null);
    const [hasChosen, setHasChosen] = useState(false);
    const [usage, setUsage] = useState<Usage['usage']>(null);
    const [limitKind, setLimitKind] = useState<'scan' | 'chat' | null>(null);

    const applySession = useCallback(async (nextToken: string | null, nextUser: User | null) => {
        setToken(nextToken);
        setUser(nextUser);
        setSession({token: nextToken, guestId});
        if (nextToken && nextUser) {
            await AsyncStorage.multiSet([[KEYS.token, nextToken], [KEYS.user, JSON.stringify(nextUser)], [KEYS.guestChosen, 'true']]);
            setHasChosen(true);
        } else {
            await AsyncStorage.multiRemove([KEYS.token, KEYS.user]);
        }
    }, [guestId]);

    const logout = useCallback(async () => {
        await applySession(null, null);
        // Local scans belong to the account that made them
        await clearRecentScans().catch(() => {});
        setHasChosen(false);
        await AsyncStorage.removeItem(KEYS.guestChosen);
    }, [applySession]);

    const refreshUsage = useCallback(async () => {
        try {
            setUsage((await fetchUsage()).usage);
        } catch {
            // offline or backend down: keep the last known numbers
        }
    }, []);

    // Load the saved session once
    useEffect(() => {
        (async () => {
            try {
                const [[, savedToken], [, savedUser], [, savedGuest], [, chosen]] =
                    await AsyncStorage.multiGet([KEYS.token, KEYS.user, KEYS.guestId, KEYS.guestChosen]);
                let gid = savedGuest;
                if (!gid) {
                    gid = generateUUID();
                    await AsyncStorage.setItem(KEYS.guestId, gid);
                }
                setGuestId(gid);
                setSession({token: savedToken, guestId: gid});
                setToken(savedToken);
                setUser(savedUser ? JSON.parse(savedUser) : null);
                setHasChosen(chosen === 'true' || Boolean(savedToken));
            } finally {
                setReady(true);
            }
        })();
    }, []);

    // Refresh profile / usage after load and whenever the identity changes
    useEffect(() => {
        if (!ready) return;
        if (token) {
            fetchMe().then(u => {
                setUser(u);
                void AsyncStorage.setItem(KEYS.user, JSON.stringify(u));
            }).catch(() => {});
            setUsage(null);
        } else {
            void refreshUsage();
        }
    }, [ready, token, refreshUsage]);

    // Expired session -> log out; guest limit -> show the sign-up prompt
    useEffect(() => {
        const id = axios.interceptors.response.use(undefined, (error) => {
            if (error?.response?.status === 401 && token && error.config?.headers?.Authorization) {
                void logout();
            }
            const limit = guestLimitFrom(error);
            if (limit) {
                setLimitKind(limit.kind);
                void refreshUsage();
            }
            return Promise.reject(error);
        });
        return () => axios.interceptors.response.eject(id);
    }, [token, logout, refreshUsage]);

    const value: AuthContextType = {
        ready,
        user,
        isGuest: !token,
        hasChosen,
        usage,
        limitKind,
        login: async (identifier, phoneCountry, password) => {
            const res = await loginApi({identifier, phone_country: phoneCountry, password});
            await applySession(res.token, res.user);
            setLimitKind(null);
        },
        signup: async (body) => (await signupApi(body)).email,
        logout,
        continueAsGuest: async () => {
            setHasChosen(true);
            await AsyncStorage.setItem(KEYS.guestChosen, 'true');
        },
        updateProfile: async (body) => {
            const u = await updateMeApi(body);
            setUser(u);
            await AsyncStorage.setItem(KEYS.user, JSON.stringify(u));
        },
        refreshUsage,
        showLimit: setLimitKind,
    };

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
    return ctx;
}
