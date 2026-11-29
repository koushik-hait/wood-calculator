import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { SQLiteExecutor, WoodSpecies } from '../../db';
import { formatCft } from '../../domain/math';
import { LotCartProvider, useLotCart } from '../LotCartContext';

const mockGetSetting = jest.fn<Promise<string | null>, [SQLiteExecutor, string]>();
const mockSetSetting = jest.fn<Promise<void>, [SQLiteExecutor, string, string]>();
const mockDeleteSetting = jest.fn<Promise<boolean>, [SQLiteExecutor, string]>();
const mockListSpecies = jest.fn<Promise<WoodSpecies[]>, [SQLiteExecutor]>();
const mockCreateLotWithItems = jest.fn();

const fakeDb = {} as SQLiteExecutor;

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => fakeDb,
}));

jest.mock('../../db', () => {
  const actual = jest.requireActual('../../db/types');
  return {
    LotValidationError: actual.LotValidationError,
    getSetting: (...args: [SQLiteExecutor, string]) => mockGetSetting(...args),
    setSetting: (...args: [SQLiteExecutor, string, string]) => mockSetSetting(...args),
    deleteSetting: (...args: [SQLiteExecutor, string]) => mockDeleteSetting(...args),
    listSpecies: (...args: [SQLiteExecutor]) => mockListSpecies(...args),
    createLotWithItems: (...args: unknown[]) => mockCreateLotWithItems(...args),
  };
});

function wrapper({ children }: { children: ReactNode }) {
  return <LotCartProvider>{children}</LotCartProvider>;
}

describe('state/LotCartContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSetting.mockResolvedValue(null);
    mockSetSetting.mockResolvedValue();
    mockDeleteSetting.mockResolvedValue(true);
    mockListSpecies.mockResolvedValue([]);
  });

  it('adds items, calculates live totals, persists draft JSON, and saves atomically', async () => {
    mockCreateLotWithItems.mockResolvedValue({
      id: 42,
      title: 'Lot · 2026-11-28',
      customerName: 'Rahim',
      notes: '',
      currencyCode: 'INR',
      totalCft: 16000 / 2304,
      totalCbm: (16000 / 2304) * 0.0283168466,
      totalAmount: (16000 / 2304) * 1000,
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
      items: [],
    });

    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    await act(async () => {
      result.current.addItem({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
        ratePerCft: 1000,
        inputSource: 'manual',
      });
    });

    expect(result.current.itemCount).toBe(1);
    expect(formatCft(result.current.totals.totalCft)).toBe('6.94');
    expect(mockSetSetting).toHaveBeenCalledWith(fakeDb, 'active_lot_draft', expect.any(String));

    await act(async () => {
      result.current.setMetadata({ customerName: 'Rahim' });
    });

    let savedId = 0;
    await act(async () => {
      const saved = await result.current.saveLot('INR', 'Lot');
      savedId = saved.id;
    });

    expect(savedId).toBe(42);
    expect(mockCreateLotWithItems).toHaveBeenCalledTimes(1);
    expect(mockDeleteSetting).toHaveBeenCalledWith(fakeDb, 'active_lot_draft');
    expect(result.current.itemCount).toBe(0);
  });

  it('hydrates existing draft JSON from SQLite on mount', async () => {
    mockGetSetting.mockResolvedValue(
      JSON.stringify({
        title: 'Teak Batch',
        customerName: 'Karim',
        notes: 'Yard A',
        items: [
          {
            clientId: 'draft-1',
            input: {
              calcType: 'sawn_timber',
              unitSystem: 'imperial',
              lengthFt: 12,
              widthIn: 6,
              thicknessIn: 4,
              quantity: 2,
              ratePerCft: 500,
              inputSource: 'manual',
            },
          },
        ],
      }),
    );

    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    expect(result.current.draft.title).toBe('Teak Batch');
    expect(result.current.draft.customerName).toBe('Karim');
    expect(result.current.draft.notes).toBe('Yard A');
    expect(result.current.itemCount).toBe(1);
    expect(formatCft(result.current.totals.totalCft)).toBe('4.00');
  });

  it('supports updating, applying rate to all, removing items, and clearing cart', async () => {
    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    let createdId = '';
    await act(async () => {
      const created = result.current.addItem({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 4,
        quantity: 1,
        ratePerCft: 500,
        inputSource: 'manual',
      });
      createdId = created.clientId;
    });

    expect(formatCft(result.current.totals.totalCft)).toBe('2.00');
    expect(result.current.totals.totalAmount).toBeCloseTo(1000, 6);

    await act(async () => {
      result.current.updateItem(createdId, {
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 4,
        quantity: 3,
        ratePerCft: 500,
        inputSource: 'manual',
      });
    });

    expect(formatCft(result.current.totals.totalCft)).toBe('6.00');
    expect(result.current.totals.totalAmount).toBeCloseTo(3000, 6);

    await act(async () => {
      result.current.applyRateToAll(800);
    });

    expect(result.current.totals.totalAmount).toBeCloseTo(4800, 6);

    await act(async () => {
      result.current.removeItem(createdId);
    });

    expect(result.current.itemCount).toBe(0);
    expect(mockDeleteSetting).toHaveBeenCalledWith(fakeDb, 'active_lot_draft');

    await act(async () => {
      result.current.setMetadata({ title: 'Draft Title' });
    });
    expect(result.current.draft.title).toBe('Draft Title');

    await act(async () => {
      await result.current.clearCart();
    });

    expect(result.current.draft.title).toBe('');
    expect(result.current.itemCount).toBe(0);
  });

  it('handles SQLite hydration and background persistence failures without crashing', async () => {
    mockGetSetting.mockRejectedValue(new Error('SQLite read failed'));
    mockSetSetting.mockRejectedValue(new Error('SQLite write failed'));
    mockDeleteSetting.mockRejectedValue(new Error('SQLite delete failed'));

    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    expect(result.current.itemCount).toBe(0);

    await act(async () => {
      const created = result.current.addItem({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
        ratePerCft: 1000,
        inputSource: 'manual',
      });
      result.current.removeItem(created.clientId);
    });

    expect(result.current.itemCount).toBe(0);
  });

  it('sanitizes stale deleted woodSpeciesId to null on saveLot while keeping valid species IDs', async () => {
    mockListSpecies.mockResolvedValue([
      { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1200, isFavorite: true },
    ]);
    mockCreateLotWithItems.mockResolvedValue({
      id: 77,
      title: 'Lot · 2026-11-28',
      customerName: '',
      notes: '',
      currencyCode: 'INR',
      totalCft: 10,
      totalCbm: 0.283,
      totalAmount: 0,
      createdAt: '2026-11-28T00:00:00.000Z',
      updatedAt: '2026-11-28T00:00:00.000Z',
      items: [],
    });

    const { result } = await renderHook(() => useLotCart(), { wrapper });

    await waitFor(() => {
      expect(result.current.hydrated).toBe(true);
    });

    await act(async () => {
      result.current.addItem({
        calcType: 'round_log',
        unitSystem: 'imperial',
        lengthFt: 10,
        girthIn: 40,
        quantity: 1,
        ratePerCft: 1200,
        woodSpeciesId: 1,
        inputSource: 'manual',
      });
      result.current.addItem({
        calcType: 'sawn_timber',
        unitSystem: 'imperial',
        lengthFt: 12,
        widthIn: 6,
        thicknessIn: 4,
        quantity: 1,
        ratePerCft: 800,
        woodSpeciesId: 99,
        inputSource: 'manual',
      });
    });

    await act(async () => {
      await result.current.saveLot('INR', 'Lot');
    });

    expect(mockListSpecies).toHaveBeenCalledWith(fakeDb);
    expect(mockCreateLotWithItems).toHaveBeenCalledTimes(1);
    const passedItems = mockCreateLotWithItems.mock.calls[0]?.[2];
    expect(passedItems).toHaveLength(2);
    expect(passedItems[0]?.woodSpeciesId).toBe(1);
    expect(passedItems[1]?.woodSpeciesId).toBeNull();
  });
});
