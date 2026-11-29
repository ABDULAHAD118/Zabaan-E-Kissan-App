import React, {useCallback, useEffect, useRef, useState} from "react";
import {
    AppState,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
} from "react-native";
import {ThemedText} from "@/components/ThemedText";
import {useColorScheme} from "@/hooks/useColorScheme";
import {Ionicons} from "@expo/vector-icons";
import {AppButton, EmptyState, Sheet, TAB_BAR_SPACE, ThemedStatusBar, useColors} from "@/components/ui/kit";
import {fontFamilyFor, radius, spacing} from "@/utils/styles";
import * as Speech from 'expo-speech';
import {ChatThread, deleteChatThread, fetchChatThreads, fetchThreadMessages, sendChatMessage, sendChatMessageSocket} from "@/hooks/useApi";
import {useAuth} from "@/providers/AuthProvider";
import LocationPicker from "@/components/LocationPicker";
import VoiceInput from "@/components/VoiceInput";
import {useTranslation} from "react-i18next";
import {generateUUID} from "@/utils/uuid";
import {useLocalSearchParams, useRouter} from 'expo-router';
import {useLanguage} from "@/providers/LanguageProvider";
import Markdown from "react-native-markdown-display";
import {formatTime, getChatMarkdownStyles, sanitizeTextForSpeech} from "@/utils/helper";


interface Message {
    id: string;
    text: string;
    isUser: boolean;
    timestamp: Date;
}

export default function ChatScreen() {
    const colorScheme = useColorScheme() ?? "light";
    const {t} = useTranslation();
    const {language} = useLanguage();
    const params = useLocalSearchParams<{ scanPrompt?: string; scanNonce?: string }>();
    const lastConsumedScanNonceRef = useRef<string | null>(null);

    const [threadId, setThreadId] = useState(() => generateUUID());
    const {isGuest, usage, refreshUsage, showLimit, logout} = useAuth();
    const router = useRouter();
    const [showHistory, setShowHistory] = useState(false);
    const [threads, setThreads] = useState<ChatThread[] | null>(null);

    const [messages, setMessages] = useState<Message[]>([
        {
            id: '1',
            text: t('chat.welcomeMessage'),
            isUser: false,
            timestamp: new Date()
        }
    ]);
    const [inputText, setInputText] = useState("");
    const [isProcessing, setIsProcessing] = useState(false);
    const scrollViewRef = useRef<ScrollView>(null);
    const [showLocationPicker, setShowLocationPicker] = useState(false);
    const [locationEnabled, setLocationEnabled] = useState(false);
    const [latitude, setLatitude] = useState<number | null>(null);
    const [longitude, setLongitude] = useState<number | null>(null);
    const [locationAddress, setLocationAddress] = useState<string>("");
    const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
    const [preparingMessageId, setPreparingMessageId] = useState<string | null>(null);
    const [dotCount, setDotCount] = useState(1);
    const apiLanguage: 'english' | 'urdu' = language === 'ur' ? 'urdu' : 'english';
    const isUrdu = language === 'ur';

    const [keyboardOpen, setKeyboardOpen] = useState(false);
    useEffect(() => {
        const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
        const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
        return () => { show.remove(); hide.remove(); };
    }, []);

    useEffect(() => {
        if (!isProcessing) return;

        const interval = setInterval(() => {
            setDotCount(prev => (prev % 6) + 1);
        }, 500);

        return () => clearInterval(interval);
    }, [isProcessing]);

    useEffect(() => {
        const subscription = AppState.addEventListener('change', (nextState) => {
            if (nextState !== 'active') {
                void Speech.stop();
                setSpeakingMessageId(null);
                setPreparingMessageId(null);
            }
        });

        return () => {
            subscription.remove();
            void Speech.stop();
            setSpeakingMessageId(null);
            setPreparingMessageId(null);
        };
    }, []);

    useEffect(() => {
        if (scrollViewRef.current) {
            scrollViewRef.current.scrollToEnd({animated: true});
        }
    }, [messages]);

    const sendMessage = useCallback(async (rawText: string, useStreaming: boolean = true) => {
        if (!rawText.trim()) return;

        let queryText = rawText.trim();
        if (locationEnabled && latitude !== null && longitude !== null) {
            queryText = `${queryText} ${latitude} ${longitude}`;
        }

        const userMessage: Message = {
            id: Date.now().toString(),
            text: rawText.trim(),
            isUser: true,
            timestamp: new Date(),
        };

        setMessages((prev) => [...prev, userMessage]);
        const aiMessageId = (Date.now() + 1).toString();

        setMessages((prev) => [
            ...prev,
            {id: aiMessageId, text: "", isUser: false, timestamp: new Date()},
        ]);

        setInputText("");
        setIsProcessing(true);

        try {
            if (useStreaming) {
                sendChatMessageSocket(
                    queryText,
                    threadId,
                    apiLanguage,
                    (_, fullText) => {
                        setMessages((prev) =>
                            prev.map((msg) =>
                                msg.id === aiMessageId ? {...msg, text: fullText} : msg
                            )
                        );
                    },
                    (fullText) => {
                        setMessages((prev) =>
                            prev.map((msg) =>
                                msg.id === aiMessageId ? {...msg, text: fullText} : msg
                            )
                        );
                        setIsProcessing(false);
                        if (isGuest) void refreshUsage();
                    },
                    (error: Error & { code?: string }) => {
                        setIsProcessing(false);
                        let reply = t('chat.errorReply');
                        if (error.code === 'guest_limit') {
                            reply = t('auth.chatLimitReply');
                            showLimit('chat');
                            void refreshUsage();
                        } else if (error.code === 'auth_expired') {
                            reply = t('auth.sessionExpired');
                            void logout();
                        } else {
                            console.error("Streaming error:", error);
                        }
                        setMessages((prev) =>
                            prev.map((msg) => msg.id === aiMessageId ? {...msg, text: reply} : msg)
                        );
                    }
                );
            } else {
                const response = await sendChatMessage(queryText, threadId, apiLanguage);
                setMessages((prev) =>
                    prev.map((msg) =>
                        msg.id === aiMessageId
                            ? {...msg, text: response.response}
                            : msg
                    )
                );
                setIsProcessing(false);
            }
        } catch (error) {
            console.error("Chat API error:", error);
            setMessages((prev) =>
                prev.map((msg) =>
                    msg.id === aiMessageId
                        ? {
                            ...msg,
                            text: t('chat.errorReply'),
                        }
                        : msg
                )
            );
            setIsProcessing(false);
        }
    }, [apiLanguage, latitude, locationEnabled, longitude, threadId, t, isGuest, refreshUsage, showLimit, logout]);

    const handleSend = async (useStreaming: boolean = true) => {
        await sendMessage(inputText, useStreaming);
    };

    const speakText = async (text: string, messageId: string) => {
        try {
            if (speakingMessageId === messageId) {
                await Speech.stop();
                setSpeakingMessageId(null);
                setPreparingMessageId(null);
                return;
            }
            if (preparingMessageId === messageId) {
                return;
            }

            setPreparingMessageId(messageId);
            await Speech.stop();

            const cleanText = sanitizeTextForSpeech(text);
            if (!cleanText) {
                setPreparingMessageId(null);
                return;
            }

            const hasUrdu = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(cleanText);

            Speech.speak(cleanText, {
                voice: 'ur-In-language',
                language: hasUrdu ? 'ur-PK' : 'en-US',
                pitch: 1,
                rate: 1,
                onStart: () => {
                    setPreparingMessageId(null);
                    setSpeakingMessageId(messageId);
                },
                onDone: () => {
                    setPreparingMessageId(null);
                    setSpeakingMessageId(null);
                },
                onStopped: () => {
                    setPreparingMessageId(null);
                    setSpeakingMessageId(null);
                },
                onError: () => {
                    setPreparingMessageId(null);
                    setSpeakingMessageId(null);
                },
            });
        } catch (error) {
            console.error('Speech error:', error);
            setPreparingMessageId(null);
            setSpeakingMessageId(null);
        }
    };

    useEffect(() => {
        const encodedPrompt = typeof params.scanPrompt === 'string' ? params.scanPrompt : '';
        const incomingNonce = typeof params.scanNonce === 'string' ? params.scanNonce : '';

        if (!encodedPrompt || !incomingNonce) return;
        if (lastConsumedScanNonceRef.current === incomingNonce) return;
        if (isProcessing) return;

        // Backward compatible: old builds may pass encoded prompt, new builds pass plain text.
        let normalizedPrompt: string;
        try {
            normalizedPrompt = decodeURIComponent(encodedPrompt);
        } catch {
            normalizedPrompt = encodedPrompt;
        }

        if (!normalizedPrompt.trim()) return;
        lastConsumedScanNonceRef.current = incomingNonce;
        void sendMessage(normalizedPrompt, true);
    }, [params.scanPrompt, params.scanNonce, isProcessing, sendMessage]);


    const {c} = useColors();

    const startNewChat = () => {
        void Speech.stop();
        setThreadId(generateUUID());
        setMessages([{id: '1', text: t('chat.welcomeMessage'), isUser: false, timestamp: new Date()}]);
        setInputText("");
        setShowHistory(false);
    };

    const openHistory = async () => {
        setShowHistory(true);
        if (isGuest) return;
        setThreads(null);
        try {
            setThreads(await fetchChatThreads());
        } catch {
            setThreads([]);
        }
    };

    const openThread = async (id: string) => {
        setShowHistory(false);
        try {
            const history = await fetchThreadMessages(id);
            void Speech.stop();
            setThreadId(id);
            setMessages(history.map((m, i) => ({
                id: `${id}-${i}`,
                text: m.message,
                isUser: m.sender === 'user',
                timestamp: new Date(m.timestamp),
            })));
        } catch (e) {
            console.error('Failed to load chat', e);
        }
    };

    const removeThread = async (id: string) => {
        setThreads(prev => prev?.filter(th => th.thread_id !== id) ?? null);
        try {
            await deleteChatThread(id);
            if (id === threadId) startNewChat();
        } catch (e) {
            console.error('Failed to delete chat', e);
        }
    };

    const chatsLeft = isGuest && usage ? Math.max(0, usage.chat.limit - usage.chat.used) : null;
    const markdownStyles = getChatMarkdownStyles(colorScheme, isUrdu);
    const showSuggestions = messages.length === 1 && !isProcessing;
    const suggestions = [t('chat.suggestion1'), t('chat.suggestion2'), t('chat.suggestion3')];
    const canSend = Boolean(inputText.trim()) && !isProcessing;

    return (
        <KeyboardAvoidingView
            style={{flex: 1, backgroundColor: c.background}}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 80 : 0}
        >
            <ThemedStatusBar/>
            {/* Header */}
            <View style={{paddingTop: 56, paddingHorizontal: spacing.md, paddingBottom: 12, backgroundColor: c.background, borderBottomWidth: 1, borderBottomColor: c.divider}}>
                <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
                    <View style={{width: 44, height: 44, borderRadius: 22, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center'}}>
                        <Ionicons name="leaf" size={22} color={c.buttonText}/>
                    </View>
                    <View style={{flex: 1}}>
                        <ThemedText style={{fontSize: 18, fontWeight: '700', color: c.text}}>{t('chat.title')}</ThemedText>
                        <View style={{flexDirection: 'row', alignItems: 'center', gap: 6}}>
                            <View style={{width: 8, height: 8, borderRadius: 4, backgroundColor: c.success}}/>
                            <ThemedText style={{fontSize: 12, color: c.success}}>{t('chat.online')}</ThemedText>
                        </View>
                    </View>
                    <TouchableOpacity onPress={startNewChat} accessibilityLabel={t('auth.newChat')}
                                      style={{width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border}}>
                        <Ionicons name="create-outline" size={20} color={c.primary}/>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={openHistory} accessibilityLabel={t('auth.chatHistory')}
                                      style={{width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border}}>
                        <Ionicons name="time-outline" size={20} color={c.primary}/>
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={() => setShowLocationPicker(true)}
                        accessibilityLabel={t('chat.location')}
                        style={{width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
                            backgroundColor: locationEnabled ? c.highlight : c.surface, borderWidth: 1, borderColor: locationEnabled ? c.primary : c.border}}
                    >
                        <Ionicons name={locationEnabled ? "location" : "location-outline"} size={20} color={c.primary}/>
                    </TouchableOpacity>
                </View>
                {locationEnabled && latitude !== null && longitude !== null && (
                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 12, paddingVertical: 6, backgroundColor: c.highlight, borderRadius: radius.pill, alignSelf: 'flex-start', maxWidth: '100%'}}>
                        <Ionicons name="location" size={14} color={c.primary}/>
                        <ThemedText style={{fontSize: 12, color: c.primary, flexShrink: 1}} numberOfLines={1}>
                            {locationAddress || `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`}
                        </ThemedText>
                        <TouchableOpacity
                            hitSlop={10}
                            accessibilityLabel={t('common.close')}
                            onPress={() => {
                                setLocationEnabled(false);
                                setLatitude(null);
                                setLongitude(null);
                                setLocationAddress("");
                            }}
                        >
                            <Ionicons name="close-circle" size={16} color={c.primary}/>
                        </TouchableOpacity>
                    </View>
                )}
            </View>

            {/* Messages */}
            <ScrollView
                ref={scrollViewRef}
                style={{flex: 1}}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{padding: spacing.md, paddingBottom: spacing.lg}}
            >
                {messages.map((message) => {
                    const isLast = message.id === messages[messages.length - 1].id;
                    const typing = !message.isUser && !message.text && isProcessing && isLast;
                    if (!message.isUser && !message.text && !typing) return null;
                    return (
                        <View key={message.id} style={{marginBottom: 12, alignItems: message.isUser ? 'flex-end' : 'flex-start'}}>
                            <View style={{
                                maxWidth: '86%',
                                backgroundColor: message.isUser ? c.primary : c.surface,
                                borderWidth: message.isUser ? 0 : 1,
                                borderColor: c.border,
                                paddingVertical: 10,
                                paddingHorizontal: 14,
                                borderRadius: 20,
                                borderBottomRightRadius: message.isUser ? 6 : 20,
                                borderBottomLeftRadius: message.isUser ? 20 : 6,
                            }}>
                                {message.isUser ? (
                                    <ThemedText style={{fontSize: 15, color: c.buttonText}}>{message.text}</ThemedText>
                                ) : typing ? (
                                    <View style={{flexDirection: 'row', alignItems: 'center', gap: 5, paddingVertical: 6}} accessibilityLabel={t('chat.thinking')}>
                                        {[0, 1, 2].map(i => (
                                            <View key={i} style={{width: 8, height: 8, borderRadius: 4, backgroundColor: c.primary, opacity: dotCount % 3 === i ? 1 : 0.3}}/>
                                        ))}
                                    </View>
                                ) : (
                                    <Markdown style={markdownStyles}>{message.text}</Markdown>
                                )}
                            </View>

                            {!typing && (
                                <View style={{flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingHorizontal: 4}}>
                                    <ThemedText style={{fontSize: 11, color: c.textTertiary}}>{formatTime(message.timestamp)}</ThemedText>
                                    {!message.isUser && message.text ? (
                                        <TouchableOpacity
                                            onPress={() => speakText(message.text, message.id)}
                                            disabled={preparingMessageId === message.id}
                                            hitSlop={10}
                                            accessibilityLabel={speakingMessageId === message.id ? 'Stop' : 'Read aloud'}
                                            style={{flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999,
                                                backgroundColor: speakingMessageId === message.id ? c.errorSoft : c.highlight}}
                                        >
                                            {preparingMessageId === message.id ? (
                                                <ActivityIndicator size="small" color={c.primary}/>
                                            ) : (
                                                <Ionicons
                                                    name={speakingMessageId === message.id ? "stop" : "volume-high"}
                                                    size={14}
                                                    color={speakingMessageId === message.id ? c.onErrorSoft : c.primary}
                                                />
                                            )}
                                        </TouchableOpacity>
                                    ) : null}
                                </View>
                            )}
                        </View>
                    );
                })}

                {showSuggestions && (
                    <View style={{marginTop: 8}}>
                        <ThemedText style={{fontSize: 13, color: c.textSecondary, marginBottom: 8}}>{t('chat.tryAsking')}</ThemedText>
                        {suggestions.map(q => (
                            <TouchableOpacity key={q} onPress={() => void sendMessage(q, true)} activeOpacity={0.75}
                                              style={{flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start', maxWidth: '100%',
                                                  backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, borderRadius: radius.lg,
                                                  paddingHorizontal: 14, paddingVertical: 10, marginBottom: 8}}>
                                <Ionicons name="sparkles-outline" size={16} color={c.accentDark}/>
                                <ThemedText style={{fontSize: 14, color: c.text, flexShrink: 1}}>{q}</ThemedText>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}
            </ScrollView>

            {/* Input */}
            <View style={{paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: keyboardOpen ? 8 : TAB_BAR_SPACE - 6, backgroundColor: c.background}}>
                {chatsLeft !== null && (
                    <TouchableOpacity onPress={() => router.push({pathname: '/auth', params: {mode: 'signup'}})} style={{alignSelf: 'center', marginBottom: 6}}>
                        <ThemedText style={{fontSize: 12, color: chatsLeft === 0 ? c.error : c.textSecondary}}>
                            {t('auth.guestChatsLeft', {left: chatsLeft, limit: usage!.chat.limit})} · <ThemedText style={{fontSize: 12, fontWeight: '700', color: c.primary}}>{t('auth.signup')}</ThemedText>
                        </ThemedText>
                    </TouchableOpacity>
                )}
                <View style={{flexDirection: 'row', alignItems: 'flex-end', gap: 8}}>
                    <TextInput
                        style={{
                            flex: 1,
                            minHeight: 50,
                            maxHeight: 120,
                            backgroundColor: c.surface,
                            borderWidth: 1,
                            borderColor: c.border,
                            borderRadius: 25,
                            paddingHorizontal: 18,
                            // Nastaliq's line is ~38px at 15px; trim padding so the box stays 50px like English
                            paddingTop: isUrdu ? 6 : 13,
                            paddingBottom: isUrdu ? 6 : 13,
                            fontSize: 15,
                            fontFamily: fontFamilyFor(400, isUrdu),
                            color: c.text,
                            textAlign: isUrdu ? 'right' : 'left',
                            writingDirection: isUrdu ? 'rtl' : 'ltr'
                        }}
                        placeholder={t('chat.inputPlaceholder')}
                        placeholderTextColor={c.textTertiary}
                        value={inputText}
                        onChangeText={setInputText}
                        multiline
                        autoCorrect={false}
                        autoCapitalize="sentences"
                        maxLength={500}
                    />
                    {canSend ? (
                        <TouchableOpacity
                            style={{width: 50, height: 50, borderRadius: 25, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center'}}
                            onPress={() => handleSend(true)}
                            accessibilityLabel={t('chat.send')}
                            activeOpacity={0.8}
                        >
                            <Ionicons name="send" size={20} color={c.buttonText}/>
                        </TouchableOpacity>
                    ) : (
                        <VoiceInput onTranscript={setInputText} disabled={isProcessing}/>
                    )}
                </View>
            </View>

            <Sheet visible={showHistory} onClose={() => setShowHistory(false)} title={t('auth.chatHistory')}>
                {isGuest ? (
                    <EmptyState icon="lock-closed-outline" title={t('auth.historyLoginHint')}>
                        <AppButton label={t('auth.login')} onPress={() => { setShowHistory(false); router.push('/auth'); }}/>
                    </EmptyState>
                ) : threads === null ? (
                    <ActivityIndicator color={c.primary} style={{paddingVertical: 40}}/>
                ) : threads.length === 0 ? (
                    <EmptyState icon="chatbubbles-outline" title={t('auth.noChats')}/>
                ) : (
                    <ScrollView style={{maxHeight: 440}}>
                        {threads.map(th => (
                            <TouchableOpacity key={th.thread_id} onPress={() => openThread(th.thread_id)} activeOpacity={0.7}
                                              style={{flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.divider,
                                                  backgroundColor: th.thread_id === threadId ? c.highlight : 'transparent', paddingHorizontal: 8, borderRadius: radius.sm}}>
                                <Ionicons name="chatbubble-ellipses-outline" size={20} color={c.primary}/>
                                <View style={{flex: 1}}>
                                    <ThemedText style={{fontSize: 15, fontWeight: '600', color: c.text}} numberOfLines={1}>{th.title}</ThemedText>
                                    <ThemedText style={{fontSize: 12, color: c.textSecondary}} numberOfLines={1}>
                                        {new Date(th.updated_at).toLocaleDateString('en-GB')} · {th.last_message.replace(/[#*_`>]/g, '')}
                                    </ThemedText>
                                </View>
                                <TouchableOpacity onPress={() => removeThread(th.thread_id)} hitSlop={10} accessibilityLabel={t('common.delete')}>
                                    <Ionicons name="trash-outline" size={18} color={c.textTertiary}/>
                                </TouchableOpacity>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                )}
                {!isGuest && <AppButton label={t('auth.newChat')} icon="add" variant="secondary" onPress={startNewChat} style={{marginTop: 12}}/>}
            </Sheet>

            <LocationPicker
                visible={showLocationPicker}
                onClose={() => setShowLocationPicker(false)}
                onLocationSelect={(lat, lng, address) => {
                    setLatitude(lat);
                    setLongitude(lng);
                    setLocationAddress(address || '');
                    setLocationEnabled(true);
                    setShowLocationPicker(false);
                }}
                initialLocation={latitude !== null && longitude !== null ? {latitude, longitude} : undefined}
            />
        </KeyboardAvoidingView>
    );
}
