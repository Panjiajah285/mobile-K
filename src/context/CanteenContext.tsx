import { DELIVERY_FEE, DeliveryMethod, INITIAL_MENU, INITIAL_ORDERS, MenuItem, Order, OrderItem } from '@/constants/canteenData';
import { THEME_PRESETS, ThemePreset, ThemePresetKey } from '@/constants/theme';
import { useAppLifecycle } from '@/hooks/useAppLifecycle';
import { apiGetMenuById, apiLogin, apiLogout, ApiResponse } from '@/services/api';
import {
  loadNotificationsEnabled,
  loadPushToken,
  PushRegistrationResult,
  registerForPushNotificationsAsync,
  saveNotificationsEnabled,
  scheduleLocalNotification,
  sendExpoPushNotification,
  triggerOrderVibration,
} from '@/services/notifications';
import { createJwtToken } from '@/utils/jwt';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppStateStatus } from 'react-native';

export interface CartItem extends OrderItem {
  image?: any;
}

export interface ReceivedNotificationInfo {
  id: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  receivedAt: string;
  source: 'foreground' | 'tap' | 'cold_start';
}

export interface UserAccount {
  username: string;
  name: string;
  role: 'siswa' | 'pengelola' | 'guest';
  detail: string;
  avatar?: string;
  themePreset?: ThemePresetKey;
  nim?: string;
  phone?: string;
  email?: string;
  majorOrClass?: string;
  stanName?: string;
  operatingHours?: string;
  dietaryPreference?: string;
  allergies?: string;
  soundAlerts?: boolean;
}

export interface DeliveryOptions {
  method: DeliveryMethod;
  location?: string;
  note?: string;
  fee?: number;
}

interface CanteenContextType {
  user: UserAccount | null;
  role: 'siswa' | 'pengelola';
  token: string | null;
  refreshToken: string | null;
  setRole: (role: 'siswa' | 'pengelola') => void;
  themePreset: ThemePresetKey;
  setThemePreset: (preset: ThemePresetKey) => void;
  activeTheme: ThemePreset;
  balance: number;
  menu: MenuItem[];
  cart: CartItem[];
  orders: Order[];
  login: (nameOrUser: string, nimOrPass: string, role: 'siswa' | 'pengelola') => Promise<boolean>;
  logout: () => Promise<void>;
  updateProfile: (updatedData: Partial<UserAccount>) => Promise<boolean>;
  updatePassword: (oldPass: string, newPass: string) => Promise<{ success: boolean; message: string }>;
  inspectMenuWithToken: (menuId?: string) => Promise<ApiResponse<MenuItem>>;
  topUpBalance: (amount: number, method: string) => boolean;
  addToCart: (item: MenuItem, note?: string) => void;
  removeFromCart: (itemId: string) => void;
  updateCartQty: (itemId: string, qty: number) => void;
  updateCartItemNote: (itemId: string, note: string) => void;
  clearCart: () => void;
  checkout: (
    paymentMethod: string,
    pickupSlot: string,
    studentName?: string,
    studentClass?: string,
    discountAmount?: number,
    deliveryOptions?: DeliveryOptions
  ) => string;
  updateOrderStatus: (orderId: string, status: Order['status']) => void;
  cancelOrder: (orderId: string) => boolean;
  updateStock: (menuId: string, delta: number) => void;
  addMenuItem: (item: Omit<MenuItem, 'id' | 'image'> & { image?: any }) => MenuItem;
  updateMenuItem: (menuId: string, updatedData: Partial<MenuItem>) => void;
  deleteMenuItem: (menuId: string) => void;
  toggleMenuAvailability: (menuId: string) => void;
  isInitialLoading: boolean;
  hasCompletedOnboarding: boolean;
  completeOnboarding: () => Promise<void>;
  resetOnboarding: () => Promise<void>;
  isAppLoading: boolean;
  appLoadingMessage: string;
  showAppLoading: (message?: string) => void;
  hideAppLoading: () => void;
  // Week 11 — Push Notification
  expoPushToken: string | null;
  notificationPermission: PushRegistrationResult['permissionStatus'];
  notificationsEnabled: boolean;
  lastNotification: ReceivedNotificationInfo | null;
  setLastNotification: (info: ReceivedNotificationInfo | null) => void;
  setNotificationsEnabled: (enabled: boolean) => Promise<void>;
  refreshPushRegistration: (requestPermission?: boolean) => Promise<PushRegistrationResult>;
  sendTestNotification: (route?: string) => Promise<{ success: boolean; message: string }>;
  // Week 12 — App Lifecycle & Persistence metadata
  appState: AppStateStatus;
  lastActiveAt: string | null;
  lastBackgroundAt: string | null;
  appTransitionCount: number;
  lastSyncedAt: string | null;
}

const STORAGE_KEYS = {
  USER: '@smartcanteen_user_v2',
  ORDERS: '@smartcanteen_orders_v2',
  MENU: '@smartcanteen_menu_v2',
  CART: '@smartcanteen_cart_v2',
  BALANCE: '@smartcanteen_balance_v2',
  TOKEN: '@smartcanteen_jwt_token_v2',
  REFRESH_TOKEN: '@smartcanteen_refresh_token_v2',
  THEME_PRESET: '@smartcanteen_theme_preset_v2',
  ONBOARDING_COMPLETED: '@smartcanteen_onboarding_completed_v2',
  LAST_ACTIVE_AT: '@smartcanteen_last_active_at_v2',
};

const DEFAULT_USER: UserAccount = {
  username: '202610192',
  name: 'Natania Oktaviani',
  role: 'siswa',
  detail: 'NIM: 202610192 (Kelas XII MIPA 2)',
  avatar: '🎓',
  themePreset: 'sunset',
  nim: '202610192',
  phone: '0812-9876-5432',
  email: 'natania.oktaviani@sekolah.sch.id',
  majorOrClass: 'Kelas XII MIPA 2',
  dietaryPreference: 'Pedas Sedang 🌶️',
  allergies: 'Tidak Ada Alergi',
  soundAlerts: true,
};

const CanteenContext = createContext<CanteenContextType | undefined>(undefined);

export const CanteenProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserAccount | null>(DEFAULT_USER);
  const [role, setRole] = useState<'siswa' | 'pengelola'>('siswa');
  const [themePreset, setThemePresetState] = useState<ThemePresetKey>('sunset');
  const [token, setToken] = useState<string | null>(() => createJwtToken(DEFAULT_USER, 3600, 'access'));
  const [refreshToken, setRefreshToken] = useState<string | null>(() => createJwtToken(DEFAULT_USER, 7 * 86400, 'refresh'));
  const [balance, setBalance] = useState<number>(50000);
  const [menu, setMenu] = useState<MenuItem[]>(INITIAL_MENU);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);

  // Onboarding & Loading State
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(false);
  const [isAppLoading, setIsAppLoading] = useState(false);
  const [appLoadingMessage, setAppLoadingMessage] = useState('Menyiapkan kantin untukmu...');

  // Week 11 — Push Notification State
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<PushRegistrationResult['permissionStatus']>('undetermined');
  const [notificationsEnabled, setNotificationsEnabledState] = useState<boolean>(true);
  const [lastNotification, setLastNotification] = useState<ReceivedNotificationInfo | null>(null);

  // Week 12 — Persistence sync metadata
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  // Refs untuk mencegah stale closure di callback yang ter-memoize
  const userRef = useRef(user);
  const tokenRef = useRef(token);
  const refreshTokenRef = useRef(refreshToken);
  const balanceRef = useRef(balance);
  const cartRef = useRef(cart);
  const ordersRef = useRef(orders);
  const menuRef = useRef(menu);
  const notificationsEnabledRef = useRef(notificationsEnabled);
  const expoPushTokenRef = useRef(expoPushToken);

  useEffect(() => {
    userRef.current = user;
  }, [user]);
  useEffect(() => {
    tokenRef.current = token;
  }, [token]);
  useEffect(() => {
    refreshTokenRef.current = refreshToken;
  }, [refreshToken]);
  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);
  useEffect(() => {
    cartRef.current = cart;
  }, [cart]);
  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);
  useEffect(() => {
    menuRef.current = menu;
  }, [menu]);
  useEffect(() => {
    notificationsEnabledRef.current = notificationsEnabled;
  }, [notificationsEnabled]);
  useEffect(() => {
    expoPushTokenRef.current = expoPushToken;
  }, [expoPushToken]);

  const setThemePreset = useCallback(async (preset: ThemePresetKey) => {
    setThemePresetState(preset);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.THEME_PRESET, preset);
    } catch (e) {
      console.log('Error saving theme preset:', e);
    }
  }, []);

  const activeTheme = useMemo(
    () => THEME_PRESETS[themePreset] || THEME_PRESETS.sunset,
    [themePreset]
  );

  // Week 12 — Save helpers (stabil dengan useCallback)
  const saveUser = useCallback(async (newUser: UserAccount | null) => {
    try {
      if (newUser) await AsyncStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(newUser));
      else await AsyncStorage.removeItem(STORAGE_KEYS.USER);
    } catch (e) {
      console.log('Error saving user:', e);
    }
  }, []);

  const saveTokens = useCallback(async (newToken: string | null, newRefreshToken: string | null) => {
    try {
      if (newToken) await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, newToken);
      else await AsyncStorage.removeItem(STORAGE_KEYS.TOKEN);

      if (newRefreshToken) await AsyncStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, newRefreshToken);
      else await AsyncStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    } catch (e) {
      console.log('Error saving tokens:', e);
    }
  }, []);

  const saveOrders = useCallback(async (newOrders: Order[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ORDERS, JSON.stringify(newOrders));
    } catch (e) {
      console.log('Error saving orders:', e);
    }
  }, []);

  const saveBalance = useCallback(async (newBal: number) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.BALANCE, JSON.stringify(newBal));
    } catch (e) {
      console.log('Error saving balance:', e);
    }
  }, []);

  const saveMenu = useCallback(async (newMenu: MenuItem[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.MENU, JSON.stringify(newMenu));
    } catch (e) {
      console.log('Error saving menu:', e);
    }
  }, []);

  const saveCart = useCallback(async (newCart: CartItem[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(newCart));
    } catch (e) {
      console.log('Error saving cart:', e);
    }
  }, []);

  // Load saved state from AsyncStorage on initial launch (dengan guard unmount)
  useEffect(() => {
    let isCancelled = false;

    const loadStoredData = async () => {
      try {
        const [
          storedOnboarding,
          storedUser,
          storedOrders,
          storedBalance,
          storedMenu,
          storedCart,
          storedToken,
          storedRefreshToken,
          storedTheme,
          storedPushToken,
          storedNotifEnabled,
        ] = await Promise.all([
          AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_COMPLETED),
          AsyncStorage.getItem(STORAGE_KEYS.USER),
          AsyncStorage.getItem(STORAGE_KEYS.ORDERS),
          AsyncStorage.getItem(STORAGE_KEYS.BALANCE),
          AsyncStorage.getItem(STORAGE_KEYS.MENU),
          AsyncStorage.getItem(STORAGE_KEYS.CART),
          AsyncStorage.getItem(STORAGE_KEYS.TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN),
          AsyncStorage.getItem(STORAGE_KEYS.THEME_PRESET),
          loadPushToken(),
          loadNotificationsEnabled(),
        ]);

        if (isCancelled) return;

        setHasCompletedOnboarding(storedOnboarding === 'true');
        setNotificationsEnabledState(storedNotifEnabled);
        if (storedPushToken) setExpoPushToken(storedPushToken);

        if (storedTheme && (storedTheme as ThemePresetKey) in THEME_PRESETS) {
          setThemePresetState(storedTheme as ThemePresetKey);
        }

        if (storedUser) {
          const parsedUser: UserAccount = JSON.parse(storedUser);
          setUser(parsedUser);
          if (parsedUser.themePreset && parsedUser.themePreset in THEME_PRESETS) {
            setThemePresetState(parsedUser.themePreset);
          }
          if (parsedUser.role === 'siswa' || parsedUser.role === 'pengelola') {
            setRole(parsedUser.role);
          }

          if (storedToken) {
            setToken(storedToken);
          } else {
            const newToken = createJwtToken(parsedUser, 3600, 'access');
            setToken(newToken);
            await AsyncStorage.setItem(STORAGE_KEYS.TOKEN, newToken);
          }
        } else if (storedOnboarding !== 'true') {
          setUser(null);
        }

        if (storedRefreshToken) {
          setRefreshToken(storedRefreshToken);
        }
        if (storedOrders) {
          setOrders(JSON.parse(storedOrders));
        }
        if (storedBalance) {
          setBalance(JSON.parse(storedBalance));
        }
        if (storedCart) {
          const parsedCart: CartItem[] = JSON.parse(storedCart);
          const mappedCart = parsedCart.map((c) => {
            const original = INITIAL_MENU.find((init) => init.id === c.id);
            const hasCustomUri =
              c.image && (typeof c.image === 'string' || (typeof c.image === 'object' && c.image.uri));
            return {
              ...c,
              image: hasCustomUri
                ? typeof c.image === 'string'
                  ? { uri: c.image }
                  : c.image
                : original?.image ?? c.image,
            };
          });
          setCart(mappedCart);
        }
        if (storedMenu) {
          const parsedMenu: MenuItem[] = JSON.parse(storedMenu);
          const mappedMenu = parsedMenu.map((m) => {
            const original = INITIAL_MENU.find((init) => init.id === m.id);
            const hasCustomUri =
              m.image && (typeof m.image === 'string' || (typeof m.image === 'object' && m.image.uri));
            return {
              ...m,
              image: hasCustomUri
                ? typeof m.image === 'string'
                  ? { uri: m.image }
                  : m.image
                : original
                  ? original.image
                  : m.image || require('@/assets/images/ayam-geprek.jpg'),
            };
          });
          setMenu(mappedMenu);
        }

        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        console.log('Error loading data from AsyncStorage:', err);
      } finally {
        if (!isCancelled) {
          setIsInitialLoading(false);
        }
      }
    };

    loadStoredData();

    return () => {
      isCancelled = true;
    };
  }, []);

  // Week 12 — Persist cart setiap ada perubahan (setelah initial load selesai)
  useEffect(() => {
    if (isInitialLoading) return;
    saveCart(cart);
  }, [cart, isInitialLoading, saveCart]);

  // Week 12 — AppState lifecycle monitoring & auto-persist saat background
  const handleAppForeground = useCallback(async () => {
    const nowIso = new Date().toISOString();
    setLastSyncedAt(nowIso);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_AT, nowIso);
    } catch {
      // ignore storage failure on resume
    }
  }, []);

  const handleAppBackground = useCallback(async () => {
    try {
      await Promise.all([
        saveCart(cartRef.current),
        saveOrders(ordersRef.current),
        saveBalance(balanceRef.current),
        AsyncStorage.setItem(STORAGE_KEYS.LAST_ACTIVE_AT, new Date().toISOString()),
      ]);
    } catch {
      // ignore storage failure on background
    }
  }, [saveBalance, saveCart, saveOrders]);

  const {
    appState,
    lastActiveAt,
    lastBackgroundAt,
    transitionCount: appTransitionCount,
  } = useAppLifecycle({
    onForeground: handleAppForeground,
    onBackground: handleAppBackground,
  });

  // Week 11 — Push Notification callbacks
  const refreshPushRegistration = useCallback(async (requestPermission: boolean = true) => {
    const result = await registerForPushNotificationsAsync(requestPermission);
    setNotificationPermission(result.permissionStatus);
    if (result.token) {
      setExpoPushToken(result.token);
    }
    return result;
  }, []);

  const setNotificationsEnabled = useCallback(async (enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    await saveNotificationsEnabled(enabled);
    if (enabled) {
      await refreshPushRegistration(true);
    }
  }, [refreshPushRegistration]);

  const sendTestNotification = useCallback(
    async (route: string = '/antrean'): Promise<{ success: boolean; message: string }> => {
      triggerOrderVibration('completed');
      const title = 'SmartCanteen — Pesanan Selesai! 🎉';
      const body = 'Simulasi getar & notifikasi pesanan selesai aktif! Ketuk untuk membuka Antrean.';

      setLastNotification({
        id: `test-${Date.now()}`,
        title,
        body,
        data: { type: 'order_completed', screen: route },
        receivedAt: new Date().toISOString(),
        source: 'foreground',
      });

      const localId = await scheduleLocalNotification(
        title,
        body,
        { type: 'order_completed', screen: route },
        0,
        'completed'
      );

      if (expoPushTokenRef.current) {
        const pushRes = await sendExpoPushNotification(
          expoPushTokenRef.current,
          'SmartCanteen — Push Test 🚀',
          'Push notification dari Expo Push Service berhasil terkirim!',
          { type: 'order_completed', screen: route }
        );
        if (pushRes.success) {
          return {
            success: true,
            message: 'Getar, Notifikasi lokal & Push Notification (Expo Push Service) berhasil dikirim!',
          };
        }
      }

      if (localId) {
        return {
          success: true,
          message: 'Getar & notifikasi pesanan selesai berhasil dikirim ke perangkat!',
        };
      }

      return {
        success: true,
        message: 'Simulasi getar & banner notifikasi ditampilkan! (Notifikasi OS memerlukan izin aktif di Android/iOS).',
      };
    },
    []
  );

  /**
   * 1. LOGIN DENGAN PENERBITAN JWT TOKEN (POST /api/auth/login)
   */
  const login = useCallback(
    async (nameInput: string, credentialInput: string, selectedRole: 'siswa' | 'pengelola'): Promise<boolean> => {
      const res = await apiLogin(nameInput, credentialInput, selectedRole);

      if (res.success && res.data) {
        const { user: loggedInUser, token: newAccessToken, refreshToken: newRefToken } = res.data;

        const fullUser: UserAccount = {
          ...loggedInUser,
          nim: selectedRole === 'siswa' ? credentialInput || '202610192' : undefined,
          phone: '0812-9876-5432',
          email:
            selectedRole === 'siswa'
              ? `${(nameInput || 'natania').toLowerCase().replace(/\s+/g, '.')}@sekolah.sch.id`
              : 'kantin.pusat@sekolah.sch.id',
          majorOrClass: selectedRole === 'siswa' ? 'Kelas XII MIPA 2' : undefined,
          stanName: selectedRole === 'pengelola' ? nameInput || 'Stan 1 - Dapur Bu Siti' : undefined,
          operatingHours: selectedRole === 'pengelola' ? '07.30 - 15.30 WIB' : undefined,
          dietaryPreference: 'Pedas Sedang 🌶️',
          allergies: 'Tidak Ada Alergi',
          soundAlerts: true,
        };

        setUser(fullUser);
        setRole(selectedRole);
        setToken(newAccessToken);
        setRefreshToken(newRefToken);

        await saveUser(fullUser);
        await saveTokens(newAccessToken, newRefToken);
        return true;
      }
      return false;
    },
    [saveTokens, saveUser]
  );

  /**
   * 3. LOGOUT DENGAN REFRESH TOKEN (POST /api/auth/logout)
   */
  const logout = useCallback(async () => {
    const res = await apiLogout(tokenRef.current);

    const nextRefreshedToken =
      res.refreshedToken ||
      createJwtToken(
        { username: 'guest', name: 'Tamu (Refreshed)', role: 'guest', detail: 'Sesi Refreshed' },
        1800,
        'access'
      );

    setUser(null);
    setToken(nextRefreshedToken);
    setRefreshToken(null);

    await saveUser(null);
    await saveTokens(nextRefreshedToken, null);
  }, [saveTokens, saveUser]);

  /**
   * UPDATE PROFILE PENGGUNA (MAHASISWA / PENGELOLA)
   */
  const updateProfile = useCallback(
    async (updatedData: Partial<UserAccount>): Promise<boolean> => {
      const currentUser = userRef.current;
      if (!currentUser) return false;

      const updatedRole = updatedData.role || currentUser.role;
      let newDetail = currentUser.detail;

      if (updatedRole === 'siswa') {
        const nimText = updatedData.nim || currentUser.nim || currentUser.username;
        const classText = updatedData.majorOrClass || currentUser.majorOrClass || 'Siswa';
        newDetail = `NIM: ${nimText} (${classText})`;
      } else {
        const stanText = updatedData.stanName || currentUser.stanName || currentUser.name;
        newDetail = stanText;
      }

      const updatedUser: UserAccount = {
        ...currentUser,
        ...updatedData,
        detail: newDetail,
      };

      setUser(updatedUser);
      await saveUser(updatedUser);

      // Regenerate and update JWT token to keep decoded claims matching
      const newToken = createJwtToken(updatedUser, 3600, 'access');
      setToken(newToken);
      await saveTokens(newToken, refreshTokenRef.current);

      return true;
    },
    [saveTokens, saveUser]
  );

  /**
   * UPDATE KATA SANDI
   */
  const updatePassword = useCallback(
    async (oldPass: string, newPass: string): Promise<{ success: boolean; message: string }> => {
      if (!newPass || newPass.trim().length < 6) {
        return { success: false, message: 'Kata sandi baru minimal harus 6 karakter!' };
      }

      try {
        await AsyncStorage.setItem(`@smartcanteen_pass_${userRef.current?.username || 'user'}`, newPass);
        return { success: true, message: 'Kata sandi Anda berhasil diperbarui dengan aman!' };
      } catch (e: any) {
        return { success: false, message: 'Gagal menyimpan kata sandi baru: ' + e.message };
      }
    },
    []
  );

  /**
   * 2. AKSES 1 MENU MENGGUNAKAN BEARER TOKEN (GET /api/menu/:id)
   */
  const inspectMenuWithToken = useCallback(async (menuId: string = 'menu-1'): Promise<ApiResponse<MenuItem>> => {
    return await apiGetMenuById(menuId, tokenRef.current);
  }, []);

  const topUpBalance = useCallback(
    (amount: number, method: string): boolean => {
      if (amount <= 0) return false;
      const nextBal = balanceRef.current + amount;
      setBalance(nextBal);
      saveBalance(nextBal);
      return true;
    },
    [saveBalance]
  );

  const addToCart = useCallback((item: MenuItem, note?: string) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.id === item.id);
      if (existing) {
        return prev.map((i) =>
          i.id === item.id ? { ...i, qty: i.qty + 1, note: note || i.note } : i
        );
      }
      return [
        ...prev,
        {
          id: item.id,
          name: item.name,
          price: item.price,
          qty: 1,
          note: note || '',
          image: item.image,
        },
      ];
    });
  }, []);

  const removeFromCart = useCallback((itemId: string) => {
    setCart((prev) => prev.filter((i) => i.id !== itemId));
  }, []);

  const updateCartQty = useCallback((itemId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.id !== itemId));
      return;
    }
    setCart((prev) => prev.map((i) => (i.id === itemId ? { ...i, qty } : i)));
  }, []);

  const updateCartItemNote = useCallback((itemId: string, note: string) => {
    setCart((prev) => prev.map((i) => (i.id === itemId ? { ...i, note } : i)));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const checkout = useCallback(
    (
      paymentMethod: string,
      pickupSlot: string,
      studentName?: string,
      studentClass?: string,
      discountAmount = 0,
      deliveryOptions?: DeliveryOptions
    ): string => {
      const currentCart = cartRef.current;
      const currentOrders = ordersRef.current;
      const currentMenu = menuRef.current;
      const currentBalance = balanceRef.current;
      const currentUser = userRef.current;

      const resolvedName = studentName || currentUser?.name || 'Natania Oktaviani';
      const resolvedClass = studentClass || currentUser?.detail || 'NIM: 202610192';
      const deliveryMethod: DeliveryMethod = deliveryOptions?.method || 'ambil';
      const deliveryFee =
        deliveryMethod === 'antar' ? (deliveryOptions?.fee ?? DELIVERY_FEE) : 0;
      const deliveryLocation =
        deliveryMethod === 'antar' ? (deliveryOptions?.location || '').trim() : undefined;
      const deliveryNote =
        deliveryMethod === 'antar' ? (deliveryOptions?.note || '').trim() : undefined;

      const rawTotal = currentCart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const totalAmount = Math.max(0, rawTotal - discountAmount + deliveryFee);
      const newQueueNum = `A-0${currentOrders.length + 26}`;
      const newOrderId = `ORD-2026-0${currentOrders.length + 6}`;

      const newOrder: Order = {
        id: newOrderId,
        queueNumber: newQueueNum,
        studentName: resolvedName,
        studentClass: resolvedClass,
        items: currentCart.map(({ image: _img, ...rest }) => rest),
        totalAmount,
        status: 'menunggu',
        paymentMethod,
        pickupSlot,
        deliveryMethod,
        deliveryLocation,
        deliveryNote,
        deliveryFee,
        createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        estimatedMinutes: deliveryMethod === 'antar' ? 12 : 8,
      };

      if (paymentMethod.includes('SmartPay')) {
        const nextBalance = Math.max(0, currentBalance - totalAmount);
        setBalance(nextBalance);
        saveBalance(nextBalance);
      }

      const updatedOrders = [newOrder, ...currentOrders];
      setOrders(updatedOrders);
      saveOrders(updatedOrders);

      const updatedMenu = currentMenu.map((m) => {
        const cartItem = currentCart.find((c) => c.id === m.id);
        if (cartItem) {
          return {
            ...m,
            stock: Math.max(0, m.stock - cartItem.qty),
            soldCount: m.soldCount + cartItem.qty,
          };
        }
        return m;
      });

      setMenu(updatedMenu);
      saveMenu(updatedMenu);
      setCart([]);

      if (notificationsEnabledRef.current) {
        const methodText =
          deliveryMethod === 'antar'
            ? `Diantar ke ${deliveryLocation || 'lokasi Anda'}`
            : 'Diambil di stan';
        const title = `Pesanan ${newQueueNum} Diterima! 🍱`;
        const body = `${methodText} • Total Rp ${totalAmount.toLocaleString('id-ID')}.`;
        setLastNotification({
          id: `created-${Date.now()}`,
          title,
          body,
          data: { type: 'order_created', screen: '/antrean', orderId: newOrderId, queueNumber: newQueueNum },
          receivedAt: new Date().toISOString(),
          source: 'foreground',
        });
        scheduleLocalNotification(
          title,
          body,
          { type: 'order_created', screen: '/antrean', orderId: newOrderId, queueNumber: newQueueNum },
          0,
          'orders'
        );
      }

      return newQueueNum;
    },
    [saveBalance, saveMenu, saveOrders]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: Order['status']) => {
      const targetOrder = ordersRef.current.find((o) => o.id === orderId);
      const updated = ordersRef.current.map((o) => (o.id === orderId ? { ...o, status } : o));
      setOrders(updated);
      saveOrders(updated);

      if (!targetOrder) return;
      const isDelivery = targetOrder.deliveryMethod === 'antar';

      if (status === 'siap') {
        const title = isDelivery
          ? `Pesanan ${targetOrder.queueNumber} Sedang Diantar! 🛵`
          : `Pesanan ${targetOrder.queueNumber} Siap Diambil! 🔔`;
        const body = isDelivery
          ? `Kurir menuju ${targetOrder.deliveryLocation || 'lokasi Anda'} untuk ${targetOrder.studentName}.`
          : `Silakan menuju stan kantin untuk mengambil pesanan atas nama ${targetOrder.studentName}.`;

        if (notificationsEnabledRef.current) {
          triggerOrderVibration('ready');
          setLastNotification({
            id: `ready-${orderId}-${Date.now()}`,
            title,
            body,
            data: { type: 'order_status', screen: '/antrean', orderId, queueNumber: targetOrder.queueNumber },
            receivedAt: new Date().toISOString(),
            source: 'foreground',
          });
          scheduleLocalNotification(
            title,
            body,
            { type: 'order_status', screen: '/antrean', orderId, queueNumber: targetOrder.queueNumber },
            0,
            'orders'
          );
        }
      }

      if (status === 'selesai') {
        const title = `Pesanan ${targetOrder.queueNumber} Selesai! 🎉`;
        const body = isDelivery
          ? `Pesanan telah sampai di ${targetOrder.deliveryLocation || 'lokasi Anda'}. Selamat menikmati!`
          : `Pesanan ${targetOrder.studentName} telah selesai diambil. Selamat menikmati!`;

        if (notificationsEnabledRef.current) {
          triggerOrderVibration('completed');
          setLastNotification({
            id: `completed-${orderId}-${Date.now()}`,
            title,
            body,
            data: { type: 'order_completed', screen: '/antrean', orderId, queueNumber: targetOrder.queueNumber },
            receivedAt: new Date().toISOString(),
            source: 'foreground',
          });
          scheduleLocalNotification(
            title,
            body,
            { type: 'order_completed', screen: '/antrean', orderId, queueNumber: targetOrder.queueNumber },
            0,
            'completed'
          );
        }
      }
    },
    [saveOrders]
  );

  const cancelOrder = useCallback(
    (orderId: string): boolean => {
      const orderToCancel = ordersRef.current.find((o) => o.id === orderId);
      if (!orderToCancel || orderToCancel.status !== 'menunggu') {
        return false;
      }

      if (orderToCancel.paymentMethod.includes('SmartPay')) {
        const refunded = balanceRef.current + orderToCancel.totalAmount;
        setBalance(refunded);
        saveBalance(refunded);
      }

      const updatedMenu = menuRef.current.map((m) => {
        const orderedItem = orderToCancel.items.find((item) => item.id === m.id);
        if (orderedItem) {
          return {
            ...m,
            stock: m.stock + orderedItem.qty,
            soldCount: Math.max(0, m.soldCount - orderedItem.qty),
          };
        }
        return m;
      });
      setMenu(updatedMenu);
      saveMenu(updatedMenu);

      const updatedOrders = ordersRef.current.map((o) =>
        o.id === orderId ? { ...o, status: 'dibatalkan' as const } : o
      );
      setOrders(updatedOrders);
      saveOrders(updatedOrders);
      return true;
    },
    [saveBalance, saveMenu, saveOrders]
  );

  const updateStock = useCallback(
    (menuId: string, delta: number) => {
      setMenu((prev) => {
        const updated = prev.map((m) =>
          m.id === menuId ? { ...m, stock: Math.max(0, m.stock + delta) } : m
        );
        saveMenu(updated);
        return updated;
      });
    },
    [saveMenu]
  );

  const toggleMenuAvailability = useCallback(
    (menuId: string) => {
      setMenu((prev) => {
        const updated = prev.map((m) => {
          if (m.id === menuId) {
            const isCurrentlyAvailable = m.stock > 0;
            return {
              ...m,
              stock: isCurrentlyAvailable ? 0 : m.initialStock || 20,
            };
          }
          return m;
        });
        saveMenu(updated);
        return updated;
      });
    },
    [saveMenu]
  );

  const addMenuItem = useCallback(
    (itemData: Omit<MenuItem, 'id' | 'image'> & { image?: any }): MenuItem => {
      const newId = `menu-${Date.now()}`;
      const newItem: MenuItem = {
        ...itemData,
        id: newId,
        image: itemData.image || require('@/assets/images/ayam-geprek.jpg'),
        rating: 5.0,
        soldCount: 0,
        tags: itemData.tags && itemData.tags.length > 0 ? itemData.tags : ['Baru', 'Rekomendasi'],
      };
      const updatedMenu = [newItem, ...menuRef.current];
      setMenu(updatedMenu);
      saveMenu(updatedMenu);
      return newItem;
    },
    [saveMenu]
  );

  const updateMenuItem = useCallback(
    (menuId: string, updatedData: Partial<MenuItem>) => {
      setMenu((prev) => {
        const updated = prev.map((m) => (m.id === menuId ? { ...m, ...updatedData } : m));
        saveMenu(updated);
        return updated;
      });
    },
    [saveMenu]
  );

  const deleteMenuItem = useCallback(
    (menuId: string) => {
      setMenu((prev) => {
        const updatedMenu = prev.filter((m) => m.id !== menuId);
        saveMenu(updatedMenu);
        return updatedMenu;
      });
    },
    [saveMenu]
  );

  const completeOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_COMPLETED, 'true');
    } catch (e) {
      console.log('Error saving onboarding state:', e);
    }
  }, []);

  const resetOnboarding = useCallback(async () => {
    setHasCompletedOnboarding(false);
    try {
      await AsyncStorage.removeItem(STORAGE_KEYS.ONBOARDING_COMPLETED);
    } catch (e) {
      console.log('Error resetting onboarding state:', e);
    }
  }, []);

  const showAppLoading = useCallback((message: string = 'Sedang memuat menu favoritmu...') => {
    setAppLoadingMessage(message);
    setIsAppLoading(true);
  }, []);

  const hideAppLoading = useCallback(() => {
    setIsAppLoading(false);
  }, []);

  const contextValue = useMemo<CanteenContextType>(
    () => ({
      user,
      role,
      token,
      refreshToken,
      setRole,
      themePreset,
      setThemePreset,
      activeTheme,
      balance,
      menu,
      cart,
      orders,
      login,
      logout,
      updateProfile,
      updatePassword,
      inspectMenuWithToken,
      topUpBalance,
      addToCart,
      removeFromCart,
      updateCartQty,
      updateCartItemNote,
      clearCart,
      checkout,
      updateOrderStatus,
      cancelOrder,
      updateStock,
      addMenuItem,
      updateMenuItem,
      deleteMenuItem,
      toggleMenuAvailability,
      isInitialLoading,
      hasCompletedOnboarding,
      completeOnboarding,
      resetOnboarding,
      isAppLoading,
      appLoadingMessage,
      showAppLoading,
      hideAppLoading,
      expoPushToken,
      notificationPermission,
      notificationsEnabled,
      lastNotification,
      setLastNotification,
      setNotificationsEnabled,
      refreshPushRegistration,
      sendTestNotification,
      appState,
      lastActiveAt,
      lastBackgroundAt,
      appTransitionCount,
      lastSyncedAt,
    }),
    [
      user,
      role,
      token,
      refreshToken,
      themePreset,
      setThemePreset,
      activeTheme,
      balance,
      menu,
      cart,
      orders,
      login,
      logout,
      updateProfile,
      updatePassword,
      inspectMenuWithToken,
      topUpBalance,
      addToCart,
      removeFromCart,
      updateCartQty,
      updateCartItemNote,
      clearCart,
      checkout,
      updateOrderStatus,
      cancelOrder,
      updateStock,
      addMenuItem,
      updateMenuItem,
      deleteMenuItem,
      toggleMenuAvailability,
      isInitialLoading,
      hasCompletedOnboarding,
      completeOnboarding,
      resetOnboarding,
      isAppLoading,
      appLoadingMessage,
      showAppLoading,
      hideAppLoading,
      expoPushToken,
      notificationPermission,
      notificationsEnabled,
      lastNotification,
      setNotificationsEnabled,
      refreshPushRegistration,
      sendTestNotification,
      appState,
      lastActiveAt,
      lastBackgroundAt,
      appTransitionCount,
      lastSyncedAt,
    ]
  );

  return <CanteenContext.Provider value={contextValue}>{children}</CanteenContext.Provider>;
};

export const useCanteen = () => {
  const context = useContext(CanteenContext);
  if (!context) throw new Error('useCanteen must be used within CanteenProvider');
  return context;
};
