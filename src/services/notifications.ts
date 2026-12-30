import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export const NOTIFICATION_STORAGE_KEYS = {
  PUSH_TOKEN: '@smartcanteen_expo_push_token_v1',
  ENABLED: '@smartcanteen_notifications_enabled_v1',
  PERMISSION_STATUS: '@smartcanteen_notification_permission_v1',
};

export type AppRoutePath = '/' | '/antrean' | '/pengelola' | '/pengaturan' | '/explore';

export interface NotificationPayloadData {
  screen?: string;
  route?: string;
  type?: 'order_created' | 'order_status' | 'promo' | 'test' | string;
  orderId?: string;
  queueNumber?: string;
  [key: string]: unknown;
}

export interface PushRegistrationResult {
  token: string | null;
  permissionStatus: 'granted' | 'denied' | 'undetermined' | 'unavailable';
  isDevice: boolean;
  reason?: string;
}

const DEFAULT_CHANNEL_ID = 'default';
const ORDERS_CHANNEL_ID = 'orders';

/**
 * Konfigurasi perilaku notifikasi saat aplikasi sedang berjalan di foreground.
 * Dijalankan hanya di native (iOS/Android), aman untuk web.
 */
let isHandlerConfigured = false;
export function configureNotificationHandler() {
  if (Platform.OS === 'web' || isHandlerConfigured) return;
  isHandlerConfigured = true;

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

/**
 * Membuat channel notifikasi Android (wajib untuk Android 8+, dan agar prompt izin Android 13+ muncul).
 */
export async function ensureAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;

  await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
    name: 'Notifikasi Umum',
    importance: AndroidImportance.DEFAULT,
    vibrationPattern: [0, 200, 150, 200],
    lightColor: '#FF5E1E',
  });

  await Notifications.setNotificationChannelAsync(ORDERS_CHANNEL_ID, {
    name: 'Status Pesanan & Antrean',
    description: 'Pemberitahuan pesanan masuk, sedang dimasak, dan siap diambil.',
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#FF5E1E',
    sound: 'default',
  });
}

/**
 * Meminta izin notifikasi dan mengambil Expo Push Token dari perangkat.
 * Menyimpan token & status izin ke AsyncStorage.
 */
export async function registerForPushNotificationsAsync(
  requestIfNeeded: boolean = true
): Promise<PushRegistrationResult> {
  if (Platform.OS === 'web') {
    await savePermissionStatus('unavailable');
    return {
      token: null,
      permissionStatus: 'unavailable',
      isDevice: false,
      reason: 'Push notification native tidak tersedia di browser web. Gunakan perangkat Android/iOS.',
    };
  }

  try {
    await ensureAndroidNotificationChannels();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted' && requestIfNeeded) {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
        },
      });
      finalStatus = status;
    }

    const mappedStatus: PushRegistrationResult['permissionStatus'] =
      finalStatus === 'granted'
        ? 'granted'
        : finalStatus === 'denied'
        ? 'denied'
        : 'undetermined';

    await savePermissionStatus(mappedStatus);

    if (mappedStatus !== 'granted') {
      return {
        token: null,
        permissionStatus: mappedStatus,
        isDevice: Device.isDevice,
        reason:
          mappedStatus === 'denied'
            ? 'Izin notifikasi ditolak. Aktifkan kembali di Pengaturan perangkat.'
            : 'Izin notifikasi belum diberikan.',
      };
    }

    if (!Device.isDevice) {
      return {
        token: null,
        permissionStatus: 'granted',
        isDevice: false,
        reason: 'Izin diberikan! Namun Expo Push Token hanya dapat diterbitkan pada perangkat fisik (bukan emulator/simulator).',
      };
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

    if (!projectId) {
      return {
        token: null,
        permissionStatus: 'granted',
        isDevice: true,
        reason: 'EAS projectId belum ditemukan di app.json (extra.eas.projectId).',
      };
    }

    const tokenResponse = await Notifications.getExpoPushTokenAsync({ projectId });
    const pushToken = tokenResponse.data;

    await savePushToken(pushToken);

    return {
      token: pushToken,
      permissionStatus: 'granted',
      isDevice: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      token: null,
      permissionStatus: 'undetermined',
      isDevice: Device.isDevice,
      reason: `Gagal registrasi push token: ${message}. Catatan: remote push di Android memerlukan Development Build (bukan Expo Go).`,
    };
  }
}

/**
 * Mengirim notifikasi lokal langsung di perangkat (berguna untuk pengujian foreground/background
 * dan update status pesanan di Expo Go maupun Development Build).
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  data: NotificationPayloadData = {},
  delaySeconds: number = 0
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;

    await ensureAndroidNotificationChannels();

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: 'default',
      },
      trigger:
        delaySeconds > 0
          ? {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: delaySeconds,
              channelId: ORDERS_CHANNEL_ID,
            }
          : null,
    });
    return id;
  } catch (error) {
    console.log('Error scheduling local notification:', error);
    return null;
  }
}

/**
 * Mengirim push notification melalui Expo Push Service API.
 * Catatan: Di lingkungan produksi, pengiriman idealnya dilakukan dari server backend
 * agar token tidak diekspos ke klien lain.
 */
export async function sendExpoPushNotification(
  expoPushToken: string,
  title: string,
  body: string,
  data: NotificationPayloadData = {}
): Promise<{ success: boolean; error?: string; ticket?: unknown }> {
  if (!expoPushToken || !expoPushToken.startsWith('ExponentPushToken')) {
    return {
      success: false,
      error: 'Format Expo Push Token tidak valid.',
    };
  }

  try {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: expoPushToken,
        sound: 'default',
        title,
        body,
        data,
        channelId: ORDERS_CHANNEL_ID,
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${JSON.stringify(result)}`,
      };
    }

    return {
      success: true,
      ticket: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/**
 * Mendaftarkan Expo Push Token ke backend lokal (server.js) jika URL server dikonfigurasi.
 * Opsional & aman: tidak melempar error jika backend lokal belum dijalankan.
 */
export async function syncPushTokenWithBackend(
  backendUrl: string | null,
  pushToken: string,
  authToken?: string | null
): Promise<boolean> {
  if (!backendUrl || !pushToken) return false;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const res = await fetch(`${backendUrl.replace(/\/$/, '')}/api/notifications/register`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        expoPushToken: pushToken,
        platform: Platform.OS,
        deviceName: Device.modelName || Device.deviceName || 'Unknown Device',
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Memetakan payload data notifikasi ke route Expo Router yang valid.
 */
export function resolveNotificationRoute(data?: Record<string, unknown> | null): AppRoutePath {
  if (!data) return '/antrean';

  const rawTarget =
    (typeof data.screen === 'string' && data.screen) ||
    (typeof data.route === 'string' && data.route) ||
    '';

  const allowedRoutes: AppRoutePath[] = ['/', '/antrean', '/pengelola', '/pengaturan', '/explore'];
  if (allowedRoutes.includes(rawTarget as AppRoutePath)) {
    return rawTarget as AppRoutePath;
  }

  switch (data.type) {
    case 'order_created':
    case 'order_status':
      return '/antrean';
    case 'merchant_order':
      return '/pengelola';
    case 'promo':
      return '/';
    case 'settings':
    case 'test':
      return '/pengaturan';
    default:
      return '/antrean';
  }
}

export async function savePushToken(token: string | null): Promise<void> {
  try {
    if (token) {
      await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEYS.PUSH_TOKEN, token);
    } else {
      await AsyncStorage.removeItem(NOTIFICATION_STORAGE_KEYS.PUSH_TOKEN);
    }
  } catch (e) {
    console.log('Error saving push token:', e);
  }
}

export async function loadPushToken(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEYS.PUSH_TOKEN);
  } catch {
    return null;
  }
}

export async function saveNotificationsEnabled(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEYS.ENABLED, enabled ? 'true' : 'false');
  } catch (e) {
    console.log('Error saving notifications preference:', e);
  }
}

export async function loadNotificationsEnabled(): Promise<boolean> {
  try {
    const val = await AsyncStorage.getItem(NOTIFICATION_STORAGE_KEYS.ENABLED);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

export async function savePermissionStatus(
  status: PushRegistrationResult['permissionStatus']
): Promise<void> {
  try {
    await AsyncStorage.setItem(NOTIFICATION_STORAGE_KEYS.PERMISSION_STATUS, status);
  } catch (e) {
    console.log('Error saving permission status:', e);
  }
}
