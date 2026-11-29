import React, { useState } from 'react';
import {ActivityIndicator, Alert, Linking, Modal, TouchableOpacity, View} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ThemedText } from './ThemedText';
import { AppButton, useColors } from '@/components/ui/kit';
import { useTranslation } from 'react-i18next';
import {useMutation} from '@tanstack/react-query';
import {
    useAudioRecorder,
    useAudioRecorderState,
    AudioModule,
    RecordingPresets,
    setAudioModeAsync,
} from 'expo-audio';
import {useLanguage} from '@/providers/LanguageProvider';
import {transcribeAudio as transcribeAudioApi} from '@/hooks/useApi';

interface VoiceInputProps {
    onTranscript: (text: string) => void;
    disabled?: boolean;
}

export default function VoiceInput({ onTranscript, disabled = false }: VoiceInputProps) {
    const { t } = useTranslation();
    const {language} = useLanguage();

    const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const recorderState = useAudioRecorderState(audioRecorder);

    const [isProcessing, setIsProcessing] = useState(false);
    const apiLanguage: 'en-US' | 'ur-PK' = language === 'ur' ? 'ur-PK' : 'en-US';

    const transcribeMutation = useMutation({
        mutationFn: (uri: string) => transcribeAudioApi({uri, language: apiLanguage}),
        onSuccess: (transcribedText) => {
            onTranscript(transcribedText);
            setIsProcessing(false);
        },
        onError: (error: any) => {
            Alert.alert(
                t('common.error'),
                error?.message || t('chat.voiceTranscriptionFailed')
            );
            setIsProcessing(false);
        }
    });

    const ensureMicPermission = async (): Promise<boolean> => {
        const status = await AudioModule.requestRecordingPermissionsAsync();

        if (status.granted) {
            return true;
        }

        Alert.alert(
            t('chat.permissionDenied'),
            t('chat.micPermissionMessage'),
            [
                { text: t('common.cancel'), style: 'cancel' },
                { text: t('common.settings'), onPress: () => Linking.openSettings() },
            ]
        );

        return false;
    };

    const startRecording = async () => {
        try {
            setIsProcessing(true);

            const hasPermission = await ensureMicPermission();
            if (!hasPermission) {
                setIsProcessing(false);
                return;
            }

            await setAudioModeAsync({
                playsInSilentMode: true,
                allowsRecording: true,
            });

            await audioRecorder.prepareToRecordAsync();
            audioRecorder.record();

            setIsProcessing(false);
        } catch  {
            setIsProcessing(false);
            Alert.alert(t('common.error'), t('chat.failedToStartRecording'));
        }
    };
    const stopRecording = async () => {
        try {
            setIsProcessing(true);

            await audioRecorder.stop();

            const uri = audioRecorder.uri;
            if (!uri) throw new Error('No recording URI');

            transcribeMutation.mutate(uri);
        } catch {
            setIsProcessing(false);
            Alert.alert(t('common.error'), t('chat.failedToStopRecording'));
        }
    };

    const handleCancel = async () => {
        try {
            if (recorderState.isRecording) {
                await audioRecorder.stop();
            }
            setIsProcessing(false);
        } catch {
            setIsProcessing(false);
        }
    };

    const isRecording = recorderState.isRecording;
    const {c} = useColors();

    return (
        <>
            <TouchableOpacity
                style={{
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 50,
                    height: 50,
                    borderRadius: 25,
                    backgroundColor: isRecording ? c.error : c.accent,
                    opacity: disabled ? 0.5 : 1,
                }}
                onPress={isRecording ? stopRecording : startRecording}
                disabled={disabled || isProcessing}
                accessibilityLabel={t('chat.voiceInput')}
                activeOpacity={0.8}
            >
                {isProcessing ? (
                    <ActivityIndicator size="small" color={c.onAccent} />
                ) : (
                    <Ionicons name="mic" size={22} color={isRecording ? '#FFFFFF' : c.onAccent} />
                )}
            </TouchableOpacity>

            <Modal transparent visible={isRecording} animationType="fade" onRequestClose={handleCancel}>
                <View style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
                    <View style={{ backgroundColor: c.surface, borderRadius: 28, padding: 28, alignItems: 'center', width: '100%', maxWidth: 360 }}>
                        <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: c.errorSoft, alignItems: 'center', justifyContent: 'center' }}>
                            <View style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: c.error, alignItems: 'center', justifyContent: 'center' }}>
                                <Ionicons name="mic" size={32} color="#FFFFFF" />
                            </View>
                        </View>
                        <ThemedText style={{ fontSize: 18, fontWeight: '600', color: c.text, marginTop: 18 }}>
                            {isProcessing ? t('common.loading') : t('chat.listening')}
                        </ThemedText>
                        <ThemedText style={{ fontSize: 14, color: c.textSecondary, marginTop: 4, marginBottom: 20 }}>
                            {Math.floor((recorderState.durationMillis ?? 0) / 1000)}s
                        </ThemedText>
                        <AppButton label={t('chat.stopRecording')} icon="stop" variant="danger" onPress={stopRecording} disabled={isProcessing} style={{ alignSelf: 'stretch' }} />
                    </View>
                </View>
            </Modal>
        </>
    );
}
