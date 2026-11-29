import React from 'react';
import { Image, Modal, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { ThemedText } from './ThemedText';
import { useLanguage } from '@/providers/LanguageProvider';
import { useColors } from '@/components/ui/kit';
import { radius } from '@/utils/styles';

const LANGUAGES = [
  { id: 'en', label: 'English', hint: 'Continue in English', short: 'En' },
  { id: 'ur', label: 'اردو', hint: 'اردو میں جاری رکھیں', short: 'ار' },
];

export default function LanguageModal() {
  const { showLanguageModal, setShowLanguageModal, setLanguage, language } = useLanguage();
  const { c } = useColors();
  const { t } = useTranslation();

  return (
    <Modal visible={showLanguageModal} transparent animationType="fade" statusBarTranslucent
           onRequestClose={() => setShowLanguageModal(false)}>
      <View style={{ flex: 1, backgroundColor: c.overlay, justifyContent: 'center', padding: 24 }}>
        <View style={{ backgroundColor: c.surface, borderRadius: radius.xl, padding: 24, width: '100%', maxWidth: 420, alignSelf: 'center' }}>
          <Image source={require('@/assets/images/icon.png')} style={{ width: 72, height: 72, borderRadius: 20, alignSelf: 'center', marginBottom: 16 }} />
          <ThemedText style={{ fontSize: 22, fontWeight: '700', color: c.text, textAlign: 'center' }}>{t('languageModal.title')}</ThemedText>
          <ThemedText style={{ fontSize: 15, color: c.textSecondary, textAlign: 'center', marginTop: 4 }}>
            {t('languageModal.subtitle')}
          </ThemedText>
          <ThemedText style={{ fontSize: 15, color: c.textSecondary, textAlign: 'center', marginBottom: 16 }}>
            زبان منتخب کریں
          </ThemedText>

          <View style={{ gap: 12 }}>
            {LANGUAGES.map((lang) => {
              const on = language === lang.id;
              return (
                <TouchableOpacity
                  key={lang.id}
                  onPress={() => void setLanguage(lang.id)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: radius.lg, borderWidth: 1.5,
                    borderColor: on ? c.primary : c.border, backgroundColor: on ? c.highlight : c.surface }}
                >
                  <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: c.primary, alignItems: 'center', justifyContent: 'center' }}>
                    <ThemedText style={{ fontSize: 16, fontWeight: '700', color: c.buttonText }}>{lang.short}</ThemedText>
                  </View>
                  <View style={{ flex: 1 }}>
                    <ThemedText style={{ fontSize: 18, fontWeight: '700', color: c.text }}>{lang.label}</ThemedText>
                    <ThemedText style={{ fontSize: 13, color: c.textSecondary }}>{lang.hint}</ThemedText>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={28} color={c.primary} />
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </Modal>
  );
}
