import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from 'expo-router/ui';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useCanteen } from '@/context/CanteenContext';
import { JwtTokenInspectorModal } from './JwtTokenInspectorModal';
import { LoginModal } from './LoginModal';
import { ThemeModal } from './ThemeModal';
import { TopUpModal } from './TopUpModal';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>Menu</TabButton>
          </TabTrigger>
          <TabTrigger name="antrean" href={"/antrean" as any} asChild>
            <TabButton>Antrean</TabButton>
          </TabTrigger>
          <TabTrigger name="pengelola" href={"/pengelola" as any} asChild>
            <TabButton>Pengelola</TabButton>
          </TabTrigger>
          <TabTrigger name="pengaturan" href={"/pengaturan" as any} asChild>
            <TabButton>Profil</TabButton>
          </TabTrigger>
          <TabTrigger name="explore" href={"/explore" as any} asChild>
            <TabButton>Panduan</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({ children, isFocused, ...props }: TabTriggerSlotProps) {
  const { ref: _ref, ...pressableProps } = props;
  const { activeTheme } = useCanteen();

  const primaryColor = activeTheme?.primary || '#FF5E1E';

  return (
    <Pressable {...pressableProps} style={({ pressed }) => [styles.tabButtonPressable, pressed && styles.pressed]}>
      <View
        style={[
          styles.tabButtonView,
          isFocused && [styles.tabButtonActive, { backgroundColor: activeTheme?.primarySoft || '#fff7ed', borderColor: primaryColor }],
        ]}>
        <Text
          style={[
            styles.tabButtonText,
            isFocused && [styles.tabButtonTextActive, { color: activeTheme?.primaryDark || primaryColor }],
          ]}>
          {children}
        </Text>
      </View>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  const { user, role, balance, token, activeTheme } = useCanteen();
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isTopUpModalOpen, setIsTopUpModalOpen] = useState(false);
  const [isJwtModalOpen, setIsJwtModalOpen] = useState(false);
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);

  const primaryColor = activeTheme?.primary || '#FF5E1E';

  return (
    <>
      <View {...props} style={styles.tabListContainer}>
        <View style={styles.innerContainer}>
          {/* 1. Left: Brand Identity */}
          <View style={styles.brandGroup}>
            <View style={[styles.brandLogoCircle, { backgroundColor: primaryColor }]}>
              <Text style={styles.brandLogoEmoji}>🍱</Text>
            </View>
            <View style={styles.brandTextWrapper}>
              <Text style={styles.brandTitle}>
                Smart<Text style={{ color: primaryColor }}>Kantin</Text>
              </Text>
            </View>
          </View>

          {/* 2. Center: Navigation Tabs */}
          <View style={styles.navTabsGroup}>
            {props.children}
          </View>

          {/* 3. Right: Utility & User Actions */}
          <View style={styles.utilityGroup}>
            {/* Saldo SmartPay (Compact Chip) */}
            {role === 'siswa' && (
              <Pressable
                onPress={() => setIsTopUpModalOpen(true)}
                style={styles.walletChip}
                accessibilityLabel="Isi Saldo SmartPay">
                <Text style={styles.walletChipIcon}>💳</Text>
                <Text style={styles.walletChipAmount}>
                  Rp {balance.toLocaleString('id-ID')}
                </Text>
                <Text style={[styles.walletPlusBadge, { color: primaryColor }]}>+ Isi</Text>
              </Pressable>
            )}

            {/* Theme Switcher Button */}
            <Pressable
              onPress={() => setIsThemeModalOpen(true)}
              style={styles.iconCircleBtn}
              accessibilityLabel="Ganti Tema">
              <Text style={styles.iconCircleText}>{activeTheme?.icon || '🎨'}</Text>
            </Pressable>

            {/* JWT Status Pill */}
            <Pressable
              onPress={() => setIsJwtModalOpen(true)}
              style={styles.jwtDotBtn}
              accessibilityLabel="Status Token JWT">
              <View style={[styles.jwtDot, { backgroundColor: token ? '#10b981' : '#cbd5e1' }]} />
              <Text style={styles.jwtLabel}>JWT</Text>
            </Pressable>

            {/* User Profile / Login */}
            {user ? (
              <Pressable
                onPress={() => setIsLoginModalOpen(true)}
                style={styles.userProfilePill}>
                <View style={[styles.userAvatarMini, { backgroundColor: activeTheme?.primarySoft || '#fff7ed' }]}>
                  <Text style={{ fontSize: 13 }}>
                    {user.avatar || (user.role === 'siswa' ? '🎓' : '👨‍🍳')}
                  </Text>
                </View>
                <Text style={styles.userNameCompact} numberOfLines={1}>
                  {user.name.split(' ')[0]}
                </Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => setIsLoginModalOpen(true)}
                style={[styles.loginBtn, { backgroundColor: primaryColor }]}>
                <Text style={styles.loginBtnText}>Masuk</Text>
              </Pressable>
            )}
          </View>
        </View>
      </View>

      <ThemeModal
        visible={isThemeModalOpen}
        onClose={() => setIsThemeModalOpen(false)}
      />

      <LoginModal
        visible={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />

      <TopUpModal
        visible={isTopUpModalOpen}
        onClose={() => setIsTopUpModalOpen(false)}
      />

      <JwtTokenInspectorModal
        visible={isJwtModalOpen}
        onClose={() => setIsJwtModalOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    top: 0,
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
    backgroundColor: 'transparent',
  },
  innerContainer: {
    width: '100%',
    maxWidth: 1080,
    backgroundColor: '#ffffff',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandLogoEmoji: {
    fontSize: 16,
  },
  brandTextWrapper: {
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: '#0f172a',
    letterSpacing: -0.3,
  },
  navTabsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tabButtonPressable: {
    borderRadius: 12,
  },
  pressed: {
    opacity: 0.75,
  },
  tabButtonView: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: 'transparent',
  },
  tabButtonActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  tabButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748b',
  },
  tabButtonTextActive: {
    fontWeight: '800',
  },
  utilityGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    gap: 5,
  },
  walletChipIcon: {
    fontSize: 12,
  },
  walletChipAmount: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
  },
  walletPlusBadge: {
    fontSize: 10,
    fontWeight: '800',
    marginLeft: 2,
  },
  iconCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconCircleText: {
    fontSize: 14,
  },
  jwtDotBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 12,
    gap: 4,
  },
  jwtDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  jwtLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748b',
  },
  userProfilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    paddingLeft: 4,
    paddingRight: 10,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 6,
  },
  userAvatarMini: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  userNameCompact: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    maxWidth: 70,
  },
  loginBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loginBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
