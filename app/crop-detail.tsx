import React from "react";
import {ActivityIndicator, Alert, ScrollView, Share, TouchableOpacity, View} from "react-native";
import {useLocalSearchParams, useRouter} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {ThemedText} from "@/components/ThemedText";
import {AppButton, Card, IconCircle, ScreenHeader, SectionTitle, useColors} from "@/components/ui/kit";
import {radius, spacing} from "@/utils/styles";
import {getCityName, getCropName, getDisplayPrice} from "@/utils/helper";
import {CropPrice, usePrices} from "@/hooks/useApi";

const avgOf = (p: CropPrice, lang: string) => {
    const d = getDisplayPrice(p, lang);
    const min = Number(d.min), max = Number(d.max);
    if (Number.isNaN(min) && Number.isNaN(max)) return NaN;
    if (Number.isNaN(min)) return max;
    if (Number.isNaN(max)) return min;
    return (min + max) / 2;
};

const fmt = (n: number) => Math.round(n).toLocaleString('en-PK');

export default function CropDetailScreen() {
    const {c} = useColors();
    const router = useRouter();
    const {t, i18n} = useTranslation();
    const params = useLocalSearchParams();
    const lang = i18n.language === 'ur' ? 'ur' : 'en';

    const cropData: CropPrice = JSON.parse(decodeURIComponent(params.crop as string));
    const priceData = getDisplayPrice(cropData, lang);
    const na = t('cropDetail.notAvailable');
    const minNum = Number(priceData.min), maxNum = Number(priceData.max);
    const minDisplay = cropData.min_price === '-' || Number.isNaN(minNum) ? na : `Rs ${fmt(minNum)}`;
    const maxDisplay = cropData.max_price === '-' || Number.isNaN(maxNum) ? na : `Rs ${fmt(maxNum)}`;
    const avg = avgOf(cropData, lang);
    const mainPriceDisplay = Number.isNaN(avg) ? na : `Rs ${fmt(avg)}`;

    // Last 7 records for this crop in this market (backend returns newest first)
    const {data: historyResp, isLoading: historyLoading} = usePrices({city: cropData.city, crop: cropData.crop, limit: 7});
    const history = (historyResp?.data ?? [])
        .map(p => ({date: p.date, value: avgOf(p, lang)}))
        .filter(p => !Number.isNaN(p.value))
        .reverse();
    const peak = Math.max(...history.map(h => h.value), 1);
    const last = history[history.length - 1]?.value;
    const prev = history[history.length - 2]?.value;
    const change = last !== undefined && prev ? ((last - prev) / prev) * 100 : null;

    const handleShare = async () => {
        try {
            const message = `${getCropName(cropData.crop, lang)} - ${getCityName(cropData.city, lang)}\n${t('cropDetail.pricePerUnit')}: ${minDisplay} - ${maxDisplay} ${priceData.unitLabel}\n${t('cropDetail.date')}: ${cropData.date}`;
            await Share.share({message, title: t('cropDetail.title') + ' - Zabaan-e-Kissan'});
        } catch (error) {
            console.log(error);
            Alert.alert(t('common.error'), t('prices.filterAdjustMessage'));
        }
    };

    const trend = change === null ? null
        : Math.abs(change) < 0.05
            ? {icon: 'remove' as const, color: c.textSecondary, text: t('cropDetail.noChange')}
            : change > 0
                ? {icon: 'trending-up' as const, color: c.success, text: t('cropDetail.changeUp', {pct: change.toFixed(1)})}
                : {icon: 'trending-down' as const, color: c.error, text: t('cropDetail.changeDown', {pct: Math.abs(change).toFixed(1)})};

    return (
        <View style={{flex: 1, backgroundColor: c.background}}>
            <ScreenHeader
                title={t('cropDetail.title')}
                onBack={() => router.back()}
                right={
                    <TouchableOpacity onPress={handleShare} accessibilityLabel={t('cropDetail.shareMessage')}
                                      style={{width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, alignItems: 'center', justifyContent: 'center'}}>
                        <Ionicons name="share-social-outline" size={20} color={c.text}/>
                    </TouchableOpacity>
                }
            />
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: spacing.md, paddingBottom: 40}}>
                {/* Summary */}
                <View style={{backgroundColor: c.primary, borderRadius: radius.xl, padding: 20, marginBottom: 12}}>
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
                        <IconCircle name="leaf" size={48} bg="rgba(255,255,255,0.18)" color={c.buttonText}/>
                        <View style={{flex: 1}}>
                            <ThemedText style={{fontSize: 22, fontWeight: '700', color: c.buttonText}} numberOfLines={2}>{getCropName(cropData.crop, lang)}</ThemedText>
                            <View style={{flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2}}>
                                <Ionicons name="location" size={14} color={c.buttonText}/>
                                <ThemedText style={{fontSize: 14, color: c.buttonText, opacity: 0.85}}>{getCityName(cropData.city, lang)} · {cropData.date}</ThemedText>
                            </View>
                        </View>
                    </View>
                    <ThemedText style={{fontSize: 13, color: c.buttonText, opacity: 0.8, marginTop: 18}}>{t('cropDetail.average')} {priceData.unitLabel}</ThemedText>
                    <ThemedText style={{fontSize: 34, fontWeight: '700', color: c.buttonText}}>{mainPriceDisplay}</ThemedText>
                    {trend && (
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, alignSelf: 'flex-start', backgroundColor: c.surface, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4}}>
                            <Ionicons name={trend.icon} size={14} color={trend.color}/>
                            <ThemedText style={{fontSize: 12, fontWeight: '600', color: trend.color}}>{trend.text}</ThemedText>
                        </View>
                    )}
                </View>

                {/* Min / Max */}
                <View style={{flexDirection: 'row', gap: 12}}>
                    {[
                        {label: t('cropDetail.minPrice'), value: minDisplay, icon: 'arrow-down' as const, tint: c.successSoft, fg: c.onSuccessSoft},
                        {label: t('cropDetail.maxPrice'), value: maxDisplay, icon: 'arrow-up' as const, tint: c.warningSoft, fg: c.onWarningSoft},
                    ].map(item => (
                        <Card key={item.label} style={{flex: 1}}>
                            <View style={{width: 32, height: 32, borderRadius: 16, backgroundColor: item.tint, alignItems: 'center', justifyContent: 'center'}}>
                                <Ionicons name={item.icon} size={16} color={item.fg}/>
                            </View>
                            <ThemedText style={{fontSize: 13, color: c.textSecondary, marginTop: 10}}>{item.label}</ThemedText>
                            <ThemedText style={{fontSize: 19, fontWeight: '700', color: c.text}}>{item.value}</ThemedText>
                            <ThemedText style={{fontSize: 12, color: c.textTertiary}}>{priceData.unitLabel}</ThemedText>
                        </Card>
                    ))}
                </View>

                {/* History chart */}
                <SectionTitle title={t('cropDetail.last7')}/>
                <Card>
                    {historyLoading ? (
                        <ActivityIndicator color={c.primary} style={{paddingVertical: 40}}/>
                    ) : history.length < 2 ? (
                        <ThemedText style={{fontSize: 14, color: c.textSecondary, textAlign: 'center', paddingVertical: 24}}>{t('cropDetail.noHistory')}</ThemedText>
                    ) : (
                        <View style={{flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 170}}>
                            {history.map((h, i) => {
                                const isLast = i === history.length - 1;
                                return (
                                    <View key={`${h.date}-${i}`} style={{flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%'}}>
                                        <ThemedText style={{fontSize: 10, color: isLast ? c.primary : c.textTertiary, fontWeight: isLast ? '700' : '400', marginBottom: 4}} numberOfLines={1}>
                                            {fmt(h.value)}
                                        </ThemedText>
                                        <View style={{width: '100%', height: Math.max(8, (h.value / peak) * 110), borderRadius: 8, backgroundColor: isLast ? c.primary : c.highlight}}/>
                                        <ThemedText style={{fontSize: 10, color: c.textTertiary, marginTop: 6}}>{h.date.slice(0, 5)}</ThemedText>
                                    </View>
                                );
                            })}
                        </View>
                    )}
                </Card>

                {/* Note */}
                <Card style={{flexDirection: 'row', gap: 12, backgroundColor: c.warningSoft, borderColor: c.warningSoft}}>
                    <Ionicons name="bulb-outline" size={22} color={c.onWarningSoft}/>
                    <ThemedText style={{flex: 1, fontSize: 14, color: c.onWarningSoft}}>{t('cropDetail.trendDescription')}</ThemedText>
                </Card>

                <AppButton label={t('cropDetail.shareMessage')} icon="share-social" onPress={handleShare} style={{marginTop: 4}}/>
            </ScrollView>
        </View>
    );
}
