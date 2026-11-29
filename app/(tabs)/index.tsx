import React, {useCallback, useEffect, useRef, useState} from "react";
import {ActivityIndicator, Alert, Image, Modal, ScrollView, TouchableOpacity, View} from "react-native";
import * as ImagePicker from 'expo-image-picker';
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {useMutation} from '@tanstack/react-query';
import {useLocalSearchParams, useRouter} from 'expo-router';
import {useFocusEffect} from '@react-navigation/native';
import {ThemedText} from "@/components/ThemedText";
import {AppButton, Badge, Card, EmptyState, IconCircle, SectionTitle, Sheet, TAB_BAR_SPACE, ThemedStatusBar, useColors} from "@/components/ui/kit";
import {radius, spacing} from "@/utils/styles";
import {detectDisease, DiseaseScanResult, fetchScanHistory} from "@/hooks/useApi";
import {useAuth} from "@/providers/AuthProvider";
import {guestLimitFrom} from "@/utils/session";
import {getRecentScans, saveRecentScan} from "@/utils/storage";
import {generateUUID} from "@/utils/uuid";
import {useLanguage} from "@/providers/LanguageProvider";

export default function DiseaseDetectionScreen() {
    const {c} = useColors();
    const {t, i18n} = useTranslation();
    const router = useRouter();
    const {setShowLanguageModal} = useLanguage();
    const {user, isGuest, usage, refreshUsage} = useAuth();
    const scanIdRef = useRef<string>('');
    const {scan: scanParam} = useLocalSearchParams<{ scan?: string }>();

    const [selectedImage, setSelectedImage] = useState<string | null>(null);
    const [showImageModal, setShowImageModal] = useState(false);
    const [showActionSheet, setShowActionSheet] = useState(false);
    const [recentScans, setRecentScans] = useState<DiseaseScanResult[]>([]);

    const loadRecentScans = useCallback(async () => {
        const local = await getRecentScans();
        if (!user) {
            setRecentScans(local);
            return;
        }
        try {
            // Account history from the server; photos only exist on the phone that took them
            const photos = new Map(local.map(s => [s.id, s.imageUri]));
            const server = await fetchScanHistory();
            setRecentScans(server.slice(0, 5).map(s => ({...s, imageUri: photos.get(s.id) ?? ''})));
        } catch {
            setRecentScans(local);
        }
    }, [user]);

    useFocusEffect(useCallback(() => { void loadRecentScans(); }, [loadRecentScans]));

    // The tab bar's Scan button navigates here with a fresh ?scan=<timestamp>
    useEffect(() => {
        if (scanParam) setShowActionSheet(true);
    }, [scanParam]);

    const detectMutation = useMutation({
        mutationFn: detectDisease,
        onSuccess: async (data) => {
            if (isGuest) void refreshUsage();
            const scanResult: DiseaseScanResult = {
                ...data,
                id: scanIdRef.current,
                timestamp: new Date().toISOString(),
                imageUri: selectedImage || '',
            };
            await saveRecentScan(scanResult);
            await loadRecentScans();
            setSelectedImage(null);
            router.push({pathname: '/scan-detail', params: {scan: encodeURIComponent(JSON.stringify(scanResult))}});
        },
        onError: (error) => {
            // The guest-limit sheet is shown by AuthProvider; no extra alert needed
            if (guestLimitFrom(error)) return;
            if ((error as any)?.response?.data?.detail?.code === 'not_plant') {
                Alert.alert(i18n.t('home.notPlantTitle'), i18n.t('home.notPlantMessage'));
                return;
            }
            console.error('Detection error:', error);
            Alert.alert(i18n.t('home.detectionFailed'), i18n.t('home.detectionFailedMessage'));
        },
    });

    const openCamera = async () => {
        const {status} = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== "granted") {
            Alert.alert(t('home.permissionRequired'), t('home.cameraPermissionMessage'));
            return;
        }
        const result = await ImagePicker.launchCameraAsync({mediaTypes: ["images"], allowsEditing: true, aspect: [4, 3], quality: 0.8});
        if (!result.canceled && result.assets && result.assets.length > 0) {
            setSelectedImage(result.assets[0].uri);
            setShowImageModal(true);
            setShowActionSheet(false);
        }
    };

    const openGallery = async () => {
        try {
            const {status} = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(t('home.permissionRequired'), t('home.mediaPermissionMessage'));
                return;
            }
            const result = await ImagePicker.launchImageLibraryAsync({mediaTypes: ["images"], allowsEditing: true, aspect: [4, 3], quality: 0.8});
            if (!result.canceled && result.assets[0]) {
                setSelectedImage(result.assets[0].uri);
                setShowImageModal(true);
                setShowActionSheet(false);
            }
        } catch {
            Alert.alert(t('common.error'), t('home.errorMessage'));
        }
    };

    const analyzeImage = () => {
        if (!selectedImage) return;
        setShowImageModal(false);
        scanIdRef.current = generateUUID();
        detectMutation.mutate({imageUri: selectedImage, clientId: scanIdRef.current});
    };

    const viewRecentScanDetail = (scan: DiseaseScanResult) => {
        router.push({pathname: '/scan-detail', params: {scan: encodeURIComponent(JSON.stringify(scan))}});
    };

    const formatTimestamp = (timestamp: string) => {
        const diffMins = Math.floor((Date.now() - new Date(timestamp).getTime()) / 60000);
        if (diffMins < 1) return t('home.justNow');
        if (diffMins < 60) return t('home.minutesAgo', {count: diffMins});
        if (diffMins < 1440) return t('home.hoursAgo', {count: Math.floor(diffMins / 60)});
        return t('home.daysAgo', {count: Math.floor(diffMins / 1440)});
    };

    const supportedCrops = [t('home.wheat'), t('home.rice'), t('home.corn'), t('home.potato'), t('home.sugarcane')];
    const steps: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string }[] = [
        {icon: 'camera-outline', label: t('home.stepPhoto')},
        {icon: 'scan-outline', label: t('home.stepCheck')},
        {icon: 'medkit-outline', label: t('home.stepTreat')},
    ];

    return (
        <View style={{flex: 1, backgroundColor: c.background}}>
            <ThemedStatusBar/>
            <ScrollView showsVerticalScrollIndicator={false}
                        contentContainerStyle={{paddingTop: 56, paddingHorizontal: spacing.md, paddingBottom: TAB_BAR_SPACE}}>
                {/* Greeting */}
                <View style={{flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md}}>
                    <View style={{flex: 1}}>
                        <ThemedText style={{fontSize: 14, color: c.textSecondary}}>{t('home.greeting')}</ThemedText>
                        <ThemedText style={{fontSize: 24, fontWeight: '700', color: c.text}} numberOfLines={1}>{user?.name || t('home.greetingName')}</ThemedText>
                    </View>
                    <TouchableOpacity onPress={() => setShowLanguageModal(true)} accessibilityLabel={t('settings.language')}>
                        <IconCircle name="language" size={44}/>
                    </TouchableOpacity>
                </View>

                {/* Hero */}
                <View style={{backgroundColor: c.primary, borderRadius: radius.xl, padding: 20, marginBottom: spacing.md, overflow: 'hidden'}}>
                    <Ionicons name="leaf" size={140} color="rgba(255,255,255,0.08)" style={{position: 'absolute', right: -24, top: -18}}/>
                    <ThemedText style={{fontSize: 21, fontWeight: '700', color: c.buttonText}}>{t('home.heroTitle')}</ThemedText>
                    <ThemedText style={{fontSize: 14, color: c.buttonText, opacity: 0.85, marginTop: 4, marginBottom: 18}}>{t('home.heroSubtitle')}</ThemedText>
                    <View style={{flexDirection: 'row', gap: 10}}>
                        <AppButton label={t('home.scanCrop')} icon="camera" variant="accent" onPress={openCamera} style={{flex: 1}}/>
                        <TouchableOpacity onPress={openGallery} accessibilityLabel={t('home.gallery')}
                                          style={{width: 52, height: 52, borderRadius: radius.md, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center'}}>
                            <Ionicons name="images-outline" size={22} color={c.buttonText}/>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Guest allowance */}
                {isGuest && usage && (
                    <TouchableOpacity onPress={() => router.push({pathname: '/auth', params: {mode: 'signup'}})} activeOpacity={0.8}
                                      style={{flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.successSoft, borderRadius: radius.lg, padding: 12, marginBottom: spacing.md}}>
                        <Ionicons name="gift-outline" size={20} color={c.onSuccessSoft}/>
                        <ThemedText style={{flex: 1, fontSize: 14, color: c.onSuccessSoft}}>
                            {t('auth.guestScansLeft', {left: Math.max(0, usage.scan.limit - usage.scan.used), limit: usage.scan.limit})}
                        </ThemedText>
                        <ThemedText style={{fontSize: 14, fontWeight: '700', color: c.onSuccessSoft}}>{t('auth.signup')}</ThemedText>
                        <Ionicons name="chevron-forward" size={16} color={c.onSuccessSoft}/>
                    </TouchableOpacity>
                )}

                {/* How it works */}
                <View style={{flexDirection: 'row', gap: 8, marginBottom: spacing.md}}>
                    {steps.map((s, i) => (
                        <View key={s.label} style={{flex: 1, backgroundColor: c.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, paddingVertical: 12, alignItems: 'center'}}>
                            <IconCircle name={s.icon} size={36}/>
                            <ThemedText style={{fontSize: 12, color: c.textSecondary, marginTop: 6, textAlign: 'center'}}>{i + 1}. {s.label}</ThemedText>
                        </View>
                    ))}
                </View>

                {/* Recent scans */}
                <SectionTitle title={t('home.recentScans')}/>
                {recentScans.length === 0 ? (
                    <Card><EmptyState icon="leaf-outline" title={t('home.noRecentScans')} message={t('home.scanNowMessage')}/></Card>
                ) : (
                    recentScans.map((scan) => (
                        <Card key={scan.id} onPress={() => viewRecentScanDetail(scan)} style={{flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12}}>
                            {scan.imageUri ? (
                                <Image source={{uri: scan.imageUri}} style={{width: 56, height: 56, borderRadius: radius.md, backgroundColor: c.surfaceVariant}}/>
                            ) : (
                                <IconCircle name="leaf" size={56}/>
                            )}
                            <View style={{flex: 1}}>
                                <ThemedText style={{fontSize: 15, fontWeight: '600', color: c.text}} numberOfLines={1}>{scan.predicted_class.replace(/_/g, ' ')}</ThemedText>
                                <ThemedText style={{fontSize: 12, color: c.textSecondary, marginTop: 2}}>{formatTimestamp(scan.timestamp)} · {scan.confidence_percent.toFixed(0)}%</ThemedText>
                            </View>
                            <Badge label={scan.is_healthy ? t('home.healthy') : t('home.diseaseDetected')} tone={scan.is_healthy ? 'success' : 'error'}/>
                        </Card>
                    ))
                )}

                {/* Supported crops */}
                <SectionTitle title={t('home.supportedCrops')}/>
                <View style={{flexDirection: 'row', flexWrap: 'wrap', gap: 8}}>
                    {supportedCrops.map((crop) => (
                        <View key={crop} style={{flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: c.highlight}}>
                            <Ionicons name="leaf" size={14} color={c.primary}/>
                            <ThemedText style={{fontSize: 14, fontWeight: '500', color: c.primary}}>{crop}</ThemedText>
                        </View>
                    ))}
                </View>
            </ScrollView>

            {/* Choose image source */}
            <Sheet visible={showActionSheet} onClose={() => setShowActionSheet(false)} title={t('home.selectImageSource')}>
                <View style={{gap: 10}}>
                    <AppButton label={t('home.takePhoto')} icon="camera" onPress={openCamera}/>
                    <AppButton label={t('home.chooseFromGallery')} icon="images" variant="secondary" onPress={openGallery}/>
                </View>
            </Sheet>

            {/* Preview before analysing */}
            <Sheet visible={showImageModal} onClose={() => setShowImageModal(false)} title={t('home.cropImagePreview')}>
                {selectedImage && <Image source={{uri: selectedImage}} style={{width: '100%', height: 280, borderRadius: radius.lg, marginBottom: spacing.md}}/>}
                <View style={{flexDirection: 'row', gap: 10}}>
                    <AppButton label={t('common.cancel')} variant="secondary" onPress={() => setShowImageModal(false)} style={{flex: 1}}/>
                    <AppButton label={t('home.analyzeImage')} icon="sparkles" onPress={analyzeImage} style={{flex: 1.4}}/>
                </View>
            </Sheet>

            {/* Analysing */}
            <Modal visible={detectMutation.isPending} transparent animationType="fade">
                <View style={{flex: 1, backgroundColor: c.overlay, justifyContent: 'center', padding: 40}}>
                    <View style={{backgroundColor: c.surface, borderRadius: radius.xl, padding: 28, alignItems: 'center'}}>
                        <ActivityIndicator size="large" color={c.primary}/>
                        <ThemedText style={{fontSize: 17, fontWeight: '600', color: c.text, marginTop: 16, textAlign: 'center'}}>{t('home.analyzingCropImage')}</ThemedText>
                        <ThemedText style={{fontSize: 14, color: c.textSecondary, marginTop: 6, textAlign: 'center'}}>{t('home.pleaseWait')}</ThemedText>
                    </View>
                </View>
            </Modal>
        </View>
    );
}
