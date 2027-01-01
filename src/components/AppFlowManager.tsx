import AppTabs from '@/components/app-tabs';
import { AuthWelcomeScreen } from '@/components/AuthWelcomeScreen';
import { GlobalLoadingOverlay } from '@/components/GlobalLoadingOverlay';
import { NotificationManager } from '@/components/NotificationManager';
import { OnboardingScreen } from '@/components/OnboardingScreen';
import { SplashScreenView } from '@/components/SplashScreenView';
import { useCanteen } from '@/context/CanteenContext';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

interface AppFlowManagerProps {
  children?: React.ReactNode;
}

export function AppFlowManager({ children }: AppFlowManagerProps) {
  const {
    user,
    hasCompletedOnboarding,
    completeOnboarding,
    isAppLoading,
    appLoadingMessage,
  } = useCanteen();

  const [isSplashActive, setIsSplashActive] = useState(true);
  const [isGuestExploring, setIsGuestExploring] = useState(false);

  // If user logs in, reset guest exploring flag
  if (user && isGuestExploring) {
    setIsGuestExploring(false);
  }

  // 1. Splash Screen Phase
  if (isSplashActive) {
    return (
      <View style={styles.fullScreen}>
        <SplashScreenView onFinish={() => setIsSplashActive(false)} />
      </View>
    );
  }

  // 2. Onboarding Phase (For New Users)
  if (!hasCompletedOnboarding) {
    return (
      <View style={styles.fullScreen}>
        <OnboardingScreen onComplete={completeOnboarding} />
        <GlobalLoadingOverlay visible={isAppLoading} message={appLoadingMessage} />
      </View>
    );
  }

  // 3. Authentication Phase (If not logged in and not exploring as guest)
  if (!user && !isGuestExploring) {
    return (
      <View style={styles.fullScreen}>
        <AuthWelcomeScreen
          onSuccess={() => { }}
          onExploreGuest={() => setIsGuestExploring(true)}
        />
        <GlobalLoadingOverlay visible={isAppLoading} message={appLoadingMessage} />
      </View>
    );
  }

  // 4. Main App (Stack Navigator / AppTabs)
  return (
    <View style={styles.fullScreen}>
      {children ?? <AppTabs />}
      <NotificationManager />
      <GlobalLoadingOverlay visible={isAppLoading} message={appLoadingMessage} />
    </View>
  );
}

const styles = StyleSheet.create({
  fullScreen: {
    flex: 1,
  },
});
