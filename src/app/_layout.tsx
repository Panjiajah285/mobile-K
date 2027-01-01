import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useColorScheme } from 'react-native';

import { AppFlowManager } from '@/components/AppFlowManager';
import { CanteenProvider } from '@/context/CanteenContext';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <CanteenProvider>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <AppFlowManager>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="inspirasi"
              options={{
                headerShown: true,
                title: 'Inspirasi Menu Kantin',
                headerBackTitle: 'Kembali',
              }}
            />
          </Stack>
        </AppFlowManager>
      </ThemeProvider>
    </CanteenProvider>
  );
}
