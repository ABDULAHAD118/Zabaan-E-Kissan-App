import { Stack } from "expo-router";
import { QueryProvider } from "@/providers/QueryProvider";
import { LanguageProvider } from "@/providers/LanguageProvider";
import { ThemeProvider } from "@/providers/ThemeProvider";
import LanguageModal from "@/components/LanguageModal";
import GuestLimitSheet from "@/components/GuestLimitSheet";
import { AuthProvider, useAuth } from "@/providers/AuthProvider";
import { UpdateProvider } from "@/providers/UpdateProvider";
import "@/i18n/config";
import { useAppInitialization } from "@/hooks/useAppInitialization";
import {ActivityIndicator, View} from "react-native";
import {useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold} from "@expo-google-fonts/inter";
import {
  NotoNastaliqUrdu_400Regular,
  NotoNastaliqUrdu_500Medium,
  NotoNastaliqUrdu_600SemiBold,
  NotoNastaliqUrdu_700Bold,
} from "@expo-google-fonts/noto-nastaliq-urdu";
import {useColors} from "@/components/ui/kit";

function RootLayoutContent() {
  const isReady = useAppInitialization();
  const {c} = useColors();
  const {ready: authReady} = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold,
    NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_500Medium, NotoNastaliqUrdu_600SemiBold, NotoNastaliqUrdu_700Bold,
  });

  // If fonts fail to load, carry on with system fonts rather than block the app
  if (!isReady || !authReady || (!fontsLoaded && !fontError)) {
      return (
          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: c.background }}>
              <ActivityIndicator size="large" color={c.primary} />
          </View>
      );
  }

  return (
    <Stack screenOptions={{ contentStyle: { backgroundColor: c.background } }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="crop-detail" options={{ headerShown: false }} />
      <Stack.Screen name="scan-detail" options={{ headerShown: false }} />
      <Stack.Screen name="auth" options={{ headerShown: false, animation: 'slide_from_bottom' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <QueryProvider>
          <AuthProvider>
            <UpdateProvider>
              <RootLayoutContent />
              <GuestLimitSheet />
              <LanguageModal />
            </UpdateProvider>
          </AuthProvider>
        </QueryProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
