import React, {useState} from "react";
import {Image, KeyboardAvoidingView, Platform, ScrollView, TextInput, TextInputProps, TouchableOpacity, View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {useLocalSearchParams, useRouter} from "expo-router";
import {ThemedText} from "@/components/ThemedText";
import {AppButton, IconCircle, ThemedStatusBar, useColors} from "@/components/ui/kit";
import {isValidMobile, PhoneField} from "@/components/PhoneField";
import {LocationErrors, LocationFields} from "@/components/LocationFields";
import {useAuth} from "@/providers/AuthProvider";
import {LocationBody, resendVerificationApi, useGeoCities, useGeoStates} from "@/hooks/useApi";
import {apiErrorMessage, unverifiedEmailFrom} from "@/utils/session";
import {fontFamilyFor, radius, spacing} from "@/utils/styles";

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Field({label, icon, error, secure, ...input}: TextInputProps & { label: string; icon: IconName; error?: string; secure?: boolean }) {
    const {c} = useColors();
    const [hidden, setHidden] = useState(true);
    return (
        <View style={{marginBottom: 14}}>
            <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 6}}>{label}</ThemedText>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 14, borderRadius: radius.md,
                backgroundColor: c.surface, borderWidth: 1.5, borderColor: error ? c.error : c.border}}>
                <Ionicons name={icon} size={20} color={c.textSecondary}/>
                <TextInput
                    {...input}
                    secureTextEntry={secure && hidden}
                    placeholderTextColor={c.textTertiary}
                    style={{flex: 1, fontSize: 16, color: c.text, fontFamily: fontFamilyFor(400, false), paddingVertical: 12}}
                />
                {secure && (
                    <TouchableOpacity onPress={() => setHidden(!hidden)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
                        <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={c.textSecondary}/>
                    </TouchableOpacity>
                )}
            </View>
            {error ? <ThemedText style={{fontSize: 13, color: c.error, marginTop: 4}}>{error}</ThemedText> : null}
        </View>
    );
}

function Segmented({options, value, onChange}: { options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
    const {c} = useColors();
    return (
        <View style={{flexDirection: 'row', backgroundColor: c.surfaceVariant, borderRadius: radius.md, padding: 4, gap: 4, marginBottom: 16}}>
            {options.map(o => {
                const on = o.id === value;
                return (
                    <TouchableOpacity key={o.id} onPress={() => onChange(o.id)} activeOpacity={0.8} accessibilityRole="button" accessibilityState={{selected: on}}
                                      style={{flex: 1, minHeight: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center',
                                          backgroundColor: on ? c.surface : 'transparent', borderWidth: on ? 1 : 0, borderColor: c.border}}>
                        <ThemedText style={{fontSize: 14, fontWeight: on ? '600' : '400', color: on ? c.primary : c.textSecondary}}>{o.label}</ThemedText>
                    </TouchableOpacity>
                );
            })}
        </View>
    );
}

export default function AuthScreen() {
    const {c} = useColors();
    const {t} = useTranslation();
    const router = useRouter();
    const params = useLocalSearchParams<{ mode?: string }>();
    const {login, signup, continueAsGuest, usage} = useAuth();

    const [mode, setMode] = useState<'login' | 'signup'>(params.mode === 'signup' ? 'signup' : 'login');
    const [loginWith, setLoginWith] = useState<'email' | 'phone'>('email');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phoneCountry, setPhoneCountry] = useState('PK');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [location, setLocation] = useState<LocationBody>({country: 'PK', state: '', city: ''});
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [serverError, setServerError] = useState('');
    const [busy, setBusy] = useState(false);
    // Set after sign-up (or a login refused for an unverified email): shows the "check your email" view
    const [pendingEmail, setPendingEmail] = useState<string | null>(null);
    const [resendNote, setResendNote] = useState('');
    const [resending, setResending] = useState(false);
    const isSignup = mode === 'signup';

    // Same cached queries LocationFields uses, so we know whether state / city are required
    const states = useGeoStates(location.country);
    const cities = useGeoCities(location.country, location.state);

    const leave = () => (router.canGoBack() ? router.back() : router.replace('/(tabs)'));

    const submit = async () => {
        const next: Record<string, string> = {};
        const usePhone = isSignup || loginWith === 'phone';
        const useEmail = isSignup || loginWith === 'email';
        if (isSignup && name.trim().length < 2) next.name = t('auth.errorName');
        if (useEmail && !EMAIL_RE.test(email.trim())) next.email = t('auth.errorEmail');
        if (usePhone && !isValidMobile(phone, phoneCountry)) next.phone = t('auth.errorPhone');
        if (password.length < 6) next.password = t('auth.errorPassword');
        if (isSignup) {
            if (!location.country) next.country = t('auth.errorCountry');
            else if (states.data?.length && !location.state) next.state = t('auth.errorState');
            else if (cities.data?.length && !location.city) next.city = t('auth.errorCity');
        }
        setErrors(next);
        setServerError('');
        if (Object.keys(next).length) return;

        setBusy(true);
        try {
            if (isSignup) {
                const sentTo = await signup({name: name.trim(), email: email.trim(), phone, phone_country: phoneCountry, password, ...location});
                setResendNote('');
                setPendingEmail(sentTo);
            } else {
                await login(loginWith === 'email' ? email.trim() : phone, phoneCountry, password);
                leave();
            }
        } catch (e) {
            const unverified = unverifiedEmailFrom(e);
            if (unverified !== null) {
                setResendNote('');
                setPendingEmail(unverified);
            } else {
                setServerError(apiErrorMessage(e, t('auth.genericError')));
            }
        } finally {
            setBusy(false);
        }
    };

    const resend = async () => {
        if (!pendingEmail) return;
        setResending(true);
        try {
            await resendVerificationApi(pendingEmail);
            setResendNote(t('auth.resendDone'));
        } catch (e) {
            setResendNote(apiErrorMessage(e, t('auth.genericError')));
        } finally {
            setResending(false);
        }
    };

    const goToLogin = () => {
        if (pendingEmail) setEmail(pendingEmail);
        setLoginWith('email');
        setMode('login');
        setPendingEmail(null);
        setServerError('');
        setErrors({});
    };

    const switchMode = () => {
        setMode(isSignup ? 'login' : 'signup');
        setErrors({});
        setServerError('');
    };

    const clearError = (key: string) => errors[key] && setErrors({...errors, [key]: ''});

    if (pendingEmail !== null) {
        return (
            <View style={{flex: 1, backgroundColor: c.background, paddingHorizontal: spacing.lg, paddingTop: 96, alignItems: 'center'}}>
                <ThemedStatusBar/>
                <IconCircle name="mail-unread-outline" size={84}/>
                <ThemedText style={{fontSize: 24, fontWeight: '700', color: c.text, marginTop: 20, textAlign: 'center'}}>{t('auth.checkEmailTitle')}</ThemedText>
                <ThemedText style={{fontSize: 15, color: c.textSecondary, marginTop: 8, textAlign: 'center'}}>{t('auth.checkEmailBody')}</ThemedText>
                <ThemedText style={{fontSize: 16, fontWeight: '700', color: c.text, marginTop: 8, textAlign: 'center'}}>{pendingEmail}</ThemedText>
                <ThemedText style={{fontSize: 14, color: c.textSecondary, marginTop: 12, textAlign: 'center'}}>{t('auth.checkEmailSpam')}</ThemedText>

                <AppButton label={t('auth.verifiedLogin')} icon="log-in-outline" onPress={goToLogin} style={{alignSelf: 'stretch', marginTop: 28}}/>
                <AppButton label={t('auth.resendEmail')} variant="outline" icon="refresh" onPress={resend} loading={resending}
                           style={{alignSelf: 'stretch', marginTop: 10}}/>
                {resendNote ? <ThemedText style={{fontSize: 14, color: c.textSecondary, marginTop: 10, textAlign: 'center'}}>{resendNote}</ThemedText> : null}
                <TouchableOpacity onPress={() => { setPendingEmail(null); setMode('signup'); }} style={{paddingVertical: 16}}>
                    <ThemedText style={{fontSize: 15, fontWeight: '600', color: c.primary}}>{t('auth.differentEmail')}</ThemedText>
                </TouchableOpacity>
            </View>
        );
    }

    const emailField = (
        <Field label={t('auth.email')} icon="mail-outline" value={email} error={errors.email} keyboardType="email-address"
               onChangeText={(v) => { setEmail(v); clearError('email'); }} placeholder="name@example.com"
               textContentType="emailAddress" autoComplete="email" autoCapitalize="none" autoCorrect={false} maxLength={120}/>
    );
    const phoneField = (
        <PhoneField label={t('auth.phone')} country={phoneCountry} onCountryChange={(cc) => { setPhoneCountry(cc); clearError('phone'); }}
                    value={phone} onChange={(v) => { setPhone(v); clearError('phone'); }} error={errors.phone}/>
    );

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: c.background}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ThemedStatusBar/>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: 64, paddingBottom: 32}}>
                <Image source={require('@/assets/images/icon.png')} style={{width: 72, height: 72, borderRadius: 20, marginBottom: 20}}/>
                <ThemedText style={{fontSize: 26, fontWeight: '700', color: c.text}}>{isSignup ? t('auth.signupTitle') : t('auth.loginTitle')}</ThemedText>
                <ThemedText style={{fontSize: 15, color: c.textSecondary, marginTop: 4, marginBottom: 24}}>
                    {isSignup ? t('auth.signupSubtitle') : t('auth.loginSubtitle')}
                </ThemedText>

                {isSignup ? (
                    <>
                        <Field label={t('auth.name')} icon="person-outline" value={name} error={errors.name} autoCapitalize="words"
                               onChangeText={(v) => { setName(v); clearError('name'); }} placeholder="Muhammad Ali" textContentType="name" maxLength={60}/>
                        {emailField}
                        {phoneField}
                    </>
                ) : (
                    <>
                        <Segmented options={[{id: 'email', label: t('auth.email')}, {id: 'phone', label: t('auth.phone')}]} value={loginWith}
                                   onChange={(v) => { setLoginWith(v as 'email' | 'phone'); setErrors({}); }}/>
                        {loginWith === 'email' ? emailField : phoneField}
                    </>
                )}
                <Field label={t('auth.password')} icon="lock-closed-outline" value={password} error={errors.password} secure
                       onChangeText={(v) => { setPassword(v); clearError('password'); }} placeholder={t('auth.passwordHint')}
                       textContentType={isSignup ? 'newPassword' : 'password'} autoCapitalize="none" maxLength={72}/>
                {isSignup && (
                    <LocationFields value={location} errors={errors as LocationErrors}
                                    onChange={(next) => {
                                        // Follow the home country for the phone code until the person types a number
                                        if (next.country !== location.country && !phone) setPhoneCountry(next.country);
                                        setLocation(next);
                                        setErrors({...errors, country: '', state: '', city: ''});
                                    }}/>
                )}

                {serverError ? (
                    <View style={{flexDirection: 'row', gap: 8, backgroundColor: c.errorSoft, borderRadius: radius.md, padding: 12, marginBottom: 12}}>
                        <Ionicons name="alert-circle" size={18} color={c.onErrorSoft}/>
                        <ThemedText style={{flex: 1, fontSize: 14, color: c.onErrorSoft}}>{serverError}</ThemedText>
                    </View>
                ) : null}

                <AppButton label={isSignup ? t('auth.signup') : t('auth.login')} onPress={submit} loading={busy} style={{marginTop: 6}}/>
                <TouchableOpacity onPress={switchMode} style={{alignItems: 'center', paddingVertical: 16}}>
                    <ThemedText style={{fontSize: 15, fontWeight: '600', color: c.primary}}>{isSignup ? t('auth.haveAccount') : t('auth.noAccount')}</ThemedText>
                </TouchableOpacity>

                <View style={{flex: 1}}/>
                <View style={{borderTopWidth: 1, borderTopColor: c.divider, paddingTop: 16, alignItems: 'center'}}>
                    <AppButton label={t('auth.continueGuest')} variant="secondary" icon="person-circle-outline" style={{alignSelf: 'stretch'}}
                               onPress={async () => { await continueAsGuest(); leave(); }}/>
                    <ThemedText style={{fontSize: 13, color: c.textSecondary, marginTop: 8, textAlign: 'center'}}>
                        {t('auth.guestNote', {scans: usage?.scan.limit ?? 3, chats: usage?.chat.limit ?? 10})}
                    </ThemedText>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}
