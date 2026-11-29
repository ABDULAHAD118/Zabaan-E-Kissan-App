import React, {useMemo, useState} from "react";
import {TextInput, TouchableOpacity, View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {CountryCode, getExampleNumber, isSupportedCountry, isValidPhoneNumber} from "libphonenumber-js";
import examples from "libphonenumber-js/mobile/examples";
import {ThemedText} from "@/components/ThemedText";
import {PickerSheet} from "@/components/SelectField";
import {useColors} from "@/components/ui/kit";
import {useGeoCountries} from "@/hooks/useApi";
import {fontFamilyFor, radius} from "@/utils/styles";

/** National mobile number as people type it, e.g. PK -> "03012345678" (11 digits). */
export const exampleMobile = (country: string) => {
    if (!isSupportedCountry(country)) return '';
    return getExampleNumber(country as CountryCode, examples)?.formatNational().replace(/\D/g, '') ?? '';
};

export const isValidMobile = (digits: string, country: string) =>
    isSupportedCountry(country) && isValidPhoneNumber(digits, country as CountryCode);

/** Country-code picker + digits-only number capped at that country's mobile length. */
export function PhoneField({label, country, onCountryChange, value, onChange, error}: {
    label: string; country: string; onCountryChange: (code: string) => void;
    value: string; onChange: (digits: string) => void; error?: string;
}) {
    const {c} = useColors();
    const {t} = useTranslation();
    const [open, setOpen] = useState(false);
    const {data: countries = []} = useGeoCountries();
    const current = countries.find(x => x.code === country);
    const example = exampleMobile(country);
    const maxDigits = example.length || 15;

    const options = useMemo(() => countries
        .filter(x => isSupportedCountry(x.code))
        .map(x => ({value: x.code, label: `${x.flag}  ${x.name}`, hint: `+${x.dial.replace('-', ' ')}`})), [countries]);

    return (
        <View style={{marginBottom: 14}}>
            <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 6}}>{label}</ThemedText>
            <View style={{flexDirection: 'row', alignItems: 'center', minHeight: 54, borderRadius: radius.md, backgroundColor: c.surface,
                borderWidth: 1.5, borderColor: error ? c.error : c.border, overflow: 'hidden'}}>
                <TouchableOpacity onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={t('auth.selectCountryCode')}
                                  style={{flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'stretch', paddingHorizontal: 12,
                                      borderRightWidth: 1, borderRightColor: c.border, backgroundColor: c.surfaceVariant}}>
                    <ThemedText style={{fontSize: 18}}>{current?.flag ?? '🌐'}</ThemedText>
                    <ThemedText style={{fontSize: 15, fontWeight: '600', color: c.text}}>+{current?.dial.replace('-', ' ') ?? ''}</ThemedText>
                    <Ionicons name="chevron-down" size={14} color={c.textSecondary}/>
                </TouchableOpacity>
                <TextInput
                    value={value}
                    onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, maxDigits))}
                    keyboardType="number-pad"
                    textContentType="telephoneNumber"
                    autoComplete="tel"
                    placeholder={example}
                    placeholderTextColor={c.textTertiary}
                    style={{flex: 1, fontSize: 16, color: c.text, fontFamily: fontFamilyFor(400, false), paddingHorizontal: 12, paddingVertical: 12}}
                />
            </View>
            <ThemedText style={{fontSize: 13, color: error ? c.error : c.textSecondary, marginTop: 4}}>
                {error || t('auth.phoneDigits', {count: maxDigits})}
            </ThemedText>
            <PickerSheet visible={open} onClose={() => setOpen(false)} title={t('auth.selectCountryCode')} options={options} selected={country}
                         onSelect={(code) => { onCountryChange(code); onChange(value.slice(0, exampleMobile(code).length || 15)); }}/>
        </View>
    );
}
