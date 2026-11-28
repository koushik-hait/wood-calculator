import { useSQLiteContext } from 'expo-sqlite';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import { deleteSetting, getAllSettings, setSetting } from '../db';
import type { CurrencyCode, UnitSystem } from '../domain/math';
import i18n, { type AppLanguage } from '../i18n';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors, type ThemePreference } from '../theme';

export interface SettingsContextValue {
  hydrated: boolean;
  language: AppLanguage;
  theme: ThemePreference;
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  shopName: string;
  userName: string;
  isDark: boolean;
  colors: ThemeColors;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  setTheme: (theme: ThemePreference) => Promise<void>;
  setUnitSystem: (unit: UnitSystem) => Promise<void>;
  setCurrencyCode: (currency: CurrencyCode) => Promise<void>;
  setShopName: (name: string) => Promise<void>;
  setUserName: (name: string) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function parseLanguage(val: string | undefined): AppLanguage {
  return val === 'bn' ? 'bn' : 'en';
}

function parseTheme(val: string | undefined): ThemePreference {
  if (val === 'light' || val === 'dark') {
    return val;
  }
  return 'system';
}

function parseUnitSystem(val: string | undefined): UnitSystem {
  return val === 'metric' ? 'metric' : 'imperial';
}

function parseCurrency(val: string | undefined): CurrencyCode {
  return val === 'BDT' ? 'BDT' : 'INR';
}

/** Provides persisted app preferences (language, theme, unit system, currency, shop/user profile) and resolved theme colors. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const systemScheme = useColorScheme();

  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguageState] = useState<AppLanguage>('en');
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [unitSystem, setUnitSystemState] = useState<UnitSystem>('imperial');
  const [currencyCode, setCurrencyCodeState] = useState<CurrencyCode>('INR');
  const [shopName, setShopNameState] = useState<string>('');
  const [userName, setUserNameState] = useState<string>('');

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const all = await getAllSettings(db);
        if (!active) return;

        const nextLang = parseLanguage(all['language']);
        const nextTheme = parseTheme(all['theme']);
        const nextUnit = parseUnitSystem(all['unit_system']);
        const nextCurrency = parseCurrency(all['currency_code']);

        setLanguageState(nextLang);
        setThemeState(nextTheme);
        setUnitSystemState(nextUnit);
        setCurrencyCodeState(nextCurrency);
        setShopNameState((all['shop_name'] ?? '').trim());
        setUserNameState((all['user_name'] ?? '').trim());
        await i18n.changeLanguage(nextLang);
      } catch {
        // Fall back to default in-memory settings if SQLite read fails on startup.
      } finally {
        if (active) {
          setHydrated(true);
        }
      }
    }
    void hydrate();
    return () => {
      active = false;
    };
  }, [db]);

  const setLanguage = useCallback(
    async (next: AppLanguage) => {
      setLanguageState(next);
      await i18n.changeLanguage(next);
      await setSetting(db, 'language', next);
    },
    [db],
  );

  const setTheme = useCallback(
    async (next: ThemePreference) => {
      setThemeState(next);
      await setSetting(db, 'theme', next);
    },
    [db],
  );

  const setUnitSystem = useCallback(
    async (next: UnitSystem) => {
      setUnitSystemState(next);
      await setSetting(db, 'unit_system', next);
    },
    [db],
  );

  const setCurrencyCode = useCallback(
    async (next: CurrencyCode) => {
      setCurrencyCodeState(next);
      await setSetting(db, 'currency_code', next);
    },
    [db],
  );

  const persistProfileField = useCallback(
    async (
      key: 'shop_name' | 'user_name',
      setter: (val: string) => void,
      raw: string,
    ) => {
      const trimmed = raw.trim();
      setter(trimmed);
      if (trimmed.length === 0) {
        await deleteSetting(db, key);
      } else {
        await setSetting(db, key, trimmed);
      }
    },
    [db],
  );

  const setShopName = useCallback(
    (name: string) => persistProfileField('shop_name', setShopNameState, name),
    [persistProfileField],
  );

  const setUserName = useCallback(
    (name: string) => persistProfileField('user_name', setUserNameState, name),
    [persistProfileField],
  );

  const isDark = theme === 'dark' || (theme === 'system' && systemScheme === 'dark');
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<SettingsContextValue>(
    () => ({
      hydrated,
      language,
      theme,
      unitSystem,
      currencyCode,
      shopName,
      userName,
      isDark,
      colors,
      setLanguage,
      setTheme,
      setUnitSystem,
      setCurrencyCode,
      setShopName,
      setUserName,
    }),
    [
      hydrated,
      language,
      theme,
      unitSystem,
      currencyCode,
      shopName,
      userName,
      isDark,
      colors,
      setLanguage,
      setTheme,
      setUnitSystem,
      setCurrencyCode,
      setShopName,
      setUserName,
    ],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

/** Returns the current app settings and theme context; must be called inside `SettingsProvider`. */
export function useSettings(): SettingsContextValue {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error('useSettings must be used within SettingsProvider');
  }
  return ctx;
}
