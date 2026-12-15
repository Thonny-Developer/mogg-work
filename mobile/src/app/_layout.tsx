import Ionicons from '@expo/vector-icons/Ionicons';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useReducedMotion } from 'react-native-reanimated';

import { persistOptions, queryClient } from '@/api/query';
import { useStore } from '@/store';
import { useAuth } from '@/store/auth';
import { startSession } from '@/store/session';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    ...Ionicons.font,
    'Onest-Medium': require('@expo-google-fonts/onest/500Medium/Onest_500Medium.ttf'),
    'Onest-SemiBold': require('@expo-google-fonts/onest/600SemiBold/Onest_600SemiBold.ttf'),
    'Onest-ExtraBold': require('@expo-google-fonts/onest/800ExtraBold/Onest_800ExtraBold.ttf'),
  });
  const hydrated = useStore((s) => s.hydrated);
  const onboarded = useStore((s) => s.onboarded);
  const sessionRead = useAuth((s) => s.ready);
  const reduced = useReducedMotion();
  const ready = (loaded || !!error) && hydrated && sessionRead;

  useEffect(() => {
    if (hydrated) startSession();
  }, [hydrated]);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              animation: reduced ? 'fade' : 'default',
              contentStyle: { backgroundColor: color.sky },
            }}
          >
            <Stack.Protected guard={onboarded} redirectTo="welcome">
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="vacancy/[id]" />
              <Stack.Screen name="company/[id]" />
              <Stack.Screen name="employer/[id]" />
              <Stack.Screen name="legal/[doc]" options={{ presentation: 'modal' }} />
            <Stack.Screen name="login" options={{ presentation: 'fullScreenModal' }} />
              <Stack.Screen name="employer/new" options={{ presentation: 'fullScreenModal' }} />
            </Stack.Protected>
            <Stack.Protected guard={!onboarded} redirectTo="(tabs)">
              <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
            </Stack.Protected>
          </Stack>
        </PersistQueryClientProvider>
      </KeyboardProvider>
    </GestureHandlerRootView>
  );
}
