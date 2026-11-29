import React, {useState} from "react";
import {ActivityIndicator, Alert, Image, ScrollView, TextInput, TouchableOpacity, View} from "react-native";
import {useRouter} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {ThemedText} from "@/components/ThemedText";
import {AppButton, Card, IconCircle, ScreenHeader, Sheet, TAB_BAR_SPACE, useColors} from "@/components/ui/kit";
import {useAuth} from "@/providers/AuthProvider";
import {useUpdates} from "@/providers/UpdateProvider";
import {installedBuild, installedVersion} from "@/utils/updates";
import {clearScanHistory, LocationBody, useGeoCities, useGeoStates} from "@/hooks/useApi";
import {LocationErrors, LocationFields} from "@/components/LocationFields";
import {parsePhoneNumberFromString} from "libphonenumber-js";
import {apiErrorMessage} from "@/utils/session";
import {useTheme} from "@/providers/ThemeProvider";
import {useLanguage} from "@/providers/LanguageProvider";
import {clearRecentScans} from "@/utils/storage";
import {fontFamilyFor, radius, spacing} from "@/utils/styles";

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Segmented<T extends string>({options, value, onChange}: { options: { id: T; label: string; icon?: IconName }[]; value: T; onChange: (v: T) => void }) {
    const {c} = useColors();
    return (
        <View style={{flexDirection: 'row', backgroundColor: c.surfaceVariant, borderRadius: radius.md, padding: 4, gap: 4}}>
            {options.map(o => {
                const on = o.id === value;
                return (
                    <TouchableOpacity key={o.id} onPress={() => onChange(o.id)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{selected: on}}
                                      style={{flex: 1, minHeight: 44, borderRadius: radius.sm, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center',
                                          backgroundColor: on ? c.surface : 'transparent', borderWidth: on ? 1 : 0, borderColor: c.border}}>
                        {o.icon && <Ionicons name={o.icon} size={16} color={on ? c.primary : c.textSecondary}/>}
                        <ThemedText style={{fontSize: 14, fontWeight: on ? '600' : '400', color: on ? c.primary : c.textSecondary}}>{o.label}</ThemedText>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

function GroupLabel({children}: { children: string }) {
    const {c} = useColors();
    return <ThemedText style={{fontSize: 13, fontWeight: '600', color: c.textSecondary, marginTop: 12, marginBottom: 8, marginLeft: 4}}>{children}</ThemedText>;
}

export default function SettingsScreen() {
    const {c} = useColors();
    const {themeMode, setThemeMode} = useTheme();
    const {language, setLanguage} = useLanguage();
    const {t} = useTranslation();
    const [isClearing, setIsClearing] = useState(false);
    const router = useRouter();
    const {user, isGuest, usage, logout, updateProfile} = useAuth();
    const {checkNow, checking} = useUpdates();
    const [editing, setEditing] = useState(false);
    const [draftName, setDraftName] = useState('');
    const [draftLocation, setDraftLocation] = useState<LocationBody>({country: '', state: '', city: ''});
    const [locationErrors, setLocationErrors] = useState<LocationErrors>({});
    const draftStates = useGeoStates(draftLocation.country);
    const draftCities = useGeoCities(draftLocation.country, draftLocation.state);
    const [saving, setSaving] = useState(false);
    const [profileError, setProfileError] = useState('');

    const openEdit = () => {
        setDraftName(user?.name ?? '');
        setDraftLocation({country: user?.country_code || 'PK', state: user?.state_code ?? '', city: user?.city ?? ''});
        setLocationErrors({});
        setProfileError('');
        setEditing(true);
    };

    const saveProfile = async () => {
        if (draftName.trim().length < 2) {
            setProfileError(t('auth.errorName'));
            return;
        }
        if (!draftLocation.country) return setLocationErrors({country: t('auth.errorCountry')});
        if (draftStates.data?.length && !draftLocation.state) return setLocationErrors({state: t('auth.errorState')});
        if (draftCities.data?.length && !draftLocation.city) return setLocationErrors({city: t('auth.errorCity')});
        setSaving(true);
        try {
            await updateProfile({name: draftName.trim(), ...draftLocation});
            setEditing(false);
        } catch (e) {
            setProfileError(apiErrorMessage(e, t('auth.genericError')));
        } finally {
            setSaving(false);
        }
    };

    const confirmLogout = () => {
        Alert.alert(t('auth.logout'), t('auth.logoutConfirm'), [
            {text: t('common.cancel'), style: 'cancel'},
            {text: t('auth.logout'), style: 'destructive', onPress: () => void logout()},
        ]);
    };

    const inputStyle = {minHeight: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.border, backgroundColor: c.surface,
        paddingHorizontal: 14, fontSize: 16, color: c.text, fontFamily: fontFamilyFor(400, false), marginBottom: 12};

    const handleClearRecentScans = () => {
        Alert.alert(
            t('settings.clearRecentScans'),
            t('settings.clearRecentScansMessage'),
            [
                {text: t('common.cancel'), style: 'cancel'},
                {
                    text: t('settings.clear'),
                    style: 'destructive',
                    onPress: async () => {
                        try {
                            setIsClearing(true);
                            await clearRecentScans();
                            if (!isGuest) await clearScanHistory();
                            Alert.alert(t('common.success'), t('settings.recentScansCleared'));
                        } catch {
                            Alert.alert(t('common.error'), t('settings.recentScansClearFailed'));
                        } finally {
                            setIsClearing(false);
                        }
                    }
                }
            ]
        );
    };

    return (
        <View style={{flex: 1, backgroundColor: c.background}}>
            <ScreenHeader title={t('settings.title')} subtitle={t('settings.subtitle')}/>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: spacing.md, paddingBottom: TAB_BAR_SPACE}}>
                <GroupLabel>{t('auth.account')}</GroupLabel>
                {user ? (
                    <Card>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                            <View style={{width: 52, height: 52, borderRadius: 26, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center'}}>
                                <ThemedText style={{fontSize: 20, fontWeight: '700', color: c.buttonText}}>{user.name.trim().charAt(0).toUpperCase()}</ThemedText>
                            </View>
                            <View style={{flex: 1}}>
                                <ThemedText style={{fontSize: 17, fontWeight: '700', color: c.text}} numberOfLines={1}>{user.name}</ThemedText>
                                {user.email ? <ThemedText style={{fontSize: 13, color: c.textSecondary}} numberOfLines={1}>{user.email}</ThemedText> : null}
                                <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{parsePhoneNumberFromString(user.phone)?.formatInternational() ?? user.phone}</ThemedText>
                                {user.city || user.country ? (
                                    <ThemedText style={{fontSize: 13, color: c.textSecondary}} numberOfLines={2}>
                                        {[user.city, user.state, user.country].filter(Boolean).join(', ')}
                                    </ThemedText>
                                ) : null}
                            </View>
                        </View>
                        <View style={{flexDirection: 'row', gap: 10, marginTop: 14}}>
                            <AppButton label={t('auth.editProfile')} icon="create-outline" variant="secondary" onPress={openEdit} style={{flex: 1, paddingHorizontal: 10}}/>
                            <AppButton label={t('auth.logout')} icon="log-out-outline" variant="danger" onPress={confirmLogout} style={{flex: 1, paddingHorizontal: 10}}/>
                        </View>
                    </Card>
                ) : (
                    <Card>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12}}>
                            <IconCircle name="person-outline" size={44}/>
                            <View style={{flex: 1}}>
                                <ThemedText style={{fontSize: 16, fontWeight: '700', color: c.text}}>{t('auth.guestAccount')}</ThemedText>
                                <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{t('auth.guestAccountBody')}</ThemedText>
                            </View>
                        </View>
                        {usage && (
                            <ThemedText style={{fontSize: 13, color: c.onSuccessSoft, backgroundColor: c.successSoft, borderRadius: radius.sm, padding: 8, marginBottom: 12, overflow: 'hidden'}}>
                                {t('auth.guestScansLeft', {left: Math.max(0, usage.scan.limit - usage.scan.used), limit: usage.scan.limit})} · {t('auth.guestChatsLeft', {left: Math.max(0, usage.chat.limit - usage.chat.used), limit: usage.chat.limit})}
                            </ThemedText>
                        )}
                        <View style={{flexDirection: 'row', gap: 10}}>
                            <AppButton label={t('auth.signup')} icon="person-add-outline" onPress={() => router.push({pathname: '/auth', params: {mode: 'signup'}})} style={{flex: 1}}/>
                            <AppButton label={t('auth.login')} variant="outline" onPress={() => router.push({pathname: '/auth', params: {mode: 'login'}})} style={{flex: 1}}/>
                        </View>
                    </Card>
                )}

                <GroupLabel>{t('settings.language')}</GroupLabel>
                <Card>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12}}>
                        <IconCircle name="language" size={40}/>
                        <ThemedText style={{flex: 1, fontSize: 15, color: c.textSecondary}}>{t('settings.languageDescription')}</ThemedText>
                    </View>
                    <Segmented
                        options={[{id: 'en', label: 'English'}, {id: 'ur', label: 'اردو'}]}
                        value={language === 'ur' ? 'ur' : 'en'}
                        onChange={(v) => void setLanguage(v)}
                    />
                </Card>

                <GroupLabel>{t('settings.appearance')}</GroupLabel>
                <Card>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12}}>
                        <IconCircle name="color-palette-outline" size={40}/>
                        <ThemedText style={{flex: 1, fontSize: 15, color: c.textSecondary}}>{t('settings.theme')}</ThemedText>
                    </View>
                    <Segmented
                        options={[
                            {id: 'light', label: t('settings.themeLight'), icon: 'sunny-outline'},
                            {id: 'dark', label: t('settings.themeDark'), icon: 'moon-outline'},
                            {id: 'system', label: t('settings.themeSystem'), icon: 'phone-portrait-outline'},
                        ]}
                        value={themeMode}
                        onChange={(v) => void setThemeMode(v)}
                    />
                </Card>

                <GroupLabel>{t('settings.dataStorage')}</GroupLabel>
                <Card onPress={isClearing ? undefined : handleClearRecentScans} style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                    <IconCircle name="trash-outline" size={40} bg={c.errorSoft} color={c.error}/>
                    <View style={{flex: 1}}>
                        <ThemedText style={{fontSize: 16, fontWeight: '600', color: c.text}}>{t('settings.clearRecentScans')}</ThemedText>
                        <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{t('settings.clearRecentScansSubtitle')}</ThemedText>
                    </View>
                    {isClearing ? <ActivityIndicator color={c.error}/> : <Ionicons name="chevron-forward" size={20} color={c.textTertiary}/>}
                </Card>

                <GroupLabel>{t('settings.about')}</GroupLabel>
                <Card>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12}}>
                        <Image source={require('@/assets/images/icon.png')} style={{width: 52, height: 52, borderRadius: 14}}/>
                        <View style={{flex: 1}}>
                            <ThemedText style={{fontSize: 17, fontWeight: '700', color: c.text}}>{t('common.appName')}</ThemedText>
                            <ThemedText style={{fontSize: 13, color: c.primary}}>
                                {t('settings.version')} {installedVersion() || '1.0.1'}{installedBuild() ? ` (${installedBuild()})` : ''}
                            </ThemedText>
                        </View>
                    </View>
                    <ThemedText style={{fontSize: 14, color: c.textSecondary}}>{t('settings.aboutDescription')}</ThemedText>
                    <AppButton label={t('updates.checkButton')} icon="refresh" variant="secondary" onPress={checkNow} loading={checking} style={{marginTop: 14}}/>
                </Card>
            </ScrollView>

            <Sheet visible={editing} onClose={() => setEditing(false)} title={t('auth.editProfile')}>
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 6}}>{t('auth.name')}</ThemedText>
                <TextInput value={draftName} onChangeText={(v) => { setDraftName(v); setProfileError(''); }} style={inputStyle} maxLength={60} autoCapitalize="words"/>
                <LocationFields value={draftLocation} errors={locationErrors}
                                onChange={(next) => { setDraftLocation(next); setLocationErrors({}); }}/>
                {profileError ? <ThemedText style={{fontSize: 13, color: c.error, marginBottom: 10}}>{profileError}</ThemedText> : null}
                <AppButton label={t('auth.save')} icon="checkmark" onPress={saveProfile} loading={saving}/>
                </ScrollView>
            </Sheet>
        </View>
    );
}
