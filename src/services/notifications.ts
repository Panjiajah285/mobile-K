import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform, Vibration } from 'react-native';

export const NOTIFICATION_STORAGE_KEYS = {
  PUSH_TOKEN: '@smartcanteen_expo_push_token_v1',
  ENABLED: '@smartcanteen_notifications_enabled_v1',
  PERMISSION_STATUS: '@smartcanteen_notification_permission_v1',
};

export type AppRoutePath = '/' | '/antrean' | '/pengelola' | '/pengaturan' | '/explore';

export interface NotificationPayloadData {
  screen?: string;
  route?: string;
  type?: 'order_created' | 'order_status' | 'order_completed' | 'promo' | 'test' | string;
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
const ORDERS_COMPLETED_CHANNEL_ID = 'orders-completed';

export const VIBRATION_PATTERNS = {
  tap: [0, 40],
  ready: [0, 250, 140, 250],
  completed: [0, 380, 150, 380, 150, 560],
} as const;

/**
 * Memicu getaran perangkat lintas platform (Android, iOS, & Web)
 * saat ada pembaruan / penyelesaian pesanan.
 */
export function triggerOrderVibration(type: 'tap' | 'ready' | 'completed' = 'completed'): void {
  try {
    const pattern = VIBRATION_PATTERNS[type];

    if (Platform.OS === 'web') {
      const nav = globalThis.navigator as { vibrate?: (p: number | number[]) => boolean } | undefined;
      if (nav?.vibrate) {
        // Web navigator.vibrate expects durations without leading 0 delay
        const webPattern = type === 'tap' ? 40 : pattern.slice(1);
        nav.vibrate(webPattern);
      }
      return;
    }

    if (Platform.OS === 'ios') {
      // iOS mengabaikan durasi kustom pada array Vibration.vibrate, jadi rangkai pulse berulang
      Vibration.vibrate();
      if (type === 'ready') {
        setTimeout(() => Vibration.vibrate(), 550);
      } else if (type === 'completed') {
        setTimeout(() => Vibration.vibrate(), 550);
        setTimeout(() => Vibration.vibrate(), 1100);
      }
      return;
    }

    // Android mendukung pola getar penuh [delay, vibrate, pause, vibrate, ...]
    Vibration.vibrate([...pattern]);
  } catch (error) {
    console.log('Vibration error:', error);
  }
}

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
    description: 'Pemberitahuan pesanan masuk, sedang dimasak, dan siap diambil/diantar.',
    importance: AndroidImportance.MAX,
    vibrationPattern: [...VIBRATION_PATTERNS.ready],
    lightColor: '#FF5E1E',
    sound: 'default',
    enableVibrate: true,
  });

  await Notifications.setNotificationChannelAsync(ORDERS_COMPLETED_CHANNEL_ID, {
    name: 'Pesanan Selesai (Getar Kuat)',
    description: 'Getaran dan notifikasi khusus ketika pesanan telah selesai.',
    importance: AndroidImportance.MAX,
    vibrationPattern: [...VIBRATION_PATTERNS.completed],
    lightColor: '#10B981',
    sound: 'default',
    enableVibrate: true,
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
  delaySeconds: number = 0,
  priorityChannel: 'orders' | 'completed' = 'orders'
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') return null;

    await ensureAndroidNotificationChannels();

    const channelId =
      priorityChannel === 'completed' ? ORDERS_COMPLETED_CHANNEL_ID : ORDERS_CHANNEL_ID;
    const vibratePattern =
      priorityChannel === 'completed'
        ? [...VIBRATION_PATTERNS.completed]
        : [...VIBRATION_PATTERNS.ready];

    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: 'default',
        vibrate: vibratePattern,
        priority: Notifications.AndroidNotificationPriority.MAX,
      },
      trigger:
        delaySeconds > 0
          ? {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: delaySeconds,
              channelId,
            }
          : Platform.OS === 'android'
          ? { channelId }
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
    case 'order_completed':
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
