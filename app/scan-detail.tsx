import React, {useState} from "react";
import {Image, ScrollView, TouchableOpacity, View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {useLocalSearchParams, useRouter} from 'expo-router';
import {ThemedText} from "@/components/ThemedText";
import {AppButton, Badge, Card, EmptyState, IconCircle, ScreenHeader, useColors} from "@/components/ui/kit";
import {radius, spacing} from "@/utils/styles";
import {DiseaseScanResult} from "@/hooks/useApi";

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function Section({icon, title, children, initiallyOpen = false}: { icon: IconName; title: string; children: React.ReactNode; initiallyOpen?: boolean }) {
    const {c} = useColors();
    const [open, setOpen] = useState(initiallyOpen);
    return (
        <Card style={{padding: 0}}>
            <TouchableOpacity onPress={() => setOpen(!open)} activeOpacity={0.7} accessibilityRole="button" accessibilityState={{expanded: open}}
                              style={{flexDirection: 'row', alignItems: 'center', gap: 12, padding: spacing.md}}>
                <IconCircle name={icon} size={36}/>
                <ThemedText style={{flex: 1, fontSize: 16, fontWeight: '600', color: c.text}}>{title}</ThemedText>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={c.textSecondary}/>
            </TouchableOpacity>
            {open && <View style={{paddingHorizontal: spacing.md, paddingBottom: spacing.md}}>{children}</View>}
        </Card>
    );
}

export default function ScanDetailScreen() {
    const {c} = useColors();
    const {t, i18n} = useTranslation();
    const router = useRouter();
    const params = useLocalSearchParams();
    const isUrdu = i18n.language === 'ur';

    const detectionResult: DiseaseScanResult | null = params.scan ? JSON.parse(decodeURIComponent(params.scan as string)) : null;

    const buildScanPrompt = (scan: DiseaseScanResult) => {
        const cropDisease = scan.predicted_class.replace(/_/g, ' ');
        if (isUrdu) {
            return [
                `میری فصل اسکین رپورٹ کی تفصیل:`,
                `بیماری: ${cropDisease}`,
                `اعتماد: ${scan.confidence_percent.toFixed(2)}%`,
                `حیثیت: ${scan.status}`,
                `شدت: ${scan.severity_range}`,
                `تفصیل: ${scan.description_ur || scan.description}`,
                `تجویز کردہ اقدام: ${scan.recommended_action_ur || scan.recommended_action}`,
                `براہ کرم کسان کے لیے آسان زبان میں مکمل رہنمائی دیں: وجہ، فوری علاج، اگلے 7 دن کا پلان، اور احتیاطی تدابیر۔`,
            ].join('\n');
        }
        return [
            `Here are my crop scan details:`,
            `Detected disease: ${cropDisease}`,
            `Confidence: ${scan.confidence_percent.toFixed(2)}%`,
            `Status: ${scan.status}`,
            `Severity: ${scan.severity_range}`,
            `Description: ${scan.description}`,
            `Recommended action: ${scan.recommended_action}`,
            `Please explain this in simple farmer-friendly language: cause, immediate treatment, next 7-day plan, and prevention steps.`,
        ].join('\n');
    };

    const handleAskChatbot = () => {
        if (!detectionResult) return;
        router.push({
            pathname: '/(tabs)/chat',
            params: {scanPrompt: buildScanPrompt(detectionResult), scanNonce: `${detectionResult.id || Date.now()}`},
        });
    };

    if (!detectionResult) {
        return (
            <View style={{flex: 1, backgroundColor: c.background}}>
                <ScreenHeader title={t('scanDetail.title')} onBack={() => router.back()}/>
                <EmptyState icon="alert-circle-outline" title={t('scanDetail.noData')}/>
            </View>
        );
    }

    const healthy = detectionResult.is_healthy;
    const description = isUrdu ? (detectionResult.description_ur || detectionResult.description) : detectionResult.description;
    const action = isUrdu ? (detectionResult.recommended_action_ur || detectionResult.recommended_action) : detectionResult.recommended_action;
    const others = (detectionResult.top_3_predictions ?? []).filter(p => p.class_name !== detectionResult.predicted_class);
    const pct = Math.max(0, Math.min(100, detectionResult.confidence_percent));

    return (
        <View style={{flex: 1, backgroundColor: c.background}}>
            <ScreenHeader title={t('scanDetail.title')} onBack={() => router.back()}/>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: spacing.md, paddingBottom: 40}}>
                {detectionResult.imageUri ? (
                    <Image source={{uri: detectionResult.imageUri}} style={{width: '100%', height: 240, borderRadius: radius.xl, backgroundColor: c.surfaceVariant}}/>
                ) : null}

                {/* Result */}
                <Card style={{marginTop: detectionResult.imageUri ? -36 : 0, marginHorizontal: detectionResult.imageUri ? 12 : 0}}>
                    <Badge label={healthy ? t('home.healthy') : t('home.diseaseDetected')} tone={healthy ? 'success' : 'error'}
                           icon={healthy ? 'checkmark-circle' : 'warning'}/>
                    <ThemedText style={{fontSize: 13, color: c.textSecondary, marginTop: 10}}>{t('scanDetail.detectedDisease')}</ThemedText>
                    <ThemedText style={{fontSize: 22, fontWeight: '700', color: c.text}}>{detectionResult.predicted_class.replace(/_/g, ' ')}</ThemedText>

                    <View style={{flexDirection: 'row', justifyContent: 'space-between', marginTop: 14, marginBottom: 6}}>
                        <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{t('home.confidenceLevel')}</ThemedText>
                        <ThemedText style={{fontSize: 13, fontWeight: '700', color: c.primary}}>{pct.toFixed(1)}%</ThemedText>
                    </View>
                    <View style={{height: 8, borderRadius: 4, backgroundColor: c.surfaceVariant, overflow: 'hidden'}}>
                        <View style={{height: 8, width: `${pct}%`, borderRadius: 4, backgroundColor: healthy ? c.success : c.primary}}/>
                    </View>

                    {!healthy && detectionResult.severity_range ? (
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14}}>
                            <Ionicons name="pulse" size={16} color={c.warning}/>
                            <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{t('home.severityRange')}:</ThemedText>
                            <ThemedText style={{fontSize: 13, fontWeight: '600', color: c.text}}>{detectionResult.severity_range}</ThemedText>
                        </View>
                    ) : null}
                </Card>

                {!healthy && action ? (
                    <Section icon="medkit" title={t('home.recommendedAction')} initiallyOpen>
                        <ThemedText style={{fontSize: 15, color: c.text, lineHeight: isUrdu ? undefined : 22}}>{action}</ThemedText>
                    </Section>
                ) : null}

                {description ? (
                    <Section icon="document-text" title={t('home.description')} initiallyOpen={healthy}>
                        <ThemedText style={{fontSize: 15, color: c.textSecondary, lineHeight: isUrdu ? undefined : 22}}>{description}</ThemedText>
                    </Section>
                ) : null}

                {others.length > 0 && (
                    <Section icon="list" title={t('scanDetail.otherPossibilities')}>
                        {others.map((p) => (
                            <View key={p.class_name} style={{flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6}}>
                                <ThemedText style={{fontSize: 14, color: c.text}}>{p.class_name.replace(/_/g, ' ')}</ThemedText>
                                <ThemedText style={{fontSize: 14, color: c.textSecondary}}>
                                    {p.confidence.toFixed(1)}%
                                </ThemedText>
                            </View>
                        ))}
                    </Section>
                )}

                <AppButton label={t('scanDetail.askChatbot')} icon="chatbubble-ellipses" onPress={handleAskChatbot} style={{marginTop: 4}}/>
                <AppButton label={t('scanDetail.scanAgain')} icon="camera-outline" variant="outline"
                           onPress={() => router.navigate({pathname: '/', params: {scan: String(Date.now())}})} style={{marginTop: 10}}/>
            </ScrollView>
        </View>
    );
}
