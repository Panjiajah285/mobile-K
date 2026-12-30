import { useCanteen } from '@/context/CanteenContext';
import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from 'expo-router/ui';
import { SymbolView } from 'expo-symbols';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type TabKey = 'index' | 'antrean' | 'pengelola' | 'pengaturan' | 'explore';

const TAB_ICONS: Record<
  TabKey,
  {
    ios: 'fork.knife' | 'receipt.fill' | 'storefront.fill' | 'person.fill' | 'questionmark.circle.fill';
    android: 'restaurant' | 'receipt_long' | 'storefront' | 'person' | 'help';
    label: string;
  }
> = {
  index: { ios: 'fork.knife', android: 'restaurant', label: 'Menu' },
  antrean: { ios: 'receipt.fill', android: 'receipt_long', label: 'Antrean' },
  pengelola: { ios: 'storefront.fill', android: 'storefront', label: 'Stan' },
  pengaturan: { ios: 'person.fill', android: 'person', label: 'Profil' },
  explore: { ios: 'questionmark.circle.fill', android: 'help', label: 'Bantuan' },
};

interface MobileTabButtonProps extends TabTriggerSlotProps {
  tabKey: TabKey;
}

function MobileTabButton({ tabKey, isFocused, ...props }: MobileTabButtonProps) {
  const { ref: _ref, ...pressableProps } = props;
  const { activeTheme } = useCanteen();
  const primaryColor = activeTheme?.primary || '#FF5E1E';
  const primarySoft = activeTheme?.primarySoft || '#FFF7ED';
  const iconMeta = TAB_ICONS[tabKey];
  const color = isFocused ? primaryColor : '#94a3b8';

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="tab"
      accessibilityState={{ selected: !!isFocused }}
      style={({ pressed }) => [styles.tabPressable, pressed && styles.tabPressed]}>
      <View
        style={[
          styles.iconPill,
          isFocused && { backgroundColor: primarySoft },
        ]}>
        <SymbolView
          name={{ ios: iconMeta.ios, android: iconMeta.android, web: iconMeta.android }}
          size={20}
          tintColor={color}
          resizeMode="scaleAspectFit"
        />
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.tabLabel,
          { color: isFocused ? primaryColor : '#64748b' },
          isFocused && styles.tabLabelActive,
        ]}>
        {iconMeta.label}
      </Text>
    </Pressable>
  );
}

function DockedBottomTabBar({ children, ...rest }: TabListProps) {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 8);

  return (
    <View
      {...rest}
      style={[styles.tabBarContainer, { paddingBottom: bottomPadding }]}>
      {children}
    </View>
  );
}

export default function AppTabs() {
  return (
    <Tabs style={styles.root}>
      {/* Area konten berhenti tepat di atas bottom navigation bar — tidak pernah bertabrakan */}
      <TabSlot style={styles.slot} />
      <TabList asChild>
        <DockedBottomTabBar>
          <TabTrigger name="index" href="/" asChild>
            <MobileTabButton tabKey="index" />
          </TabTrigger>
          <TabTrigger name="antrean" href={'/antrean' as any} asChild>
            <MobileTabButton tabKey="antrean" />
          </TabTrigger>
          <TabTrigger name="pengelola" href={'/pengelola' as any} asChild>
            <MobileTabButton tabKey="pengelola" />
          </TabTrigger>
          <TabTrigger name="pengaturan" href={'/pengaturan' as any} asChild>
            <MobileTabButton tabKey="pengaturan" />
          </TabTrigger>
          <TabTrigger name="explore" href={'/explore' as any} asChild>
            <MobileTabButton tabKey="explore" />
          </TabTrigger>
        </DockedBottomTabBar>
      </TabList>
    </Tabs>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  slot: {
    flex: 1,
  },
  tabBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 8,
    paddingHorizontal: 6,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 8,
  },
  tabPressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  tabPressed: {
    opacity: 0.7,
  },
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    fontWeight: '800',
  },
});
