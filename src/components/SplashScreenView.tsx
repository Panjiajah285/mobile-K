import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as SplashScreen from 'expo-splash-screen';
import { SmartKantinLogo } from './SmartKantinLogo';
import { useCanteen } from '@/context/CanteenContext';

interface SplashScreenViewProps {
  onFinish: () => void;
  minDurationMs?: number;
}

const { width } = Dimensions.get('window');

const LOADING_STATUSES = [
  'Menyiapkan kantin untukmu...',
  'Sedang memuat menu favoritmu...',
  'Menyiapkan layanan kantin terbaik...',
  'Hampir siap...',
];

export const SplashScreenView: React.FC<SplashScreenViewProps> = ({
  onFinish,
  minDurationMs = 2100,
}) => {
  const { activeTheme } = useCanteen();
  const [statusText, setStatusText] = useState(LOADING_STATUSES[0]);

  // Animation values
  const logoScale = useRef(new Animated.Value(0.6)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const contentFade = useRef(new Animated.Value(0)).current;
  const contentTranslateY = useRef(new Animated.Value(20)).current;
  const containerFade = useRef(new Animated.Value(1)).current;
  const progressAnim = useRef(new Animated.Value(0)).current;

  // Dots bounce animation
  const dot1 = useRef(new Animated.Value(0)).current;
  const dot2 = useRef(new Animated.Value(0)).current;
  const dot3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Hide native OS splash screen once our animated React Native splash is mounted
    SplashScreen.hideAsync().catch(() => {});

    // 1. Entrance animation (Logo zoom-in + fade-in spring)
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        friction: 5,
        tension: 40,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Text & Content fade-in
    Animated.parallel([
      Animated.timing(contentFade, {
        toValue: 1,
        duration: 700,
        delay: 300,
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslateY, {
        toValue: 0,
        duration: 700,
        delay: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    // 3. Loading progress bar
    Animated.timing(progressAnim, {
      toValue: 1,
      duration: minDurationMs - 400,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: false,
    }).start();

    // 4. Staggered Dots Loop
    const createDotLoop = (dotVal: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(dotVal, {
            toValue: -8,
            duration: 320,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(dotVal, {
            toValue: 0,
            duration: 320,
            easing: Easing.in(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.delay(300),
        ])
      );
    };

    const d1 = createDotLoop(dot1, 0);
    const d2 = createDotLoop(dot2, 160);
    const d3 = createDotLoop(dot3, 320);

    d1.start();
    d2.start();
    d3.start();

    // 5. Rotate status text
    const textTimer1 = setTimeout(() => {
      setStatusText(LOADING_STATUSES[1]);
    }, 750);

    const textTimer2 = setTimeout(() => {
      setStatusText(LOADING_STATUSES[2]);
    }, 1450);

    // 6. Complete and fade out after minDurationMs
    const finishTimer = setTimeout(() => {
      Animated.timing(containerFade, {
        toValue: 0,
        duration: 400,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }).start(() => {
        onFinish();
      });
    }, minDurationMs);

    return () => {
      clearTimeout(textTimer1);
      clearTimeout(textTimer2);
      clearTimeout(finishTimer);
      d1.stop();
      d2.stop();
      d3.stop();
    };
  }, [
    minDurationMs,
    onFinish,
    logoScale,
    logoOpacity,
    contentFade,
    contentTranslateY,
    progressAnim,
    containerFade,
    dot1,
    dot2,
    dot3,
  ]);

  const progressBarWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primaryDarkColor = activeTheme?.primaryDark || '#C2410C';

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: containerFade,
          backgroundColor: primaryColor,
        },
      ]}>
      {/* Decorative Background Elements */}
      <View
        style={[
          styles.decorativeGlow1,
          { backgroundColor: primaryDarkColor },
        ]}
      />
      <View style={styles.decorativeGlow2} />
      <View style={styles.decorativeCircle3} />

      <View style={styles.centerContent}>
        {/* Animated Logo */}
        <Animated.View
          style={{
            transform: [{ scale: logoScale }],
            opacity: logoOpacity,
          }}>
          <SmartKantinLogo size={100} showText={false} />
        </Animated.View>

        {/* Animated Typography */}
        <Animated.View
          style={[
            styles.textBlock,
            {
              opacity: contentFade,
              transform: [{ translateY: contentTranslateY }],
            },
          ]}>
          <View style={styles.brandRow}>
            <Text style={styles.brandSmart}>Smart</Text>
            <Text style={styles.brandKantin}>Kantin</Text>
          </View>
          <Text style={styles.tagline}>Pesan Mudah, Makan Nikmat!</Text>

          {/* Badge Layanan */}
          <View style={styles.serviceBadge}>
            <Text style={styles.serviceBadgeIcon}>✨</Text>
            <Text style={styles.serviceBadgeText}>Kantin Cerdas & Bebas Antre</Text>
          </View>
        </Animated.View>
      </View>

      {/* Bottom Loading Indicator Area */}
      <Animated.View style={[styles.bottomSection, { opacity: contentFade }]}>
        {/* Animated 3 Bouncing Dots */}
        <View style={styles.dotsRow}>
          <Animated.View style={[styles.dot, { transform: [{ translateY: dot1 }] }]} />
          <Animated.View style={[styles.dot, { transform: [{ translateY: dot2 }] }]} />
          <Animated.View style={[styles.dot, { transform: [{ translateY: dot3 }] }]} />
        </View>

        {/* Dynamic Status Text */}
        <Text style={styles.statusText}>{statusText}</Text>

        {/* Sleek Progress Bar */}
        <View style={styles.progressBarTrack}>
          <Animated.View
            style={[
              styles.progressBarFill,
              {
                width: progressBarWidth,
              },
            ]}
          />
        </View>

        {/* Footer info */}
        <Text style={styles.footerText}>
          Smart School Dining Experience • v2.0
        </Text>
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    zIndex: 9999,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Platform.OS === 'web' ? 40 : 60,
    paddingHorizontal: 24,
    overflow: 'hidden',
  },
  decorativeGlow1: {
    position: 'absolute',
    top: -120,
    right: -80,
    width: 320,
    height: 320,
    borderRadius: 160,
    opacity: 0.6,
  },
  decorativeGlow2: {
    position: 'absolute',
    bottom: -100,
    left: -100,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  decorativeCircle3: {
    position: 'absolute',
    top: '40%',
    left: -40,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  textBlock: {
    alignItems: 'center',
    marginTop: 22,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandSmart: {
    fontSize: 36,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  brandKantin: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FDE047',
    letterSpacing: -0.5,
    marginLeft: 2,
  },
  tagline: {
    fontSize: 15,
    fontWeight: '700',
    color: 'rgba(255, 255, 255, 0.95)',
    marginTop: 6,
    letterSpacing: 0.4,
  },
  serviceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 18,
    gap: 6,
  },
  serviceBadgeIcon: {
    fontSize: 12,
  },
  serviceBadgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  bottomSection: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 320,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    height: 20,
    marginBottom: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ffffff',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.95)',
    marginBottom: 14,
    textAlign: 'center',
    height: 18,
  },
  progressBarTrack: {
    width: Math.min(width * 0.65, 240),
    height: 5,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FDE047',
    borderRadius: 3,
  },
  footerText: {
    marginTop: 18,
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.75)',
    fontWeight: '500',
    letterSpacing: 0.2,
  },
});
