import React, {createContext, ReactNode, useCallback, useContext, useEffect, useState} from 'react';
import {Alert, ScrollView, View} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Markdown from 'react-native-markdown-display';
import {useTranslation} from 'react-i18next';
import {ThemedText} from '@/components/ThemedText';
import {AppButton, IconCircle, Sheet, useColors} from '@/components/ui/kit';
import {useColorScheme} from '@/hooks/useColorScheme';
import {getChatMarkdownStyles} from '@/utils/helper';
import {radius} from '@/utils/styles';
import {AppRelease, checkForUpdate, downloadAndInstall, installedBuild, installedVersion} from '@/utils/updates';

const SKIPPED_KEY = '@zk_update_skipped_build';

type UpdateContextType = {
    /** Manual check from Settings: always shows a result. */
    checkNow: () => Promise<void>;
    checking: boolean;
};

const UpdateContext = createContext<UpdateContextType | undefined>(undefined);

export function UpdateProvider({children}: { children: ReactNode }) {
    const {c} = useColors();
    const {t} = useTranslation();
    const colorScheme = useColorScheme() ?? 'light';
    const [release, setRelease] = useState<AppRelease | null>(null);
    const [checking, setChecking] = useState(false);
    const [progress, setProgress] = useState<number | null>(null);
    const [error, setError] = useState('');

    // Once per launch: offer a newer build unless the user said "Later" to that exact build
    useEffect(() => {
        (async () => {
            try {
                const found = await checkForUpdate();
                if (!found) return;
                const skipped = Number(await AsyncStorage.getItem(SKIPPED_KEY));
                if (skipped !== found.build) setRelease(found);
            } catch {
                // offline or GitHub rate limit: try again next launch
            }
        })();
    }, []);

    const checkNow = useCallback(async () => {
        setChecking(true);
        try {
            const found = await checkForUpdate();
            if (found) setRelease(found);
            else Alert.alert(t('updates.upToDate'), t('updates.upToDateBody', {version: installedVersion(), build: installedBuild()}));
        } catch {
            Alert.alert(t('updates.checkFailed'), t('auth.genericError'));
        } finally {
            setChecking(false);
        }
    }, [t]);

    const later = async () => {
        if (release) await AsyncStorage.setItem(SKIPPED_KEY, String(release.build));
        setRelease(null);
        setError('');
    };

    const install = async () => {
        if (!release) return;
        setError('');
        setProgress(0);
        try {
            await downloadAndInstall(release, setProgress);
        } catch {
            setError(t('updates.downloadFailed'));
        } finally {
            setProgress(null);
        }
    };

    const sizeMb = release?.apkSize ? (release.apkSize / 1024 / 1024).toFixed(1) : null;
    const downloading = progress !== null;

    return (
        <UpdateContext.Provider value={{checkNow, checking}}>
            {children}
            <Sheet visible={release !== null} onClose={downloading ? () => {} : later} title={t('updates.title')}>
                {release && (
                    <>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12}}>
                            <IconCircle name="rocket-outline" size={48}/>
                            <View style={{flex: 1}}>
                                <ThemedText style={{fontSize: 16, fontWeight: '700', color: c.text}}>
                                    {t('updates.newVersion', {version: release.version, build: release.build})}
                                </ThemedText>
                                <ThemedText style={{fontSize: 13, color: c.textSecondary}}>
                                    {t('updates.current', {version: installedVersion(), build: installedBuild()})}{sizeMb ? ` · ${sizeMb} MB` : ''}
                                </ThemedText>
                            </View>
                        </View>
                        <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 6}}>{t('updates.whatsNew')}</ThemedText>
                        <ScrollView style={{maxHeight: 260, backgroundColor: c.surfaceVariant, borderRadius: radius.md, paddingHorizontal: 12, marginBottom: 14}}>
                            <Markdown style={getChatMarkdownStyles(colorScheme, false)}>{release.notes || t('updates.noNotes')}</Markdown>
                        </ScrollView>
                        {downloading && (
                            <View style={{marginBottom: 12}}>
                                <View style={{height: 8, borderRadius: 4, backgroundColor: c.surfaceVariant, overflow: 'hidden'}}>
                                    <View style={{height: 8, width: `${Math.round((progress ?? 0) * 100)}%`, backgroundColor: c.primary}}/>
                                </View>
                                <ThemedText style={{fontSize: 13, color: c.textSecondary, marginTop: 4}}>
                                    {t('updates.downloading', {percent: Math.round((progress ?? 0) * 100)})}
                                </ThemedText>
                            </View>
                        )}
                        {error ? <ThemedText style={{fontSize: 13, color: c.error, marginBottom: 10}}>{error}</ThemedText> : null}
                        <AppButton label={t('updates.updateNow')} icon="download-outline" onPress={install} loading={downloading}/>
                        {!downloading && <AppButton label={t('updates.later')} variant="secondary" onPress={later} style={{marginTop: 10}}/>}
                    </>
                )}
            </Sheet>
        </UpdateContext.Provider>
    );
}

export function useUpdates() {
    const ctx = useContext(UpdateContext);
    if (!ctx) throw new Error('useUpdates must be used within an UpdateProvider');
    return ctx;
}
