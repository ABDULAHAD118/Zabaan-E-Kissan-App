import React, {useEffect, useState} from "react";
import {
    ScrollView,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
    RefreshControl,
    Modal,
    FlatList,
    Platform,
} from "react-native";
import {useRouter} from "expo-router";
import {ThemedText} from "@/components/ThemedText";
import {Ionicons} from "@expo/vector-icons";
import {AppButton, Card, Chip, EmptyState, ScreenHeader, Sheet, TAB_BAR_SPACE, useColors} from "@/components/ui/kit";
import {fontFamilyFor, radius, spacing} from "@/utils/styles";
import {useTranslation} from "react-i18next";
import {
    useCities,
    useCrops,
    usePrices,
    type CropPrice
} from "@/hooks/useApi";
import DateTimePicker from "@react-native-community/datetimepicker";
import {getDisplayPrice, getCropName, getCityName} from "@/utils/helper";

export default function PricesScreen() {
    const router = useRouter();
    const {c} = useColors();
    const {t, i18n} = useTranslation();
    const [selectedCity, setSelectedCity] = useState<string>("");
    const [selectedCrop, setSelectedCrop] = useState<string>("");
    const [, setSelectedDateRange] = useState<string>("");
    const [selectedSpecificDate, setSelectedSpecificDate] = useState<Date | null>(null);
    const [showCityModal, setShowCityModal] = useState(false);
    const [pickerSearch, setPickerSearch] = useState("");
    const [showCropModal, setShowCropModal] = useState(false);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [tempPickerDate, setTempPickerDate] = useState(new Date());

    const isAllCropsSelection = (value: string) => {
        const normalized = value.trim().toLowerCase();
        if (!normalized) return true;
        const localizedAll = t('prices.allCrops').trim().toLowerCase();
        return normalized === 'all' || normalized === 'all crops' || normalized === localizedAll;
    };

    const isCityFilterActive = Boolean(selectedCity);
    const isCropFilterActive = !isAllCropsSelection(selectedCrop);
    const isDateFilterActive = Boolean(selectedSpecificDate);
    const activeFilterCount = Number(isCityFilterActive) + Number(isCropFilterActive) + Number(isDateFilterActive);

    // Pagination state
    const [currentPage, setCurrentPage] = useState(1);
    const [pageLimit] = useState(20); // Items per page
    const [accumulatedPrices, setAccumulatedPrices] = useState<CropPrice[]>([]);

    // TanStack Query hooks
    const {
        data: cities = [],
        isLoading: citiesLoading,
        error: citiesError,
        refetch: refetchCities
    } = useCities();

    const {
        data: crops = [],
        isLoading: cropsLoading,
        refetch: refetchCrops
    } = useCrops();

    // Build filter object for API
    const buildFilters = () => {
        const filters: { city?: string; crop?: string; date?: string; page?: number; limit?: number } = {};

        if (selectedCity) {
            const city = cities.find(c => c._id === selectedCity);
            if (city) {
                filters.city = city.name;
            }
        }

        if (selectedCrop && !isAllCropsSelection(selectedCrop)) {
            filters.crop = selectedCrop;
        }

        if (selectedSpecificDate) {
            const formatDateForApi = (d: Date) =>
                d.toLocaleDateString('en-GB').replace(/\//g, '-');

            filters.date = formatDateForApi(selectedSpecificDate);
        }

        // Add pagination
        filters.page = currentPage;
        filters.limit = pageLimit;

        return filters;
    };

    const {
        data: pricesResponse,
        isLoading: pricesLoading,
        refetch: refetchPrices
    } = usePrices(buildFilters());

    // Extract data and pagination from response
    const pagination = pricesResponse?.pagination;
    const hasNextPage = Boolean(pagination?.has_next);
    const isFetchingNextPage = pricesLoading && currentPage > 1;

    // Accumulate prices data
    useEffect(() => {
        if (pricesResponse?.data) {
            if (currentPage === 1) {
                // Reset on first page or when filters change
                setAccumulatedPrices(pricesResponse.data);
            } else {
                // Append new data for subsequent pages
                setAccumulatedPrices((prev) => [...prev, ...pricesResponse.data]);
            }
        }
    }, [pricesResponse?.data, currentPage]);

    // Reset accumulated prices when filters change
    useEffect(() => {
        setCurrentPage(1);
        setAccumulatedPrices([]);
    }, [selectedCity, selectedCrop, selectedSpecificDate]);

    const cropPrices = accumulatedPrices;

    const handleEndReached = () => {
        if (hasNextPage && !isFetchingNextPage) {
            setCurrentPage((prev) => prev + 1);
        }
    };

    // Clear all filters
    const clearAllFilters = () => {
        setSelectedCity("");
        setSelectedCrop("");
        setSelectedDateRange("");
        setSelectedSpecificDate(null);
        setCurrentPage(1);
    };

    // Check if any filters are active
    const hasActiveFilters = activeFilterCount > 0;

    // Handle date picker change
    const onDatePickerChange = (event: any, date?: Date) => {
        if (Platform.OS === 'android') {
            if (event.type === 'dismissed') {
                setShowDatePicker(false);
                return;
            }

            if (event.type === 'set' && date) {
                const normalized = new Date(
                    date.getFullYear(),
                    date.getMonth(),
                    date.getDate()
                );

                setTempPickerDate(normalized);
                setSelectedSpecificDate(normalized);
                setSelectedDateRange('specific');
                setShowDatePicker(false);
            }

            return;
        }

        // iOS
        if (date) {
            const normalized = new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate()
            );
            setTempPickerDate(normalized);
        }
    };

    const onConfirmDateIOS = () => {
        const normalized = new Date(tempPickerDate.getFullYear(), tempPickerDate.getMonth(), tempPickerDate.getDate());
        setSelectedSpecificDate(normalized);
        setSelectedDateRange('specific');
        setShowDatePicker(false);
    };

    const handleCropPress = (crop: CropPrice) => {
        const cropData = encodeURIComponent(JSON.stringify(crop));
        router.push(`/crop-detail?crop=${cropData}`);
    };

    // Refresh data
    const onRefresh = async () => {
        setCurrentPage(1);
        setAccumulatedPrices([]);
        await Promise.all([
            refetchCities(),
            refetchPrices(),
            refetchCrops()
        ]);
    };


    useEffect(() => {
        if (cities.length > 0 && selectedCity === undefined) {
            setSelectedCity("");
        }
    }, [cities, selectedCity]);



    const lang = i18n.language;
    const loadingAny = citiesLoading || pricesLoading || cropsLoading;
    const selectedCityName = cities.find(city => city._id === selectedCity)?.name || '';
    const query = pickerSearch.trim().toLowerCase();
    const matches = (name: string) => !query || name.toLowerCase().includes(query) || getCityName(name, lang).toLowerCase().includes(query) || getCropName(name, lang).toLowerCase().includes(query);

    const closePickers = () => {
        setShowCityModal(false);
        setShowCropModal(false);
        setPickerSearch("");
    };

    const searchBox = (
        <View style={{flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceVariant, borderRadius: radius.md, paddingHorizontal: 12, marginBottom: 10}}>
            <Ionicons name="search" size={18} color={c.textTertiary}/>
            <TextInput
                value={pickerSearch}
                onChangeText={setPickerSearch}
                placeholder={t('common.search')}
                placeholderTextColor={c.textTertiary}
                style={{flex: 1, height: 46, color: c.text, fontSize: 15, fontFamily: fontFamilyFor(400, false)}}
            />
        </View>
    );

    const pickerRow = (label: string, selected: boolean, onPress: () => void) => (
        <TouchableOpacity onPress={onPress} activeOpacity={0.7}
                          style={{flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 12, borderRadius: radius.md, backgroundColor: selected ? c.highlight : 'transparent'}}>
            <ThemedText style={{flex: 1, fontSize: 16, fontWeight: selected ? '600' : '400', color: selected ? c.primary : c.text}}>{label}</ThemedText>
            {selected && <Ionicons name="checkmark-circle" size={20} color={c.primary}/>}
        </TouchableOpacity>
    );

    if (citiesError) {
        return (
            <View style={{flex: 1, backgroundColor: c.background}}>
                <ScreenHeader title={t('prices.title')} subtitle={t('prices.subtitle')}/>
                <EmptyState icon="cloud-offline-outline" title={t('common.error')} message={t('prices.selectDifferentCity')}>
                    <AppButton label={t('common.retry')} icon="refresh" onPress={() => refetchCities()}/>
                </EmptyState>
            </View>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: c.background}}>
            <ScreenHeader title={t('prices.title')} subtitle={t('prices.subtitle')}/>

            {/* Filter chips */}
            <View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal: spacing.md, paddingBottom: 12}}>
                    <Chip
                        icon="location-outline"
                        label={isCityFilterActive ? getCityName(selectedCityName, lang) : t('prices.allCities')}
                        active={isCityFilterActive}
                        onPress={() => setShowCityModal(true)}
                        onClear={() => setSelectedCity("")}
                    />
                    <Chip
                        icon="leaf-outline"
                        label={isCropFilterActive ? getCropName(selectedCrop, lang) : t('prices.allCrops')}
                        active={isCropFilterActive}
                        onPress={() => setShowCropModal(true)}
                        onClear={() => setSelectedCrop("")}
                    />
                    <Chip
                        icon="calendar-outline"
                        label={selectedSpecificDate ? selectedSpecificDate.toLocaleDateString('en-GB') : t('prices.anyDate')}
                        active={isDateFilterActive}
                        onPress={() => {
                            setTempPickerDate(selectedSpecificDate ?? new Date());
                            setShowDatePicker(true);
                        }}
                        onClear={() => {
                            setSelectedSpecificDate(null);
                            setSelectedDateRange("");
                        }}
                    />
                    {hasActiveFilters && (
                        <TouchableOpacity onPress={clearAllFilters} style={{minHeight: 40, justifyContent: 'center', paddingHorizontal: 8}}>
                            <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.error}}>{t('prices.clearFilters')}</ThemedText>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </View>

            <FlatList
                data={cropPrices}
                keyExtractor={(item) => item._id}
                contentContainerStyle={{paddingHorizontal: spacing.md, paddingBottom: TAB_BAR_SPACE}}
                showsVerticalScrollIndicator={false}
                onEndReached={handleEndReached}
                onEndReachedThreshold={0.3}
                refreshControl={
                    <RefreshControl refreshing={loadingAny && cropPrices.length > 0} onRefresh={onRefresh} colors={[c.primary]} tintColor={c.primary}/>
                }
                ListHeaderComponent={
                    pagination?.total_records ? (
                        <ThemedText style={{fontSize: 13, color: c.textSecondary, marginBottom: 10}}>
                            {t('prices.resultsCount', {count: pagination.total_records.toLocaleString('en-PK')})}
                        </ThemedText>
                    ) : null
                }
                ListEmptyComponent={
                    loadingAny ? (
                        <View style={{alignItems: 'center', paddingVertical: 80}}>
                            <ActivityIndicator size="large" color={c.primary}/>
                            <ThemedText style={{marginTop: 12, color: c.textSecondary}}>{t('prices.loading')}</ThemedText>
                        </View>
                    ) : (
                        <EmptyState
                            icon="search-outline"
                            title={hasActiveFilters ? t('prices.noResults') : t('prices.noFiltersMessage')}
                            message={hasActiveFilters ? t('prices.filterAdjustMessage') : t('prices.selectDifferentCity')}
                        >
                            {hasActiveFilters ? <AppButton label={t('prices.clearFilters')} variant="secondary" onPress={clearAllFilters}/> : null}
                        </EmptyState>
                    )
                }
                renderItem={({item: crop}) => {
                    const priceData = getDisplayPrice(crop, lang);
                    const min = Number(priceData.min), max = Number(priceData.max);
                    const valid = !Number.isNaN(min) && !Number.isNaN(max);
                    const avg = valid ? Math.round((min + max) / 2) : null;
                    return (
                        <Card onPress={() => handleCropPress(crop)}>
                            <View style={{flexDirection: 'row', alignItems: 'flex-start', gap: 8}}>
                                <View style={{flex: 1}}>
                                    <ThemedText style={{fontSize: 17, fontWeight: '700', color: c.text}} numberOfLines={2}>
                                        {getCropName(crop.crop, lang)}
                                    </ThemedText>
                                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2}}>
                                        <Ionicons name="location-outline" size={13} color={c.textSecondary}/>
                                        <ThemedText style={{fontSize: 13, color: c.textSecondary}}>{getCityName(crop.city, lang)} · {crop.date}</ThemedText>
                                    </View>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color={c.textTertiary}/>
                            </View>
                            <View style={{flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 12}}>
                                <View>
                                    <ThemedText style={{fontSize: 24, fontWeight: '700', color: c.primary}}>
                                        {avg !== null ? `Rs ${avg.toLocaleString('en-PK')}` : t('cropDetail.notAvailable')}
                                    </ThemedText>
                                    <ThemedText style={{fontSize: 12, color: c.textTertiary}}>{priceData.unitLabel}</ThemedText>
                                </View>
                                {valid && (
                                    <View style={{flexDirection: 'row', gap: 6}}>
                                        <View style={{backgroundColor: c.surfaceVariant, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4}}>
                                            <ThemedText style={{fontSize: 12, color: c.textSecondary}}>{t('prices.min')} {min.toLocaleString('en-PK')}</ThemedText>
                                        </View>
                                        <View style={{backgroundColor: c.surfaceVariant, borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 4}}>
                                            <ThemedText style={{fontSize: 12, color: c.textSecondary}}>{t('prices.max')} {max.toLocaleString('en-PK')}</ThemedText>
                                        </View>
                                    </View>
                                )}
                            </View>
                        </Card>
                    );
                }}
                ListFooterComponent={
                    isFetchingNextPage ? <ActivityIndicator size="small" color={c.primary} style={{paddingVertical: spacing.lg}}/> : null
                }
            />

            {/* City picker */}
            <Sheet visible={showCityModal} onClose={closePickers} title={t('prices.selectCity')}>
                {searchBox}
                <FlatList
                    style={{maxHeight: 420}}
                    keyboardShouldPersistTaps="handled"
                    data={[{_id: '', name: ''}, ...cities.filter(city => matches(city.name))]}
                    keyExtractor={(item) => item._id || 'all'}
                    renderItem={({item}) => pickerRow(
                        item._id ? getCityName(item.name, lang) : t('prices.allCities'),
                        selectedCity === item._id,
                        () => { setSelectedCity(item._id); closePickers(); }
                    )}
                />
            </Sheet>

            {/* Crop picker */}
            <Sheet visible={showCropModal} onClose={closePickers} title={t('prices.selectCrop')}>
                {searchBox}
                <FlatList
                    style={{maxHeight: 420}}
                    keyboardShouldPersistTaps="handled"
                    data={['', ...crops.map(crop => crop.name).filter(matches)]}
                    keyExtractor={(item, index) => `${item}-${index}`}
                    renderItem={({item}) => pickerRow(
                        item ? getCropName(item, lang) : t('prices.allCrops'),
                        item ? selectedCrop === item : !isCropFilterActive,
                        () => { setSelectedCrop(item); closePickers(); }
                    )}
                />
            </Sheet>

            {/* Date picker */}
            {showDatePicker && (
                Platform.OS === 'ios' ? (
                    <Modal visible transparent animationType="slide">
                        <View style={{flex: 1, justifyContent: 'flex-end', backgroundColor: c.overlay}}>
                            <View style={{backgroundColor: c.surface, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, padding: spacing.lg}}>
                                <DateTimePicker
                                    key={tempPickerDate.toISOString()}
                                    value={tempPickerDate}
                                    mode="date"
                                    display="inline"
                                    maximumDate={new Date()}
                                    onChange={onDatePickerChange}
                                />
                                <View style={{flexDirection: 'row', gap: 10, marginTop: 12}}>
                                    <AppButton label={t('prices.cancel')} variant="secondary" onPress={() => setShowDatePicker(false)} style={{flex: 1}}/>
                                    <AppButton label={t('prices.confirm')} onPress={onConfirmDateIOS} style={{flex: 1}}/>
                                </View>
                            </View>
                        </View>
                    </Modal>
                ) : (
                    <DateTimePicker
                        testID="dateTimePicker"
                        value={tempPickerDate}
                        mode="date"
                        onChange={onDatePickerChange}
                        maximumDate={new Date()}
                    />
                )
            )}
        </View>
    );
}
