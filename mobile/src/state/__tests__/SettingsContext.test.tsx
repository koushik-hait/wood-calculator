import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { SQLiteExecutor } from '../../db';
import { SettingsProvider, useSettings } from '../SettingsContext';

const mockGetAllSettings = jest.fn<Promise<Record<string, string>>, [SQLiteExecutor]>();
const mockSetSetting = jest.fn<Promise<void>, [SQLiteExecutor, string, string]>();
const mockDeleteSetting = jest.fn<Promise<boolean>, [SQLiteExecutor, string]>();

const fakeDb = {} as SQLiteExecutor;

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => fakeDb,
}));

jest.mock('../../db', () => ({
  getAllSettings: (db: SQLiteExecutor) => mockGetAllSettings(db),
  setSetting: (...args: [SQLiteExecutor, string, string]) => mockSetSetting(...args),
  deleteSetting: (...args: [SQLiteExecutor, string]) => mockDeleteSetting(...args),
}));

function wrapper({ children }: { children: ReactNode }) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

describe('state/SettingsContext profile fields', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSetSetting.mockResolvedValue();
    mockDeleteSetting.mockResolvedValue(true);
  });

  it('hydrates shopName and userName and trims/persists updates or deletes when empty', async () => {
    mockGetAllSettings.mockResolvedValue({
      language: 'en',
      theme: 'light',
      unit_system: 'imperial',
      currency_code: 'INR',
      shop_name: 'Bengal Timber Mart',
      user_name: 'Koushik',
    });

    const { result } = await renderHook(() => useSettings(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    expect(result.current.shopName).toBe('Bengal Timber Mart');
    expect(result.current.userName).toBe('Koushik');

    await act(async () => {
      await result.current.setShopName('  Green Sawmill  ');
      await result.current.setUserName('   ');
    });

    expect(result.current.shopName).toBe('Green Sawmill');
    expect(result.current.userName).toBe('');
    expect(mockSetSetting).toHaveBeenCalledWith(fakeDb, 'shop_name', 'Green Sawmill');
    expect(mockDeleteSetting).toHaveBeenCalledWith(fakeDb, 'user_name');
  });
});
