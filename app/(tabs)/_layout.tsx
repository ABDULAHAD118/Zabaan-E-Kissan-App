import {Redirect, Tabs, useFocusEffect, useRouter} from "expo-router";
import React, {useCallback, useEffect, useState} from "react";
import {Alert, BackHandler, Keyboard, TouchableOpacity, View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useTranslation} from "react-i18next";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import type {BottomTabBarProps} from "@react-navigation/bottom-tabs";
import {ThemedText} from "@/components/ThemedText";
import {useColors} from "@/components/ui/kit";
import {useAuth} from "@/providers/AuthProvider";
import {useLanguage} from "@/providers/LanguageProvider";

type IconName = React.ComponentProps<typeof Ionicons>['name'];
const ICONS: Record<string, [IconName, IconName]> = {
    index: ['home', 'home-outline'],
    chat: ['chatbubble-ellipses', 'chatbubble-ellipses-outline'],
    prices: ['stats-chart', 'stats-chart-outline'],
    settings: ['settings', 'settings-outline'],
};

function FloatingTabBar({state, descriptors, navigation}: BottomTabBarProps) {
    const {c} = useColors();
    const {t} = useTranslation();
    const router = useRouter();
    const insets = useSafeAreaInsets();
    const [keyboardOpen, setKeyboardOpen] = useState(false);

    useEffect(() => {
        const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
        return () => { show.remove(); hide.remove(); };
    }, []);

    if (keyboardOpen) return null;

    const renderTab = (route: typeof state.routes[number], index: number) => {
        const focused = state.index === index;
        const {options} = descriptors[route.key];
        const [on, off] = ICONS[route.name] ?? ['ellipse', 'ellipse-outline'];
        const onPress = () => {
            const event = navigation.emit({type: 'tabPress', target: route.key, canPreventDefault: true});
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };
        return (
            <TouchableOpacity key={route.key} onPress={onPress} accessibilityRole="tab" accessibilityState={{selected: focused}}
                              style={{flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6}}>
                <Ionicons name={focused ? on : off} size={22} color={focused ? c.primary : c.textTertiary}/>
                <ThemedText numberOfLines={1} style={{fontSize: 11, marginTop: 2, fontWeight: focused ? '600' : '400', color: focused ? c.primary : c.textTertiary}}>
                    {options.title}
                </ThemedText>
                <View style={{width: 4, height: 4, borderRadius: 2, marginTop: 2, backgroundColor: focused ? c.primary : 'transparent'}}/>
            </TouchableOpacity>
        );
    };

    return (
        <View pointerEvents="box-none" style={{position: 'absolute', left: 12, right: 12, bottom: Math.max(insets.bottom, 12)}}>
            <View style={{
                flexDirection: 'row', alignItems: 'center', height: 68, borderRadius: 26,
                backgroundColor: c.surface, borderWidth: 1, borderColor: c.border,
                shadowColor: c.shadow, shadowOffset: {width: 0, height: 6}, shadowOpacity: 0.12, shadowRadius: 16, elevation: 10,
            }}>
                {state.routes.slice(0, 2).map((r, i) => renderTab(r, i))}
                <View style={{width: 72, alignItems: 'center'}}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={t('tabs.scan')}
                        onPress={() => router.navigate({pathname: '/', params: {scan: String(Date.now())}})}
                        style={{
                            width: 62, height: 62, borderRadius: 31, marginTop: -30,
                            backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center',
                            borderWidth: 5, borderColor: c.background,
                        }}
                    >
                        <Ionicons name="scan" size={26} color={c.buttonText}/>
                    </TouchableOpacity>
                    <ThemedText style={{fontSize: 11, fontWeight: '600', color: c.primary, marginTop: 2}}>{t('tabs.scan')}</ThemedText>
                </View>
                {state.routes.slice(2).map((r, i) => renderTab(r, i + 2))}
            </View>
        </View>
    );
}

export default function TabLayout() {
    const {t} = useTranslation();
    const {user, hasChosen} = useAuth();
    const {showLanguageModal} = useLanguage();

    useFocusEffect(
        useCallback(() => {
            const onBackPress = () => {
                Alert.alert(
                    t('common.confirm'),
                    t('common.exitConfirm'),
                    [
                        {text: t('common.cancel'), style: "cancel"},
                        {text: t('common.yes'), onPress: () => BackHandler.exitApp()},
                    ],
                    {cancelable: true}
                );
                return true;
            };
            const subscription = BackHandler.addEventListener("hardwareBackPress", onBackPress);
            return () => subscription.remove();
        }, [t])
    );

    // First run: pick a language, then log in / sign up / continue as guest
    if (!user && !hasChosen && !showLanguageModal) return <Redirect href={{pathname: "/auth", params: {mode: "signup"}}}/>;

    return (
        <Tabs tabBar={(props) => <FloatingTabBar {...props}/>} screenOptions={{headerShown: false, lazy: false}}>
            <Tabs.Screen name="index" options={{title: t('tabs.home')}}/>
            <Tabs.Screen name="chat" options={{title: t('tabs.chat')}}/>
            <Tabs.Screen name="prices" options={{title: t('tabs.prices')}}/>
            <Tabs.Screen name="settings" options={{title: t('tabs.settings')}}/>
        </Tabs>
    );
}
