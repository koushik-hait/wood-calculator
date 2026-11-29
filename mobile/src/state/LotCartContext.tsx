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
import {
  createLotWithItems,
  deleteSetting,
  getSetting,
  listSpecies,
  type LotItemInput,
  LotValidationError,
  type LotWithItems,
  setSetting,
} from '../db';
import {
  aggregateLotTotals,
  calculateVolume,
  type CurrencyCode,
  type LotTotals,
  validateCalcInput,
} from '../domain/math';
import {
  type ActiveLotDraft,
  applyRateToAllDraftItems,
  buildDefaultLotTitle,
  createDraftClientId,
  type DraftLotItem,
  EMPTY_LOT_DRAFT,
  parseLotDraft,
  serializeLotDraft,
} from '../features/lot/lotDraft';

export interface LotCartContextValue {
  hydrated: boolean;
  draft: ActiveLotDraft;
  totals: LotTotals;
  itemCount: number;
  addItem: (item: LotItemInput) => DraftLotItem;
  updateItem: (clientId: string, item: LotItemInput) => void;
  removeItem: (clientId: string) => void;
  setMetadata: (patch: Partial<Pick<ActiveLotDraft, 'title' | 'customerName' | 'notes'>>) => void;
  applyRateToAll: (ratePerCft: number) => void;
  clearCart: () => Promise<void>;
  saveLot: (currencyCode: CurrencyCode, defaultTitlePrefix: string) => Promise<LotWithItems>;
}

const LotCartContext = createContext<LotCartContextValue | null>(null);

function computeDraftItem(clientId: string, item: LotItemInput): DraftLotItem {
  const validated = validateCalcInput(item);
  if (!validated.ok) {
    throw new LotValidationError('Invalid lot item measurement', validated.errors);
  }
  const calc = calculateVolume(validated.value);
  if (!calc.ok) {
    throw new LotValidationError('Invalid lot item measurement', calc.errors);
  }
  return {
    clientId,
    input: {
      ...item,
      ratePerCft: validated.value.ratePerCft,
      taperFactor:
        validated.value.calcType === 'standing_tree' ? validated.value.taperFactor : 1.0,
    },
    volumeCft: calc.value.totalCft,
    amount: calc.value.amount,
  };
}

/** Manages the active unsaved lot cart with SQLite JSON draft backup and atomic lot persistence. */
export function LotCartProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [hydrated, setHydrated] = useState(false);
  const [draft, setDraft] = useState<ActiveLotDraft>({ ...EMPTY_LOT_DRAFT, items: [] });

  useEffect(() => {
    let active = true;
    async function hydrate() {
      try {
        const raw = await getSetting(db, 'active_lot_draft');
        if (!active) return;
        setDraft(parseLotDraft(raw));
      } catch {
        // Keep empty draft if SQLite read fails during startup hydration.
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

  const persistDraft = useCallback(
    (next: ActiveLotDraft) => {
      const isEmpty =
        next.items.length === 0 &&
        next.title.trim().length === 0 &&
        next.customerName.trim().length === 0 &&
        next.notes.trim().length === 0;
      if (isEmpty) {
        void deleteSetting(db, 'active_lot_draft').catch(() => {});
      } else {
        void setSetting(db, 'active_lot_draft', serializeLotDraft(next)).catch(() => {});
      }
    },
    [db],
  );

  const addItem = useCallback(
    (item: LotItemInput): DraftLotItem => {
      const created = computeDraftItem(createDraftClientId(), item);
      setDraft((prev) => {
        const next: ActiveLotDraft = { ...prev, items: [...prev.items, created] };
        persistDraft(next);
        return next;
      });
      return created;
    },
    [persistDraft],
  );

  const updateItem = useCallback(
    (clientId: string, item: LotItemInput) => {
      const updated = computeDraftItem(clientId, item);
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: prev.items.map((existing) => (existing.clientId === clientId ? updated : existing)),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const removeItem = useCallback(
    (clientId: string) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: prev.items.filter((existing) => existing.clientId !== clientId),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const setMetadata = useCallback(
    (patch: Partial<Pick<ActiveLotDraft, 'title' | 'customerName' | 'notes'>>) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = { ...prev, ...patch };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const applyRateToAll = useCallback(
    (ratePerCft: number) => {
      setDraft((prev) => {
        const next: ActiveLotDraft = {
          ...prev,
          items: applyRateToAllDraftItems(prev.items, ratePerCft),
        };
        persistDraft(next);
        return next;
      });
    },
    [persistDraft],
  );

  const clearCart = useCallback(async () => {
    setDraft({ ...EMPTY_LOT_DRAFT, items: [] });
    await deleteSetting(db, 'active_lot_draft');
  }, [db]);

  const saveLot = useCallback(
    async (currencyCode: CurrencyCode, defaultTitlePrefix: string): Promise<LotWithItems> => {
      const title = draft.title.trim() || buildDefaultLotTitle(defaultTitlePrefix);
      const validSpeciesIds = new Set((await listSpecies(db)).map((s) => s.id));
      const sanitizedItems = draft.items.map((item) => ({
        ...item.input,
        woodSpeciesId:
          item.input.woodSpeciesId != null && validSpeciesIds.has(item.input.woodSpeciesId)
            ? item.input.woodSpeciesId
            : null,
      }));
      const saved = await createLotWithItems(
        db,
        {
          title,
          customerName: draft.customerName,
          notes: draft.notes,
          currencyCode,
        },
        sanitizedItems,
      );
      setDraft({ ...EMPTY_LOT_DRAFT, items: [] });
      await deleteSetting(db, 'active_lot_draft');
      return saved;
    },
    [db, draft],
  );

  const totals = useMemo(
    () =>
      aggregateLotTotals(
        draft.items.map((item) => ({
          quantity: item.input.quantity,
          volumeCft: item.volumeCft,
          amount: item.amount,
        })),
      ),
    [draft.items],
  );

  const value = useMemo<LotCartContextValue>(
    () => ({
      hydrated,
      draft,
      totals,
      itemCount: draft.items.length,
      addItem,
      updateItem,
      removeItem,
      setMetadata,
      applyRateToAll,
      clearCart,
      saveLot,
    }),
    [
      hydrated,
      draft,
      totals,
      addItem,
      updateItem,
      removeItem,
      setMetadata,
      applyRateToAll,
      clearCart,
      saveLot,
    ],
  );

  return <LotCartContext.Provider value={value}>{children}</LotCartContext.Provider>;
}

/** Returns the active lot cart context; must be called inside `LotCartProvider`. */
export function useLotCart(): LotCartContextValue {
  const ctx = useContext(LotCartContext);
  if (!ctx) {
    throw new Error('useLotCart must be used within LotCartProvider');
  }
  return ctx;
}
