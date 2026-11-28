import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { listSpecies, type LotItemInput, type WoodSpecies } from '@/src/db';
import { normalizeNumericInput } from '@/src/features/calculator/calculatorForm';
import { EditItemModal } from '@/src/features/lot/EditItemModal';
import type { DraftLotItem } from '@/src/features/lot/lotDraft';
import { LotItemRow } from '@/src/features/lot/LotItemRow';
import { LotSummaryCard } from '@/src/features/lot/LotSummaryCard';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';
import { formatCurrencySymbol, RADIUS, SPACING } from '@/src/theme';

/** Active Lot Cart screen for reviewing items, applying bulk rates, editing metadata, and saving a lot. */
export default function LotScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, currencyCode, colors } = useSettings();
  const {
    draft,
    totals,
    itemCount,
    setMetadata,
    applyRateToAll,
    updateItem,
    removeItem,
    clearCart,
    saveLot,
  } = useLotCart();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [bulkRate, setBulkRate] = useState('');
  const [editingItem, setEditingItem] = useState<DraftLotItem | null>(null);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void listSpecies(db)
        .then((rows) => {
          if (active) setSpeciesList(rows);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [db]),
  );

  const speciesMap = useMemo(() => {
    const map = new Map<number, WoodSpecies>();
    for (const s of speciesList) {
      map.set(s.id, s);
    }
    return map;
  }, [speciesList]);

  const handleApplyRateAll = () => {
    const parsed = Number(normalizeNumericInput(bulkRate));
    if (!Number.isFinite(parsed) || parsed < 0) {
      Alert.alert(t('common.errorTitle'), t('calc.errors.notFinite'));
      return;
    }
    applyRateToAll(parsed);
    setBulkRate('');
  };

  const handleConfirmClear = () => {
    Alert.alert(t('lot.confirm.clearTitle'), t('lot.confirm.clearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('lot.actions.clearLot'),
        style: 'destructive',
        onPress: () => void clearCart().catch(() => {}),
      },
    ]);
  };

  const handleConfirmRemove = (clientId: string) => {
    Alert.alert(t('lot.confirm.deleteItemTitle'), t('lot.confirm.deleteItemMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () => removeItem(clientId),
      },
    ]);
  };

  const handleSaveLot = async () => {
    if (itemCount === 0 || saving) return;
    setSaving(true);
    try {
      const saved = await saveLot(currencyCode, t('lot.detail.defaultTitlePrefix'));
      router.push({ pathname: '/lot/[id]', params: { id: String(saved.id) } });
    } catch {
      Alert.alert(t('common.errorTitle'), t('common.unexpectedError'));
    } finally {
      setSaving(false);
    }
  };

  const handleEditSubmit = (updated: LotItemInput) => {
    if (!editingItem) return;
    updateItem(editingItem.clientId, updated);
    setEditingItem(null);
  };

  if (itemCount === 0) {
    return (
      <View style={[styles.emptyContainer, { backgroundColor: colors.background }]}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>{t('lot.empty.title')}</Text>
        <Text style={[styles.emptySubtitle, { color: colors.textMuted }]}>
          {t('lot.empty.subtitle')}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(tabs)')}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
            {t('lot.actions.goToCalculator')}
          </Text>
        </Pressable>
      </View>
    );
  }

  const symbol = formatCurrencySymbol(currencyCode);
  const canApplyBulkRate = bulkRate.trim().length > 0;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <LotSummaryCard totals={totals} currencyCode={currencyCode} colors={colors} />

        <View
          style={[
            styles.card,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.title')}
            </Text>
            <TextInput
              value={draft.title}
              onChangeText={(title) => setMetadata({ title })}
              placeholder={t('lot.fields.titlePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.customerName')}
            </Text>
            <TextInput
              value={draft.customerName}
              onChangeText={(customerName) => setMetadata({ customerName })}
              placeholder={t('lot.fields.customerPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.textInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.notes')}
            </Text>
            <TextInput
              value={draft.notes}
              onChangeText={(notes) => setMetadata({ notes })}
              placeholder={t('lot.fields.notesPlaceholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.textInput,
                styles.notesInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
              {t('lot.fields.applyRateAll')} ({symbol})
            </Text>
            <View style={styles.rateRow}>
              <TextInput
                value={bulkRate}
                onChangeText={setBulkRate}
                keyboardType="decimal-pad"
                placeholder="0"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.textInput,
                  styles.rateInput,
                  { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
                ]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !canApplyBulkRate }}
                disabled={!canApplyBulkRate}
                onPress={handleApplyRateAll}
                style={[
                  styles.applyBtn,
                  {
                    backgroundColor: canApplyBulkRate ? colors.secondary : colors.surfaceMuted,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.applyBtnText,
                    { color: canApplyBulkRate ? colors.secondaryText : colors.textMuted },
                  ]}
                >
                  {t('common.apply')}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.itemsList}>
          {draft.items.map((item, idx) => {
            const sp = item.input.woodSpeciesId ? speciesMap.get(item.input.woodSpeciesId) : null;
            const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : null;
            return (
              <LotItemRow
                key={item.clientId}
                index={idx}
                item={item.input}
                volumeCft={item.volumeCft}
                amount={item.amount}
                speciesName={speciesName}
                currencyCode={currencyCode}
                colors={colors}
                onEdit={() => setEditingItem(item)}
                onDelete={() => handleConfirmRemove(item.clientId)}
              />
            );
          })}
        </View>

        <View style={styles.footerActions}>
          <Pressable
            accessibilityRole="button"
            onPress={handleConfirmClear}
            style={[
              styles.clearBtn,
              { backgroundColor: colors.dangerSurface, borderColor: colors.danger },
            ]}
          >
            <Text style={[styles.clearBtnText, { color: colors.danger }]}>
              {t('lot.actions.clearLot')}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: saving }}
            disabled={saving}
            onPress={() => void handleSaveLot()}
            style={[
              styles.saveBtn,
              { backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 },
            ]}
          >
            <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
              {t('lot.actions.saveLot')}
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <EditItemModal
        visible={editingItem !== null}
        title={t('lot.detail.editItemTitle')}
        initialItem={editingItem?.input}
        unitSystem={unitSystem}
        currencyCode={currencyCode}
        language={language}
        speciesList={speciesList}
        colors={colors}
        onClose={() => setEditingItem(null)}
        onSubmit={handleEditSubmit}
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
    gap: SPACING.md,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  textInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 64,
    paddingTop: SPACING.sm,
    textAlignVertical: 'top',
  },
  rateRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  rateInput: {
    flex: 1,
    fontVariant: ['tabular-nums'],
  },
  applyBtn: {
    minHeight: 44,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemsList: {
    gap: SPACING.sm,
  },
  footerActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginTop: SPACING.xs,
  },
  clearBtn: {
    minHeight: 50,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  primaryBtn: {
    minHeight: 48,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
