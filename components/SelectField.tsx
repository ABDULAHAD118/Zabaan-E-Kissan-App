import React, {useMemo, useState} from "react";
import {ActivityIndicator, FlatList, TextInput, TouchableOpacity, View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {ThemedText} from "@/components/ThemedText";
import {Sheet, useColors} from "@/components/ui/kit";
import {fontFamilyFor, radius} from "@/utils/styles";

type IconName = React.ComponentProps<typeof Ionicons>['name'];
export type SelectOption = { value: string; label: string; hint?: string };

/** Bottom sheet with a search box and a list of options. */
export function PickerSheet({visible, onClose, title, options, selected, onSelect, loading}: {
    visible: boolean; onClose: () => void; title: string; options: SelectOption[];
    selected?: string; onSelect: (value: string) => void; loading?: boolean;
}) {
    const {c} = useColors();
    const {t} = useTranslation();
    const [query, setQuery] = useState('');
    const q = query.trim().toLowerCase();
    const shown = useMemo(
        () => (q ? options.filter(o => o.label.toLowerCase().includes(q) || o.hint?.includes(q)) : options),
        [options, q],
    );
    const close = () => { setQuery(''); onClose(); };

    return (
        <Sheet visible={visible} onClose={close} title={title}>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.surfaceVariant, borderRadius: radius.md, paddingHorizontal: 12, marginBottom: 10}}>
                <Ionicons name="search" size={18} color={c.textTertiary}/>
                <TextInput value={query} onChangeText={setQuery} placeholder={t('common.search')} placeholderTextColor={c.textTertiary}
                           autoCorrect={false} style={{flex: 1, height: 46, color: c.text, fontSize: 15, fontFamily: fontFamilyFor(400, false)}}/>
            </View>
            {loading ? <ActivityIndicator color={c.primary} style={{marginVertical: 24}}/> : (
                <FlatList
                    style={{maxHeight: 420}}
                    keyboardShouldPersistTaps="handled"
                    data={shown}
                    keyExtractor={(o) => o.value}
                    initialNumToRender={20}
                    ListEmptyComponent={<ThemedText style={{textAlign: 'center', color: c.textSecondary, marginVertical: 20}}>{t('auth.noResults')}</ThemedText>}
                    renderItem={({item}) => {
                        const on = item.value === selected;
                        return (
                            <TouchableOpacity onPress={() => { onSelect(item.value); close(); }} activeOpacity={0.7}
                                              accessibilityRole="button" accessibilityState={{selected: on}}
                                              style={{flexDirection: 'row', alignItems: 'center', minHeight: 50, paddingHorizontal: 8, borderRadius: radius.sm,
                                                  backgroundColor: on ? c.successSoft : 'transparent'}}>
                                <ThemedText style={{flex: 1, fontSize: 16, color: on ? c.primary : c.text, fontWeight: on ? '600' : '400'}}>{item.label}</ThemedText>
                                {item.hint ? <ThemedText style={{fontSize: 14, color: c.textSecondary, marginRight: 8}}>{item.hint}</ThemedText> : null}
                                {on && <Ionicons name="checkmark" size={20} color={c.primary}/>}
                            </TouchableOpacity>
                        );
                    }}
                />
            )}
        </Sheet>
    );
}

/** Form field that looks like a text input but opens a searchable list. */
export function SelectField({label, icon, value, placeholder, options, onSelect, error, disabled, loading}: {
    label: string; icon: IconName; value: string; placeholder: string; options: SelectOption[];
    onSelect: (value: string) => void; error?: string; disabled?: boolean; loading?: boolean;
}) {
    const {c} = useColors();
    const [open, setOpen] = useState(false);
    const current = options.find(o => o.value === value);

    return (
        <View style={{marginBottom: 14, opacity: disabled ? 0.55 : 1}}>
            <ThemedText style={{fontSize: 14, fontWeight: '600', color: c.text, marginBottom: 6}}>{label}</ThemedText>
            <TouchableOpacity onPress={() => setOpen(true)} disabled={disabled} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel={label}
                              style={{flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 54, paddingHorizontal: 14, borderRadius: radius.md,
                                  backgroundColor: c.surface, borderWidth: 1.5, borderColor: error ? c.error : c.border}}>
                <Ionicons name={icon} size={20} color={c.textSecondary}/>
                <ThemedText style={{flex: 1, fontSize: 16, color: current ? c.text : c.textTertiary}} numberOfLines={1}>
                    {current?.label ?? placeholder}
                </ThemedText>
                {loading ? <ActivityIndicator size="small" color={c.textSecondary}/> : <Ionicons name="chevron-down" size={18} color={c.textSecondary}/>}
            </TouchableOpacity>
            {error ? <ThemedText style={{fontSize: 13, color: c.error, marginTop: 4}}>{error}</ThemedText> : null}
            <PickerSheet visible={open} onClose={() => setOpen(false)} title={label} options={options} selected={value} onSelect={onSelect} loading={loading}/>
        </View>
    );
}
