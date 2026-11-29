import {Platform} from 'react-native';
import * as FileSystem from 'expo-file-system';

// Loaded lazily: dev clients built before these native modules were added would crash on import
const application = (): typeof import('expo-application') | null => {
    try { return require('expo-application'); } catch { return null; }
};

/** Public repo whose GitHub Releases carry the CI-built APKs (tag: v<version>-build.<versionCode>). */
const RELEASES_URL = 'https://api.github.com/repos/ABDULAHAD118/Zabaan-E-Kissan-App/releases/latest';

export type AppRelease = {
    version: string;     // "1.0.1"
    build: number;       // Android versionCode, e.g. 142
    notes: string;       // changelog (markdown)
    apkUrl: string;
    apkSize: number;
    publishedAt: string;
};

/** Android versionCode of the installed app (0 when unknown, e.g. on web). */
export const installedBuild = () => Number(application()?.nativeBuildVersion) || 0;
export const installedVersion = () => application()?.nativeApplicationVersion ?? '';

/** Parse "v1.0.1-build.142" -> {version: "1.0.1", build: 142}. */
export const parseTag = (tag: string) => {
    const m = /^v?(\d+(?:\.\d+)*)-build\.(\d+)$/.exec(tag.trim());
    return m ? {version: m[1], build: Number(m[2])} : null;
};

export async function fetchLatestRelease(): Promise<AppRelease | null> {
    const res = await fetch(RELEASES_URL, {headers: {Accept: 'application/vnd.github+json'}});
    if (!res.ok) throw new Error(`GitHub releases: ${res.status}`);
    const data = await res.json();
    const parsed = parseTag(data.tag_name ?? '');
    const apk = (data.assets ?? []).find((a: any) => String(a.name).endsWith('.apk'));
    if (!parsed || !apk) return null;
    return {
        ...parsed,
        notes: data.body ?? '',
        apkUrl: apk.browser_download_url,
        apkSize: apk.size ?? 0,
        publishedAt: data.published_at ?? '',
    };
}

/** The newer release, or null when up to date / not checkable (web, iOS, dev builds). */
export async function checkForUpdate(): Promise<AppRelease | null> {
    if (Platform.OS !== 'android' || __DEV__) return null;
    const latest = await fetchLatestRelease();
    return latest && latest.build > installedBuild() ? latest : null;
}

/** Download the APK (progress 0..1) and hand it to Android's package installer. */
export async function downloadAndInstall(release: AppRelease, onProgress: (p: number) => void): Promise<void> {
    const target = `${FileSystem.cacheDirectory}zabaan-e-kissan-${release.build}.apk`;
    const existing = await FileSystem.getInfoAsync(target);
    if (!existing.exists || (release.apkSize && existing.size !== release.apkSize)) {
        const task = FileSystem.createDownloadResumable(release.apkUrl, target, {}, ({totalBytesWritten, totalBytesExpectedToWrite}) => {
            const total = totalBytesExpectedToWrite > 0 ? totalBytesExpectedToWrite : release.apkSize;
            if (total) onProgress(Math.min(1, totalBytesWritten / total));
        });
        const result = await task.downloadAsync();
        if (!result || result.status !== 200) throw new Error(`Download failed (${result?.status ?? 'no response'})`);
    }
    onProgress(1);
    const contentUri = await FileSystem.getContentUriAsync(target);
    const IntentLauncher: typeof import('expo-intent-launcher') = require('expo-intent-launcher');
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION, so the installer can read our cached file
        type: 'application/vnd.android.package-archive',
    });
}
