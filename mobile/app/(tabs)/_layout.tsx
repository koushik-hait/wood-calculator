import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function renderTabIcon(name: IconName) {
  return function TabBarIcon({ color, size }: { color: ColorValue; size: number }) {
    const resolvedColor = color != null && typeof color !== 'number' ? color : undefined;
    return <MaterialCommunityIcons name={name} color={resolvedColor} size={size} />;
  };
}

/** Themed 4-tab bottom navigation layout with localized labels and live Lot item count badge. */
export default function TabLayout() {
  const { t } = useTranslation();
  const { colors } = useSettings();
  const { itemCount } = useLotCart();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        headerStyle: {
          backgroundColor: colors.surface,
        },
        headerTintColor: colors.text,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.calculator'),
          headerShown: false,
          tabBarIcon: renderTabIcon('calculator-variant'),
        }}
      />
      <Tabs.Screen
        name="lot"
        options={{
          title: t('tabs.lot'),
          tabBarBadge: itemCount > 0 ? itemCount : undefined,
          tabBarIcon: renderTabIcon('clipboard-list-outline'),
        }}
      />
      <Tabs.Screen
        name="history"
        options={{
          title: t('tabs.history'),
          tabBarIcon: renderTabIcon('history'),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: renderTabIcon('cog-outline'),
        }}
      />
    </Tabs>
  );
}
