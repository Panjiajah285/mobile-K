import { useCanteen } from '@/context/CanteenContext';
import {
  configureNotificationHandler,
  resolveNotificationRoute,
} from '@/services/notifications';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

// Pastikan handler notifikasi foreground teregistrasi sejak modul dimuat.
configureNotificationHandler();

/**
 * Mengelola siklus notifikasi untuk kondisi:
 * - Foreground: addNotificationReceivedListener
 * - Background: addNotificationResponseReceivedListener
 * - Terminated (cold start): useLastNotificationResponse
 *
 * Komponen ini tidak merender UI apa pun dan membersihkan seluruh listener saat unmount.
 */
export const NotificationManager: React.FC = () => {
  const { setLastNotification, refreshPushRegistration } = useCanteen();
  const lastHandledIdRef = useRef<string | null>(null);
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  // Registrasi ulang status izin & token secara non-blocking saat app dimulai.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    refreshPushRegistration(false);
  }, [refreshPushRegistration]);

  // Listener foreground & tap dari background/foreground
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const receivedSubscription = Notifications.addNotificationReceivedListener((notification) => {
      const { title, body, data } = notification.request.content;
      setLastNotification({
        id: notification.request.identifier,
        title: title || 'Notifikasi Baru',
        body: body || '',
        data: (data || {}) as Record<string, unknown>,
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

  return null;
};

