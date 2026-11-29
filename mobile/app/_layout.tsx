import '@/src/i18n';
import { DATABASE_NAME, initializeDatabase } from '@/src/db';
import { LotCartProvider } from '@/src/state/LotCartContext';
import { SettingsProvider, useSettings } from '@/src/state/SettingsContext';
import { Stack } from 'expo-router';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from 'react-i18next';

function RootNavigator() {
  const { colors, isDark } = useSettings();
  const { t } = useTranslation();

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="lot/[id]"
          options={{ title: t('lot.detail.screenTitle') }}
        />
        <Stack.Screen
          name="species"
          options={{ title: t('species.screenTitle') }}
        />
      </Stack>
    </>
  );
}

/** Root application layout providing SQLite, settings, lot cart, and themed navigation. */
export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <SettingsProvider>
        <LotCartProvider>
          <RootNavigator />
        </LotCartProvider>
      </SettingsProvider>
    </SQLiteProvider>
  );
}
