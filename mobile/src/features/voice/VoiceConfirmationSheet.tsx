import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NumericField } from '../../components/NumericField';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotItemInput, WoodSpecies } from '../../db';
import {
  type CalcType,
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
  type UnitSystem,
} from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import {
  lotItemToFormDraft,
  type MeasurementFormDraft,
  type MeasurementFormField,
} from '../calculator/calculatorForm';
import { SpeciesPicker } from '../calculator/SpeciesPicker';
import {
  evaluateVoiceItemDraft,
  MODE_EXCLUDED_FIELDS,
  type VoiceNormalizedSession,
  type VoiceParsedItemDraft,
} from './voiceContract';

interface VoiceConfirmationSheetProps {
  visible: boolean;
  session: VoiceNormalizedSession | null;
  source: 'online' | 'offline' | null;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  onConfirmItems: (items: LotItemInput[]) => void;
  onRetry: () => void;
  onEnterManually: () => void;
  onClose: () => void;
}

/** Inline-editable bottom sheet modal for reviewing and confirming voice-parsed timber items. */
export function VoiceConfirmationSheet({
  visible,
  session,
  source,
  currencyCode,
  language,
  speciesList,
  colors,
  onConfirmItems,
  onRetry,
  onEnterManually,
  onClose,
}: VoiceConfirmationSheetProps) {
  const { t } = useTranslation();
  const [items, setItems] = useState<VoiceParsedItemDraft[]>([]);

  useEffect(() => {
    if (visible) {
      setItems(session?.items ?? []);
    }
  }, [visible, session]);

  if (!visible || !session) return null;

  const updateItemDraft = (
    index: number,
    updater: (prev: MeasurementFormDraft, item: VoiceParsedItemDraft) => MeasurementFormDraft,
    editedField?: MeasurementFormField,
  ) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const nextDraft = updater(item.draft, item);
        const excluded = MODE_EXCLUDED_FIELDS[nextDraft.calcType];
        const remainingUncertain = item.uncertainFields.filter(
          (f) => f !== editedField && !excluded.has(f),
        );
        const isStillUncertain = remainingUncertain.length > 0;
        const reviewedByUser = editedField ? !isStillUncertain : item.reviewedByUser && !isStillUncertain;
        return evaluateVoiceItemDraft(
          {
            id: item.id,
            draft: nextDraft,
            confidence: item.confidence,
            uncertainFields: remainingUncertain,
            reviewedByUser,
          },
          session.transcriptBn,
        );
      }),
    );
  };

  const handleUnitSystemChange = (index: number, unitSystem: UnitSystem) => {
    updateItemDraft(index, (d, item) => {
      if (d.unitSystem === unitSystem) return d;
      if (!item.evaluation.valid) {
        return { ...d, unitSystem };
      }
      const converted = lotItemToFormDraft({
        ...item.evaluation.lotItemInput,
        unitSystem,
      });
      return {
        ...converted,
        ratePerCft: d.ratePerCft,
        woodSpeciesId: d.woodSpeciesId,
      };
    });
  };

  const handleAcknowledgeItem = (index: number) => {
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        return evaluateVoiceItemDraft(
          {
            id: item.id,
            draft: item.draft,
            confidence: item.confidence,
            uncertainFields: [],
            reviewedByUser: true,
          },
          session.transcriptBn,
        );
      }),
    );
  };

  const canConfirm =
    !session.unintelligible &&
    items.length > 0 &&
    items.every((item) => item.evaluation.valid && !item.needsReview);

  const handleConfirm = () => {
    if (!canConfirm) return;
    const lotItems = items
      .map((i) => (i.evaluation.valid ? i.evaluation.lotItemInput : null))
      .filter((x): x is LotItemInput => x !== null);
    onConfirmItems(lotItems);
  };

  const currencySymbol = formatCurrencySymbol(currencyCode);

  const getFieldMessage = (
    item: VoiceParsedItemDraft,
    field: MeasurementFormField,
  ): string | undefined => {
    if (!item.evaluation.valid) {
      const err = item.evaluation.fieldErrors[field];
      if (err) {
        return err.params ? t(err.key, err.params) : t(err.key);
      }
    }
    if (item.needsReview && item.uncertainFields.includes(field)) {
      return t('voice.sheet.needsReview');
    }
    return undefined;
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <Text style={[styles.title, { color: colors.text }]}>{t('voice.sheet.title')}</Text>
              <View style={[styles.sourcePill, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.sourceText, { color: colors.textMuted }]}>
                  {source === 'offline' ? t('voice.sheet.sourceOffline') : t('voice.sheet.sourceOnline')}
                </Text>
              </View>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose}>
              <Text style={[styles.closeLink, { color: colors.textMuted }]}>{t('common.close')}</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            <View style={[styles.transcriptCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>{t('voice.sheet.transcriptBn')}</Text>
              <Text style={[styles.transcriptText, { color: colors.text }]}>{session.transcriptBn || '—'}</Text>
              {session.translationEn ? (
                <>
                  <Text style={[styles.metaLabel, { color: colors.textMuted, marginTop: SPACING.xs }]}>
                    {t('voice.sheet.translationEn')}
                  </Text>
                  <Text style={[styles.translationText, { color: colors.textMuted }]}>
                    {session.translationEn}
                  </Text>
                </>
              ) : null}
            </View>

            {session.unintelligible ? (
              <View style={[styles.amberCard, { backgroundColor: colors.warningSurface, borderColor: colors.warning }]}>
                <Text style={[styles.amberText, { color: colors.text }]}>
                  {t('voice.errors.unintelligible')}
                </Text>
                <View style={styles.rowActions}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={onRetry}
                    style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                  >
                    <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                      {t('voice.actions.tryAgain')}
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="voice-manual-fallback-btn"
                    accessibilityRole="button"
                    onPress={onEnterManually}
                    style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
                  >
                    <Text style={[styles.primaryBtnText, { color: colors.primaryText }]}>
                      {t('voice.actions.enterManually')}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              items.map((item, idx) => {
                const isImperial = item.draft.unitSystem === 'imperial';
                const showLengthMinor =
                  item.draft.lengthMinor.trim().length > 0 ||
                  (item.needsReview && item.uncertainFields.includes('lengthMinor'));

                return (
                  <View
                    key={item.id}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: item.needsReview ? colors.warningSurface : colors.surface,
                        borderColor: item.needsReview ? colors.warning : colors.border,
                      },
                    ]}
                  >
                    <View style={styles.itemHeader}>
                      <Text style={[styles.itemTitle, { color: colors.text }]}>
                        {t('voice.sheet.itemLabel', { index: idx + 1 })}
                      </Text>
                      <Text style={[styles.confTag, { color: item.needsReview ? colors.warning : colors.primary }]}>
                        {t('voice.sheet.confidenceTag', { percent: Math.round(item.confidence * 100) })}
                        {' · '}
                        {item.needsReview ? t('voice.sheet.needsReview') : t('voice.sheet.reviewed')}
                      </Text>
                    </View>

                    {item.needsReview ? (
                      <Text style={[styles.lockNote, { color: colors.warning }]}>
                        {t('voice.sheet.reviewLockNote')}
                      </Text>
                    ) : null}

                    <SegmentedControl<CalcType>
                      value={item.draft.calcType}
                      options={[
                        { value: 'round_log', label: t('calc.modes.roundLog') },
                        { value: 'sawn_timber', label: t('calc.modes.sawnTimber') },
                        { value: 'standing_tree', label: t('calc.modes.standingTree') },
                      ]}
                      onChange={(calcType) => updateItemDraft(idx, (d) => ({ ...d, calcType }))}
                      colors={colors}
                    />

                    <SegmentedControl<UnitSystem>
                      value={item.draft.unitSystem}
                      options={[
                        {
                          value: 'imperial',
                          label: t('units.imperial'),
                          testID: `voice-item-${idx}-unit-imperial`,
                        },
                        {
                          value: 'metric',
                          label: t('units.metric'),
                          testID: `voice-item-${idx}-unit-metric`,
                        },
                      ]}
                      onChange={(unitSystem) => handleUnitSystemChange(idx, unitSystem)}
                      colors={colors}
                    />

                    <View style={styles.fieldRow}>
                      <View style={styles.fieldHalf}>
                        <NumericField
                          testID={`voice-item-${idx}-length`}
                          label={
                            item.draft.calcType === 'standing_tree'
                              ? t('calc.fields.usableHeight')
                              : t('calc.fields.length')
                          }
                          unit={isImperial ? t('units.ft') : t('units.m')}
                          value={item.draft.lengthMajor}
                          onChangeText={(v) =>
                            updateItemDraft(idx, (d) => ({ ...d, lengthMajor: v }), 'lengthMajor')
                          }
                          error={getFieldMessage(item, 'lengthMajor')}
                          colors={colors}
                        />
                      </View>
                      {showLengthMinor ? (
                        <View style={styles.fieldHalf}>
                          <NumericField
                            testID={`voice-item-${idx}-length-minor`}
                            label={isImperial ? t('units.in') : t('units.cm')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.lengthMinor}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, lengthMinor: v }), 'lengthMinor')
                            }
                            error={getFieldMessage(item, 'lengthMinor')}
                            colors={colors}
                          />
                        </View>
                      ) : null}
                      <View style={styles.fieldHalf}>
                        {item.draft.calcType === 'sawn_timber' ? (
                          <NumericField
                            testID={`voice-item-${idx}-width`}
                            label={t('calc.fields.width')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.widthInput}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, widthInput: v }), 'widthInput')
                            }
                            error={getFieldMessage(item, 'widthInput')}
                            colors={colors}
                          />
                        ) : (
                          <NumericField
                            testID={`voice-item-${idx}-girth`}
                            label={
                              item.draft.calcType === 'standing_tree'
                                ? t('calc.fields.breastGirth')
                                : t('calc.fields.girth')
                            }
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.girthMinor}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, girthMinor: v }), 'girthMinor')
                            }
                            error={getFieldMessage(item, 'girthMinor')}
                            colors={colors}
                          />
                        )}
                      </View>
                    </View>

                    <View style={styles.fieldRow}>
                      {item.draft.calcType === 'sawn_timber' ? (
                        <View style={styles.fieldHalf}>
                          <NumericField
                            testID={`voice-item-${idx}-thickness`}
                            label={t('calc.fields.thickness')}
                            unit={isImperial ? t('units.in') : t('units.cm')}
                            value={item.draft.thicknessInput}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, thicknessInput: v }), 'thicknessInput')
                            }
                            error={getFieldMessage(item, 'thicknessInput')}
                            colors={colors}
                          />
                        </View>
                      ) : null}
                      {item.draft.calcType === 'standing_tree' ? (
                        <View style={styles.fieldHalf}>
                          <NumericField
                            testID={`voice-item-${idx}-taper`}
                            label={t('calc.fields.taperFactor')}
                            value={item.draft.taperFactor}
                            onChangeText={(v) =>
                              updateItemDraft(idx, (d) => ({ ...d, taperFactor: v }), 'taperFactor')
                            }
                            error={getFieldMessage(item, 'taperFactor')}
                            colors={colors}
                          />
                        </View>
                      ) : null}
                      <View style={styles.fieldHalf}>
                        <NumericField
                          testID={`voice-item-${idx}-quantity`}
                          label={
                            item.draft.calcType === 'standing_tree'
                              ? t('calc.fields.trees')
                              : t('calc.fields.quantity')
                          }
                          value={item.draft.quantity}
                          keyboardType="number-pad"
                          onChangeText={(v) =>
                            updateItemDraft(idx, (d) => ({ ...d, quantity: v }), 'quantity')
                          }
                          error={getFieldMessage(item, 'quantity')}
                          colors={colors}
                        />
                      </View>
                      <View style={styles.fieldHalf}>
                        <NumericField
                          testID={`voice-item-${idx}-rate`}
                          label={t('calc.fields.ratePerCft')}
                          unit={currencySymbol}
                          value={item.draft.ratePerCft}
                          onChangeText={(v) =>
                            updateItemDraft(idx, (d) => ({ ...d, ratePerCft: v }), 'ratePerCft')
                          }
                          error={getFieldMessage(item, 'ratePerCft')}
                          colors={colors}
                        />
                      </View>
                    </View>

                    <SpeciesPicker
                      speciesList={speciesList}
                      selectedSpeciesId={item.draft.woodSpeciesId}
                      language={language}
                      colors={colors}
                      onSelect={(s) =>
                        updateItemDraft(idx, (d) => ({
                          ...d,
                          woodSpeciesId: s?.id ?? null,
                          ratePerCft:
                            s && s.defaultRatePerCft > 0 ? String(s.defaultRatePerCft) : d.ratePerCft,
                        }))
                      }
                    />

                    {item.evaluation.valid ? (
                      <View style={styles.calcSummaryRow}>
                        <Text style={[styles.calcSummaryText, { color: colors.primary }]}>
                          {formatCft(item.evaluation.result.totalCft)} {t('common.cft')} ·{' '}
                          {formatCbm(item.evaluation.result.totalCbm)} {t('common.cbm')}
                        </Text>
                        <Text style={[styles.calcSummaryText, { color: colors.text }]}>
                          {currencySymbol}
                          {formatCurrency(item.evaluation.result.amount)}
                        </Text>
                      </View>
                    ) : null}

                    {item.needsReview && item.evaluation.valid ? (
                      <Pressable
                        testID={`voice-ack-btn-${idx}`}
                        accessibilityRole="button"
                        onPress={() => handleAcknowledgeItem(idx)}
                        style={[styles.ackBtn, { borderColor: colors.warning, backgroundColor: colors.surface }]}
                      >
                        <Text style={[styles.ackBtnText, { color: colors.warning }]}>
                          {t('voice.actions.confirmReviewed')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>

          {!session.unintelligible ? (
            <View style={[styles.footerActions, { borderTopColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                onPress={onRetry}
                style={[styles.secondaryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              >
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {t('voice.actions.tryAgain')}
                </Text>
              </Pressable>
              <Pressable
                testID="voice-confirm-btn"
                accessibilityRole="button"
                accessibilityState={{ disabled: !canConfirm }}
                disabled={!canConfirm}
                onPress={handleConfirm}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: canConfirm ? colors.primary : colors.surfaceMuted,
                    opacity: canConfirm ? 1 : 0.65,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.primaryBtnText,
                    { color: canConfirm ? colors.primaryText : colors.textMuted },
                  ]}
                >
                  {t('voice.actions.confirmAdd')}
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    maxHeight: '88%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    paddingTop: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.sm,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  title: { fontSize: 17, fontWeight: '800' },
  sourcePill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  sourceText: { fontSize: 11, fontWeight: '700' },
  closeLink: { fontSize: 14, fontWeight: '700' },
  scrollContent: {
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.lg,
    gap: SPACING.md,
  },
  transcriptCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 2,
  },
  metaLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  transcriptText: { fontSize: 15, fontWeight: '700' },
  translationText: { fontSize: 13 },
  amberCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  amberText: { fontSize: 14, fontWeight: '600' },
  itemCard: {
    borderWidth: 1,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: { fontSize: 15, fontWeight: '800' },
  confTag: { fontSize: 12, fontWeight: '700' },
  lockNote: { fontSize: 12, fontWeight: '600' },
  fieldRow: { flexDirection: 'row', gap: SPACING.sm },
  fieldHalf: { flex: 1 },
  calcSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: SPACING.xs,
  },
  calcSummaryText: { fontSize: 14, fontWeight: '800' },
  ackBtn: {
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
  },
  ackBtnText: { fontSize: 13, fontWeight: '700' },
  footerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    padding: SPACING.lg,
    borderTopWidth: 1,
  },
  rowActions: { flexDirection: 'row', gap: SPACING.sm },
  secondaryBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '700' },
  primaryBtn: {
    flex: 2,
    minHeight: 44,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '800' },
});
