import React, { useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCanteen } from '@/context/CanteenContext';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const { width } = Dimensions.get('window');

interface SlideData {
  id: number;
  badge: string;
  badgeColor: string;
  badgeBg: string;
  title: string;
  highlight: string;
  description: string;
  icon: string;
  cardContent: {
    title: string;
    subtitle: string;
    tags: string[];
    extraBadge?: string;
  };
}

const SLIDES: SlideData[] = [
  {
    id: 1,
    badge: '⚡ PESAN TANPA ANTRE',
    badgeColor: '#ea580c',
    badgeBg: '#fff7ed',
    title: 'Pesan Makanan Kantin\nDengan Sangat Mudah',
    highlight: 'Pesan Mudah',
    description:
      'Pilih hidangan dan minuman favorit dari stan kantin langsung dari ponselmu. Makanan siap hangat tepat waktu saat istirahat tiba!',
    icon: '🍱',
    cardContent: {
      title: 'Ayam Geprek Sambal Bawang + Es Teh',
      subtitle: 'Stan 1 - Dapur Bu Siti • Pesan dari Kelas',
      tags: ['⏱️ Siap 5 Mnt', '⭐ 4.9 Terlaris', '✓ 100% Halal'],
      extraBadge: '🔥 Diskon 20%',
    },
  },
  {
    id: 2,
    badge: '🍳 KITCHEN DISPLAY REAL-TIME',
    badgeColor: '#0284c7',
    badgeBg: '#f0f9ff',
    title: 'Pantau Antrean Pesanan\nSecara Langsung',
    highlight: 'Pantau Langsung',
    description:
      'Lacak proses pesanan dapur secara real-time: Menunggu ➔ Dimasak ➔ Siap Diambil. Notifikasi panggilan otomatis saat pesanan siap!',
    icon: '⏱️',
    cardContent: {
      title: 'Antrean #A-08 • Nasi Bakso Spesial',
      subtitle: 'Stan 2 - Dapur Mas Min • Status: Dimasak 🍳',
      tags: ['⏳ Est. 3 Menit Lagi', '🔔 Panggilan Otomatis', '📍 Ambil di Stan 2'],
      extraBadge: '⚡ Live Tracking',
    },
  },
  {
    id: 3,
    badge: '💳 DIGITAL SMARTPAY',
    badgeColor: '#059669',
    badgeBg: '#ecfdf5',
    title: 'Nikmati Pembayaran Digital\nMelalui SmartPay',
    highlight: 'Bayar Praktis',
    description:
      'Transaksi cashless aman, cepat, dan higienis tanpa repot cari uang kembalian. Dapatkan cashback 10% dan kumpulkan reward poin setiap kali jajan!',
    icon: '💳',
    cardContent: {
      title: 'SmartPay Dompet Digital Sekolah',
      subtitle: 'Saldo Aktif: Rp 75.000 • Tap RFID / QR Instant',
      tags: ['🎁 Cashback 10%', '⚡ 1-Detik Beres', '🛡️ Terenkripsi Aman'],
      extraBadge: '✨ Reward Poin',
    },
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const { activeTheme } = useCanteen();
  const [currentIndex, setCurrentIndex] = useState(0);
  const scrollRef = useRef<any>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primaryDarkColor = activeTheme?.primaryDark || '#C2410C';

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      const nextIndex = currentIndex + 1;
      scrollRef.current?.scrollTo({ x: nextIndex * width, animated: true });
      setCurrentIndex(nextIndex);
    } else {
      onComplete();
    }
  };

  const handleScroll = (event: any) => {
    const offsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / width);
    if (index !== currentIndex && index >= 0 && index < SLIDES.length) {
      setCurrentIndex(index);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.header}>
        <View style={styles.logoMiniRow}>
          <Text style={styles.logoMiniIcon}>🍱</Text>
          <Text style={styles.logoMiniText}>
            Smart<Text style={{ color: primaryColor }}>Kantin</Text>
          </Text>
        </View>

        <TouchableOpacity
          onPress={onComplete}
          style={styles.skipButton}
          activeOpacity={0.7}>
          <Text style={styles.skipButtonText}>Lewati</Text>
        </TouchableOpacity>
      </View>

      {/* Slide Swiper Area */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
          useNativeDriver: false,
          listener: handleScroll,
        })}
        scrollEventThrottle={16}
        style={styles.slider}>
        {SLIDES.map((slide) => {
          return (
            <View key={slide.id} style={[styles.slide, { width }]}>
              {/* Illustration Visual Card */}
              <View style={styles.illustrationWrapper}>
                <View
                  style={[
                    styles.illustrationBackgroundBlob,
                    { backgroundColor: `${slide.badgeColor}15` },
                  ]}
                />
                
                <View style={styles.mainEmojiCircle}>
                  <Text style={styles.mainEmoji}>{slide.icon}</Text>
                  <View style={[styles.miniFloatingBadge, { backgroundColor: slide.badgeColor }]}>
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '900' }}>
                      0{slide.id}
                    </Text>
                  </View>
                </View>

                {/* Simulated Modern App Feature Card */}
                <View style={styles.featureCard}>
                  <View style={styles.featureCardHeader}>
                    <View style={[styles.badgePill, { backgroundColor: slide.badgeBg }]}>
                      <Text style={[styles.badgePillText, { color: slide.badgeColor }]}>
                        {slide.badge}
                      </Text>
                    </View>
                    {slide.cardContent.extraBadge ? (
                      <View style={styles.extraBadge}>
                        <Text style={styles.extraBadgeText}>
                          {slide.cardContent.extraBadge}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text style={styles.cardTitle}>{slide.cardContent.title}</Text>
                  <Text style={styles.cardSubtitle}>{slide.cardContent.subtitle}</Text>

                  <View style={styles.tagsRow}>
                    {slide.cardContent.tags.map((tag, i) => (
                      <View key={i} style={styles.tagChip}>
                        <Text style={styles.tagChipText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              {/* Title & Description */}
              <View style={styles.textContainer}>
                <Text style={styles.title}>{slide.title}</Text>
                <Text style={styles.description}>{slide.description}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {/* Bottom Controls Bar */}
      <View style={styles.footer}>
        {/* Animated Pagination Indicators */}
        <View style={styles.paginationRow}>
          {SLIDES.map((_, i) => {
            const isActive = i === currentIndex;
            return (
              <View
                key={i}
                style={[
                  styles.paginationDot,
                  isActive
                    ? [styles.paginationDotActive, { backgroundColor: primaryColor }]
                    : styles.paginationDotInactive,
                ]}
              />
            );
          })}
        </View>

        {/* Action Button */}
        <View style={styles.actionBtnContainer}>
          {currentIndex === SLIDES.length - 1 ? (
            <TouchableOpacity
              onPress={onComplete}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: primaryColor,
                  shadowColor: primaryDarkColor,
                },
              ]}
              activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>Mulai Sekarang 🚀</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.navRow}>
              <TouchableOpacity
                onPress={onComplete}
                style={styles.textOnlyBtn}
                activeOpacity={0.7}>
                <Text style={styles.textOnlyBtnText}>Lewati</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleNext}
                style={[
                  styles.nextBtn,
                  {
                    backgroundColor: primaryColor,
                    shadowColor: primaryDarkColor,
                  },
                ]}
                activeOpacity={0.85}>
                <Text style={styles.nextBtnText}>Selanjutnya ➔</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingTop: Platform.OS === 'web' ? 16 : 8,
    paddingBottom: 12,
  },
  logoMiniRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoMiniIcon: {
    fontSize: 22,
  },
  logoMiniText: {
    fontSize: 18,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f1f5f9',
  },
  skipButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748b',
  },
  slider: {
    flex: 1,
  },
  slide: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  illustrationWrapper: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
    position: 'relative',
  },
  illustrationBackgroundBlob: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    zIndex: 0,
  },
  mainEmojiCircle: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
    borderWidth: 3,
    borderColor: '#f8fafc',
    marginBottom: -22,
  },
  mainEmoji: {
    fontSize: 52,
  },
  miniFloatingBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  featureCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    zIndex: 2,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
    gap: 8,
  },
  featureCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  extraBadge: {
    backgroundColor: '#fef3c7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  extraBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#b45309',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  cardSubtitle: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  tagChip: {
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tagChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#475569',
  },
  textContainer: {
    alignItems: 'center',
    paddingHorizontal: 8,
    marginTop: 10,
  },
  title: {
    fontSize: 24,
    fontWeight: '900',
    color: '#0f172a',
    textAlign: 'center',
    letterSpacing: -0.4,
    lineHeight: 32,
  },
  description: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    lineHeight: 20,
    marginTop: 10,
    paddingHorizontal: 12,
  },
  footer: {
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === 'web' ? 24 : 16,
    paddingTop: 12,
    gap: 18,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  paginationDot: {
    height: 7,
    borderRadius: 4,
  },
  paginationDotActive: {
    width: 24,
  },
  paginationDotInactive: {
    width: 7,
    backgroundColor: '#cbd5e1',
  },
  actionBtnContainer: {
    width: '100%',
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  textOnlyBtn: {
    paddingVertical: 14,
    paddingHorizontal: 18,
  },
  textOnlyBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
  },
  nextBtn: {
    flex: 1,
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  nextBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  primaryBtn: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
});
