import { ReceivedNotificationInfo, useCanteen } from '@/context/CanteenContext';
import {
  configureNotificationHandler,
  resolveNotificationRoute,
  triggerOrderVibration,
} from '@/services/notifications';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

// Pastikan handler notifikasi foreground teregistrasi sejak modul dimuat.
configureNotificationHandler();

/**
 * Mengelola siklus notifikasi untuk kondisi:
 * - Foreground: addNotificationReceivedListener + banner in-app & getaran perangkat
 * - Background: addNotificationResponseReceivedListener
 * - Terminated (cold start): useLastNotificationResponse
 *
 * Menampilkan banner notifikasi mengambang di semua platform (Android, iOS, & Web)
 * terutama saat pesanan selesai atau siap diambil/diantar.
 */
export const NotificationManager: React.FC = () => {
  const { lastNotification, setLastNotification, refreshPushRegistration } = useCanteen();
  const lastHandledIdRef = useRef<string | null>(null);
  const lastBannerIdRef = useRef<string | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [banner, setBanner] = useState<ReceivedNotificationInfo | null>(null);
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  // Registrasi ulang status izin & token secara non-blocking saat app dimulai.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    refreshPushRegistration(false);
  }, [refreshPushRegistration]);

  // Tampilkan banner mengambang saat ada notifikasi foreground baru
  useEffect(() => {
    if (!lastNotification || lastNotification.source !== 'foreground') return;
    if (lastBannerIdRef.current === lastNotification.id) return;
    lastBannerIdRef.current = lastNotification.id;

    setBanner(lastNotification);

    if (bannerTimerRef.current) {
      clearTimeout(bannerTimerRef.current);
    }
    bannerTimerRef.current = setTimeout(() => {
      setBanner(null);
      bannerTimerRef.current = null;
    }, 5200);
  }, [lastNotification]);

  useEffect(() => {
    return () => {
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
    };
  }, []);

  // Listener foreground & tap dari background/foreground
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      const { title, body, data } = notification.request.content;
      const payloadData = (data || {}) as Record<string, unknown>;

      if (payloadData.type === 'order_completed') {
        triggerOrderVibration('completed');
      } else if (payloadData.type === 'order_status') {
        triggerOrderVibration('ready');
      }

      setLastNotification({
        id: notification.request.identifier,
        title: title || 'Notifikasi Baru',
        body: body || '',
        data: payloadData,
        receivedAt: new Date().toISOString(),
        source: 'foreground',
      });
    });

    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const id = response.notification.request.identifier;
      if (lastHandledIdRef.current === id) return;
      lastHandledIdRef.current = id;

      const { title, body, data } = response.notification.request.content;
      setLastNotification({
        id,
        title: title || 'Notifikasi Dibuka',
        body: body || '',
        data: (data || {}) as Record<string, unknown>,
        receivedAt: new Date().toISOString(),
        source: 'tap',
      });

      const targetRoute = resolveNotificationRoute((data || {}) as Record<string, unknown>);
      router.push(targetRoute);
    });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, [setLastNotification]);

  // Penanganan kondisi terminated (app dibuka dari notifikasi saat sebelumnya tertutup penuh)
  useEffect(() => {
    if (Platform.OS === 'web' || !lastNotificationResponse) return;

    const id = lastNotificationResponse.notification.request.identifier;
    if (lastHandledIdRef.current === id) return;
    lastHandledIdRef.current = id;

    const { title, body, data } = lastNotificationResponse.notification.request.content;
    setLastNotification({
      id,
      title: title || 'Notifikasi Cold Start',
      body: body || '',
      data: (data || {}) as Record<string, unknown>,
      receivedAt: new Date().toISOString(),
      source: 'cold_start',
    });

    const targetRoute = resolveNotificationRoute((data || {}) as Record<string, unknown>);

    try {
      Notifications.clearLastNotificationResponse();
    } catch {
      // Abaikan jika platform tidak mendukung clearLastNotificationResponse
    }

    router.push(targetRoute);
  }, [lastNotificationResponse, setLastNotification]);

  if (!banner) return null;

  const isCompleted = banner.data?.type === 'order_completed';
  const isReady = banner.data?.type === 'order_status';

  return (
    <View pointerEvents="box-none" style={styles.overlayContainer}>
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => {
          const targetRoute = resolveNotificationRoute(banner.data);
          setBanner(null);
          router.push(targetRoute);
        }}
        style={[
          styles.bannerCard,
          isCompleted && styles.bannerCompleted,
          isReady && styles.bannerReady,
        ]}>
        <View style={styles.iconCircle}>
          <Text style={styles.iconText}>{isCompleted ? '🎉' : isReady ? '🔔' : '🍱'}</Text>
        </View>
        <View style={styles.textWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {banner.title}
          </Text>
          {banner.body ? (
            <Text style={styles.body} numberOfLines={2}>
              {banner.body}
            </Text>
          ) : null}
          <Text style={styles.hint}>
            {isCompleted ? '📳 Getar aktif • Ketuk untuk lihat tiket' : 'Ketuk untuk buka Antrean'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setBanner(null)}
          hitSlop={10}
          style={styles.closeBtn}>
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  overlayContainer: {
    position: 'absolute',
    top: Platform.OS === 'ios' ? 52 : Platform.OS === 'web' ? 16 : 36,
    left: 14,
    right: 14,
    zIndex: 9999,
    alignItems: 'center',
  },
  bannerCard: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#0f172a',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderColor: '#334155',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 12,
  },
  bannerCompleted: {
    backgroundColor: '#064e3b',
    borderColor: '#34d399',
  },
  bannerReady: {
    backgroundColor: '#7c2d12',
    borderColor: '#fb923c',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconText: {
    fontSize: 19,
  },
  textWrap: {
    flex: 1,
    gap: 1,
  },
  title: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '900',
  },
  body: {
    color: '#e2e8f0',
    fontSize: 11,
    lineHeight: 15,
  },
  hint: {
    color: '#a7f3d0',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  closeText: {
    color: '#cbd5e1',
    fontSize: 14,
    fontWeight: '900',
  },
});
