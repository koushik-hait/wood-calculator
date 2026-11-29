import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NumericField } from '../../components/NumericField';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotItemInput, LotItemRecord, WoodSpecies } from '../../db';
import type { CalcType, CurrencyCode, UnitSystem } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import {
  createEmptyMeasurementDraft,
  evaluateMeasurementForm,
  lotItemToFormDraft,
  type MeasurementFormDraft,
  type MeasurementFormField,
  normalizeNumericInput,
} from './calculatorForm';
import { LiveResultCard } from './LiveResultCard';
import { SpeciesPicker } from './SpeciesPicker';

const TAPER_PRESETS = ['1.00', '0.90', '0.85', '0.80', '0.70'] as const;

interface MeasurementFormProps {
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  initialItem?: LotItemInput | LotItemRecord;
  submitLabel?: string;
  resetDimensionsAfterSubmit?: boolean;
  onManageSpecies?: () => void;
  onSubmit: (item: LotItemInput) => void;
}

/** Reusable wood volume measurement form supporting Round Log, Sawn Timber, and Standing Tree modes. */
export function MeasurementForm({
  unitSystem,
  currencyCode,
  language,
  speciesList,
  colors,
  initialItem,
  submitLabel,
  resetDimensionsAfterSubmit = false,
  onManageSpecies,
  onSubmit,
}: MeasurementFormProps) {
  const { t } = useTranslation();

  const [draft, setDraft] = useState<MeasurementFormDraft>(() =>
    initialItem
      ? lotItemToFormDraft(initialItem)
      : createEmptyMeasurementDraft('round_log', unitSystem),
  );
  const [touched, setTouched] = useState<Partial<Record<MeasurementFormField, boolean>>>({});

  // Sync external unit system toggle when creating a new item (not editing an existing row)
  useEffect(() => {
    if (!initialItem) {
      setDraft((prev) =>
        prev.unitSystem === unitSystem ? prev : { ...prev, unitSystem },
      );
    }
  }, [unitSystem, initialItem]);

  // Clear selected species if it was deleted while the form remained mounted
  useEffect(() => {
    if (
      !initialItem &&
      draft.woodSpeciesId !== null &&
      !speciesList.some((s) => s.id === draft.woodSpeciesId)
    ) {
      setDraft((prev) =>
        prev.woodSpeciesId === null ? prev : { ...prev, woodSpeciesId: null },
      );
    }
  }, [initialItem, draft.woodSpeciesId, speciesList]);

  const evaluation = useMemo(
    () =>
      evaluateMeasurementForm(draft, {
        inputSource: initialItem?.inputSource ?? 'manual',
        rawTranscript: initialItem?.rawTranscript ?? null,
      }),
    [draft, initialItem?.inputSource, initialItem?.rawTranscript],
  );

  const updateField = (field: MeasurementFormField, value: string) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const getFieldError = (field: MeasurementFormField): string | undefined => {
    if (evaluation.valid) return undefined;
    const descriptor = evaluation.fieldErrors[field];
    if (!descriptor) return undefined;
    let shouldShow = Boolean(touched[field]) || draft[field].trim().length > 0;
    if (field === 'lengthMajor') {
      shouldShow =
        shouldShow || Boolean(touched.lengthMinor) || draft.lengthMinor.trim().length > 0;
    } else if (field === 'girthMinor') {
      shouldShow =
        shouldShow || Boolean(touched.girthMajor) || draft.girthMajor.trim().length > 0;
    }
    if (!shouldShow) return undefined;
    return descriptor.params ? t(descriptor.key, descriptor.params) : t(descriptor.key);
  };

  const handleModeChange = (nextMode: CalcType) => {
    setDraft((prev) => ({ ...prev, calcType: nextMode }));
    setTouched({});
  };

  const handleStepQuantity = (delta: number) => {
    const current = Number(normalizeNumericInput(draft.quantity));
    const safeCurrent = Number.isInteger(current) && current >= 1 ? current : 1;
    const next = Math.min(9999, Math.max(1, safeCurrent + delta));
    updateField('quantity', String(next));
  };

  const handleSelectSpecies = (species: WoodSpecies | null) => {
    setDraft((prev) => ({
      ...prev,
      woodSpeciesId: species ? species.id : null,
      ratePerCft:
        species && species.defaultRatePerCft > 0 && prev.ratePerCft.trim().length === 0
          ? String(species.defaultRatePerCft)
          : prev.ratePerCft,
    }));
  };

  const handleClear = () => {
    setDraft((prev) =>
      createEmptyMeasurementDraft(prev.calcType, prev.unitSystem, {
        woodSpeciesId: prev.woodSpeciesId,
        ratePerCft: prev.ratePerCft,
      }),
    );
    setTouched({});
  };

  const handleSubmit = () => {
    if (!evaluation.valid) return;
    onSubmit(evaluation.lotItemInput);
    if (resetDimensionsAfterSubmit) {
      handleClear();
    }
  };

  const isImperial = draft.unitSystem === 'imperial';
  const majorUnit = isImperial ? t('units.ft') : t('units.m');
  const minorUnit = isImperial ? t('units.in') : t('units.cm');
  const currencySymbol = formatCurrencySymbol(currencyCode);
  const parsedQty = Number(normalizeNumericInput(draft.quantity));

  const modeOptions = [
    { value: 'round_log' as const, label: t('calc.modes.roundLog'), testID: 'mode-round_log' },
    { value: 'sawn_timber' as const, label: t('calc.modes.sawnTimber'), testID: 'mode-sawn_timber' },
    {
      value: 'standing_tree' as const,
      label: t('calc.modes.standingTree'),
      testID: 'mode-standing_tree',
    },
  ];

  return (
    <View style={styles.container}>
      <SegmentedControl
        options={modeOptions}
        value={draft.calcType}
        onChange={handleModeChange}
        colors={colors}
      />

      <LiveResultCard
        result={evaluation.valid ? evaluation.result : null}
        quantity={Number.isInteger(parsedQty) && parsedQty > 0 ? parsedQty : 1}
        currencyCode={currencyCode}
        colors={colors}
      />

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        {/* Length / Usable Height */}
        <Text style={[styles.groupTitle, { color: colors.text }]}>
          {draft.calcType === 'standing_tree'
            ? t('calc.fields.usableHeight')
            : t('calc.fields.length')}
        </Text>
        <View style={styles.row}>
          <NumericField
            testID="field-length-major"
            label={majorUnit}
            unit={majorUnit}
            value={draft.lengthMajor}
            onChangeText={(v) => updateField('lengthMajor', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, lengthMajor: true }))}
            error={getFieldError('lengthMajor')}
            colors={colors}
          />
          <NumericField
            testID="field-length-minor"
            label={minorUnit}
            unit={minorUnit}
            value={draft.lengthMinor}
            onChangeText={(v) => updateField('lengthMinor', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, lengthMinor: true }))}
            error={getFieldError('lengthMinor')}
            colors={colors}
          />
        </View>

        {/* Mode-specific dimensions */}
        {draft.calcType === 'sawn_timber' ? (
          <View style={styles.row}>
            <NumericField
              testID="field-width"
              label={t('calc.fields.width')}
              unit={minorUnit}
              value={draft.widthInput}
              onChangeText={(v) => updateField('widthInput', v)}
              onBlur={() => setTouched((prev) => ({ ...prev, widthInput: true }))}
              error={getFieldError('widthInput')}
              colors={colors}
            />
            <NumericField
              testID="field-thickness"
              label={t('calc.fields.thickness')}
              unit={minorUnit}
              value={draft.thicknessInput}
              onChangeText={(v) => updateField('thicknessInput', v)}
              onBlur={() => setTouched((prev) => ({ ...prev, thicknessInput: true }))}
              error={getFieldError('thicknessInput')}
              colors={colors}
            />
          </View>
        ) : (
          <>
            <Text style={[styles.groupTitle, { color: colors.text }]}>
              {draft.calcType === 'standing_tree'
                ? t('calc.fields.breastGirth')
                : t('calc.fields.girth')}
            </Text>
            <View style={styles.row}>
              <NumericField
                testID="field-girth-major"
                label={majorUnit}
                unit={majorUnit}
                value={draft.girthMajor}
                onChangeText={(v) => updateField('girthMajor', v)}
                onBlur={() => setTouched((prev) => ({ ...prev, girthMajor: true }))}
                error={getFieldError('girthMajor')}
                colors={colors}
              />
              <NumericField
                testID="field-girth-minor"
                label={minorUnit}
                unit={minorUnit}
                value={draft.girthMinor}
                onChangeText={(v) => updateField('girthMinor', v)}
                onBlur={() => setTouched((prev) => ({ ...prev, girthMinor: true }))}
                error={getFieldError('girthMinor')}
                colors={colors}
              />
            </View>
          </>
        )}

        {/* Standing tree taper factor */}
        {draft.calcType === 'standing_tree' ? (
          <View style={styles.taperSection}>
            <View style={styles.row}>
              <NumericField
                testID="field-taper"
                label={t('calc.fields.taperFactor')}
                value={draft.taperFactor}
                onChangeText={(v) => updateField('taperFactor', v)}
                onBlur={() => setTouched((prev) => ({ ...prev, taperFactor: true }))}
                placeholder="1.00"
                error={getFieldError('taperFactor')}
                colors={colors}
              />
            </View>
            <View style={styles.presetRow}>
              {TAPER_PRESETS.map((preset) => {
                const active = normalizeNumericInput(draft.taperFactor) === preset;
                return (
                  <Pressable
                    key={preset}
                    testID={`taper-preset-${preset}`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => updateField('taperFactor', preset)}
                    style={[
                      styles.presetChip,
                      {
                        backgroundColor: active ? colors.secondary : colors.surfaceMuted,
                        borderColor: active ? colors.secondary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        { color: active ? colors.secondaryText : colors.text },
                      ]}
                    >
                      {preset}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Quantity stepper + Rate */}
        <View style={styles.row}>
          <View style={styles.qtyColumn}>
            <Text style={[styles.qtyLabel, { color: colors.textMuted }]}>
              {draft.calcType === 'standing_tree'
                ? t('calc.fields.trees')
                : t('calc.fields.quantity')}
            </Text>
            <View style={styles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease quantity"
                onPress={() => handleStepQuantity(-1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>−</Text>
              </Pressable>
              <View style={styles.qtyInputWrap}>
                <NumericField
                  testID="field-quantity"
                  accessibilityLabel={
                    draft.calcType === 'standing_tree'
                      ? t('calc.fields.trees')
                      : t('calc.fields.quantity')
                  }
                  value={draft.quantity}
                  onChangeText={(v) => updateField('quantity', v)}
                  onBlur={() => setTouched((prev) => ({ ...prev, quantity: true }))}
                  keyboardType="number-pad"
                  placeholder="1"
                  error={getFieldError('quantity')}
                  colors={colors}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase quantity"
                onPress={() => handleStepQuantity(1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceMuted, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>+</Text>
              </Pressable>
            </View>
          </View>

          <NumericField
            testID="field-rate"
            label={t('calc.fields.ratePerCft')}
            unit={`${currencySymbol}`}
            value={draft.ratePerCft}
            onChangeText={(v) => updateField('ratePerCft', v)}
            onBlur={() => setTouched((prev) => ({ ...prev, ratePerCft: true }))}
            placeholder="0"
            error={getFieldError('ratePerCft')}
            colors={colors}
          />
        </View>

        <SpeciesPicker
          speciesList={speciesList}
          selectedSpeciesId={draft.woodSpeciesId}
          language={language}
          colors={colors}
          onSelect={handleSelectSpecies}
          onManagePress={onManageSpecies}
        />
      </View>

      <View style={styles.actionRow}>
        <Pressable
          accessibilityRole="button"
          onPress={handleClear}
          style={[
            styles.secondaryBtn,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
            {t('common.clear')}
          </Text>
        </Pressable>

        <Pressable
          testID="measurement-submit-btn"
          accessibilityRole="button"
          accessibilityState={{ disabled: !evaluation.valid }}
          disabled={!evaluation.valid}
          onPress={handleSubmit}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: evaluation.valid ? colors.primary : colors.surfaceMuted,
              opacity: evaluation.valid ? 1 : 0.65,
            },
          ]}
        >
          <Text
            style={[
              styles.primaryBtnText,
              { color: evaluation.valid ? colors.primaryText : colors.textMuted },
            ]}
          >
            {submitLabel ?? t('calc.actions.addToLot')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: SPACING.md,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  groupTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: -SPACING.sm,
  },
  row: {
    flexDirection: 'row',
    gap: SPACING.md,
    alignItems: 'flex-start',
  },
  taperSection: {
    gap: SPACING.sm,
  },
  presetRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  presetChip: {
    flex: 1,
    minHeight: 36,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  qtyColumn: {
    flex: 1,
  },
  qtyLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.xs,
  },
  stepBtn: {
    width: 40,
    height: 48,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnText: {
    fontSize: 20,
    fontWeight: '700',
  },
  qtyInputWrap: {
    flex: 1,
    flexDirection: 'row',
  },
  actionRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  secondaryBtn: {
    minHeight: 50,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  primaryBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
