import React from 'react';
import {View} from 'react-native';
import {useRouter} from 'expo-router';
import {useTranslation} from 'react-i18next';
import {ThemedText} from '@/components/ThemedText';
import {AppButton, IconCircle, Sheet, useColors} from '@/components/ui/kit';
import {useAuth} from '@/providers/AuthProvider';

/** Shown when a guest hits the free scan / chat limit. */
export default function GuestLimitSheet() {
    const {c} = useColors();
    const {t} = useTranslation();
    const router = useRouter();
    const {limitKind, showLimit, usage} = useAuth();
    const limit = limitKind ? usage?.[limitKind]?.limit ?? (limitKind === 'scan' ? 3 : 10) : 0;

    return (
        <Sheet visible={Boolean(limitKind)} onClose={() => showLimit(null)}>
            <View style={{alignItems: 'center', paddingTop: 8}}>
                <IconCircle name="lock-open-outline" size={72} bg={c.warningSoft} color={c.onWarningSoft}/>
                <ThemedText style={{fontSize: 20, fontWeight: '700', color: c.text, marginTop: 16, textAlign: 'center'}}>
                    {limitKind === 'chat' ? t('auth.limitChatTitle', {limit}) : t('auth.limitScanTitle', {limit})}
                </ThemedText>
                <ThemedText style={{fontSize: 15, color: c.textSecondary, marginTop: 6, marginBottom: 20, textAlign: 'center'}}>
                    {t('auth.limitBody')}
                </ThemedText>
            </View>
            <AppButton label={t('auth.createAccount')} icon="person-add" onPress={() => {
                showLimit(null);
                router.push({pathname: '/auth', params: {mode: 'signup'}});
            }}/>
            <AppButton label={t('auth.login')} variant="outline" style={{marginTop: 10}} onPress={() => {
                showLimit(null);
                router.push({pathname: '/auth', params: {mode: 'login'}});
            }}/>
            <AppButton label={t('auth.notNow')} variant="secondary" style={{marginTop: 10}} onPress={() => showLimit(null)}/>
        </Sheet>
    );
}
