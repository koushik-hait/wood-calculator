import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  addItemToLot,
  deleteLot,
  deleteLotItem,
  getLotById,
  listSpecies,
  type LotItemInput,
  type LotItemRecord,
  type LotWithItems,
  type UpdateLotMetadataPatch,
  updateLotItem,
  updateLotMetadata,
  type WoodSpecies,
} from '@/src/db';
import { aggregateLotTotals } from '@/src/domain/math';
import { EditLotMetadataModal } from '@/src/features/history/EditLotMetadataModal';
import { EditItemModal } from '@/src/features/lot/EditItemModal';
import { LotItemRow } from '@/src/features/lot/LotItemRow';
import { LotSummaryCard } from '@/src/features/lot/LotSummaryCard';
import {
  PdfSharingUnavailableError,
  printLotMemo,
  shareLotPdf,
} from '@/src/features/pdf/pdfExport';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Saved lot detail & edit screen supporting metadata edits, item CRUD, PDF export/print, and lot deletion. */
export default function LotDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lotId = Number(id);
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, shopName, userName, colors } = useSettings();

  const [lot, setLot] = useState<LotWithItems | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [editingItem, setEditingItem] = useState<LotItemRecord | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [editingMeta, setEditingMeta] = useState(false);
  const [exportAction, setExportAction] = useState<'share' | 'print' | null>(null);

  const mountedRef = useRef(true);
  const exportingRef = useRef(false);
  const requestIdRef = useRef(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!Number.isInteger(lotId) || lotId <= 0) {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLot(null);
        setLoaded(true);
      }
      return;
    }

    try {
      const [fetchedLot, species] = await Promise.all([getLotById(db, lotId), listSpecies(db)]);
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLot(fetchedLot);
        setSpeciesList(species);
        setLoaded(true);
      }
    } catch {
      if (mountedRef.current && requestId === requestIdRef.current) {
        setLoaded(true);
      }
    }
  }, [db, lotId]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
      return () => {
        requestIdRef.current += 1;
      };
    }, [loadData]),
  );

  const speciesMap = useMemo(() => {
    const map = new Map<number, WoodSpecies>();
    for (const s of speciesList) {
      map.set(s.id, s);
    }
    return map;
  }, [speciesList]);

  const totals = useMemo(() => {
    if (!lot) {
      return { totalPieces: 0, totalCft: 0, totalCbm: 0, totalAmount: 0 };
    }
    return aggregateLotTotals(
      lot.items.map((item) => ({
        quantity: item.quantity,
        volumeCft: item.volumeCft,
        amount: item.amount,
      })),
    );
  }, [lot]);

  const handleSaveMetadata = async (patch: UpdateLotMetadataPatch) => {
    if (!lot) return;
    try {
      await updateLotMetadata(db, lot.id, patch);
      await loadData();
    } catch (err) {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
      throw err;
    }
  };

  const handleAddItem = async (input: LotItemInput) => {
    if (!lot) return;
    try {
      await addItemToLot(db, lot.id, input);
      setAddingItem(false);
      await loadData();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleUpdateItem = async (input: LotItemInput) => {
    if (!editingItem) return;
    try {
      await updateLotItem(db, editingItem.id, input);
      setEditingItem(null);
      await loadData();
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    }
  };

  const handleConfirmDeleteItem = (itemId: number) => {
    Alert.alert(t('lot.confirm.deleteItemTitle'), t('lot.confirm.deleteItemMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteLotItem(db, itemId);
              await loadData();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  const handleConfirmDeleteLot = () => {
    if (!lot) return;
    Alert.alert(t('lot.confirm.deleteLotTitle'), t('lot.confirm.deleteLotMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('lot.actions.deleteLot'),
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteLot(db, lot.id);
              router.back();
            } catch {
              Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
            }
          })();
        },
      },
    ]);
  };

  const runPdfExport = async (
    kind: 'share' | 'print',
    action: (activeLot: LotWithItems) => Promise<unknown>,
  ) => {
    if (!lot || lot.items.length === 0 || exportingRef.current) return;
    exportingRef.current = true;
    setExportAction(kind);
    try {
      await action(lot);
    } catch (err) {
      if (mountedRef.current) {
        if (err instanceof PdfSharingUnavailableError) {
          Alert.alert(t('common.errorTitle'), t('pdf.errors.sharingUnavailable'));
        } else {
          Alert.alert(t('common.errorTitle'), t('pdf.errors.exportFailed'));
        }
      }
    } finally {
      exportingRef.current = false;
      if (mountedRef.current) {
        setExportAction(null);
      }
    }
  };

  const handleSharePdf = () => {
    void runPdfExport('share', (activeLot) =>
      shareLotPdf(
        { lot: activeLot, speciesMap, language, shopName, userName },
        t('pdf.dialogTitle'),
      ),
    );
  };

  const handlePrintMemo = () => {
    void runPdfExport('print', (activeLot) =>
      printLotMemo({ lot: activeLot, speciesMap, language, shopName, userName }),
    );
  };

  if (loaded && !lot) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>
          {t('lot.detail.notFoundTitle')}
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
          {t('lot.detail.notFoundSubtitle')}
        </Text>
      </View>
    );
  }

  if (!lot) {
    return <View style={[styles.screen, { backgroundColor: colors.background }]} />;
  }

  const exportDisabled = lot.items.length === 0 || exportAction !== null;
  const shareLabel =
    exportAction === 'share' ? t('pdf.actions.sharing') : t('pdf.actions.sharePdf');
  const printLabel = t('pdf.actions.print');

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <LotSummaryCard totals={totals} currencyCode={lot.currencyCode} colors={colors} />

        <View
          style={[
            styles.metaCard,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.metaHeader}>
            <View style={styles.metaTitles}>
              <Text style={[styles.lotTitle, { color: colors.text }]}>{lot.title}</Text>
              <Text style={[styles.metaSub, { color: colors.textMuted }]}>
                {lot.createdAt.slice(0, 10)}
                {lot.customerName ? ` · ${lot.customerName}` : ''}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setEditingMeta(true)}
              style={[styles.editMetaBtn, { borderColor: colors.border }]}
            >
              <Text style={[styles.editMetaText, { color: colors.primary }]}>
                {t('lot.actions.editDetails')}
              </Text>
            </Pressable>
          </View>
          {lot.notes ? (
            <Text style={[styles.notes, { color: colors.textMuted }]}>{lot.notes}</Text>
          ) : null}
        </View>

        <View style={styles.exportRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={shareLabel}
            accessibilityState={{ disabled: exportDisabled }}
            disabled={exportDisabled}
            onPress={handleSharePdf}
            style={[
              styles.exportBtn,
              { backgroundColor: colors.secondary },
              exportDisabled && styles.exportBtnDisabled,
            ]}
          >
            <MaterialCommunityIcons
              name="share-variant"
              size={20}
              color={colors.secondaryText}
            />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[styles.exportBtnText, { color: colors.secondaryText }]}
            >
              {shareLabel}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={printLabel}
            accessibilityState={{ disabled: exportDisabled }}
            disabled={exportDisabled}
            onPress={handlePrintMemo}
            style={[
              styles.exportBtn,
              styles.printBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
              exportDisabled && styles.exportBtnDisabled,
            ]}
          >
            <MaterialCommunityIcons name="printer-outline" size={20} color={colors.text} />
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              style={[styles.exportBtnText, { color: colors.text }]}
            >
              {printLabel}
            </Text>
          </Pressable>
        </View>

        <View style={styles.itemsList}>
          {lot.items.map((item, idx) => {
            const sp = item.woodSpeciesId ? speciesMap.get(item.woodSpeciesId) : null;
            const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : null;
            return (
              <LotItemRow
                key={item.id}
                index={idx}
                item={item}
                volumeCft={item.volumeCft}
                amount={item.amount}
                speciesName={speciesName}
                currencyCode={lot.currencyCode}
                colors={colors}
                onEdit={() => setEditingItem(item)}
                onDelete={() => handleConfirmDeleteItem(item.id)}
              />
            );
          })}
        </View>

        <View style={styles.actionsRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setAddingItem(true)}
            style={[styles.addBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={[styles.addBtnText, { color: colors.primaryText }]}>
              + {t('lot.actions.addItem')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={handleConfirmDeleteLot}
            style={[
              styles.deleteBtn,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.deleteBtnText, { color: colors.danger }]}>
              {t('lot.actions.deleteLot')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <EditLotMetadataModal
        visible={editingMeta}
        lot={lot}
        colors={colors}
        onClose={() => setEditingMeta(false)}
        onSave={handleSaveMetadata}
      />

      <EditItemModal
        visible={addingItem}
        title={t('lot.detail.addItemTitle')}
        unitSystem={unitSystem}
        currencyCode={lot.currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setAddingItem(false)}
        onSubmit={(input) => void handleAddItem(input)}
      />

      <EditItemModal
        visible={editingItem !== null}
        title={t('lot.detail.editItemTitle')}
        initialItem={editingItem ?? undefined}
        unitSystem={unitSystem}
        currencyCode={lot.currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setEditingItem(null)}
        onSubmit={(input) => void handleUpdateItem(input)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
    paddingBottom: SPACING.xl * 2,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.xl,
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  emptySubtitle: {
    fontSize: 14,
  },
  metaCard: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  metaHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: SPACING.sm,
  },
  metaTitles: {
    flex: 1,
    gap: 2,
  },
  lotTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  metaSub: {
    fontSize: 13,
    fontVariant: ['tabular-nums'],
  },
  editMetaBtn: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  editMetaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  notes: {
    fontSize: 14,
    lineHeight: 20,
  },
  exportRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  exportBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  printBtn: {
    borderWidth: 1,
  },
  exportBtnDisabled: {
    opacity: 0.5,
  },
  exportBtnText: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  itemsList: {
    gap: SPACING.sm,
  },
  actionsRow: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  addBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  deleteBtn: {
    minHeight: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
