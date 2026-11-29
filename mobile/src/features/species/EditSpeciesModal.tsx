import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NumericField } from '../../components/NumericField';
import type { CreateSpeciesInput, WoodSpecies } from '../../db';
import type { CurrencyCode } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import {
  createEmptySpeciesDraft,
  type SpeciesField,
  type SpeciesFormDraft,
  speciesToFormDraft,
  validateSpeciesForm,
} from './speciesForm';

interface EditSpeciesModalProps {
  visible: boolean;
  title: string;
  initialSpecies?: WoodSpecies;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (input: CreateSpeciesInput) => Promise<void>;
}

interface EditSpeciesFormBodyProps {
  title: string;
  initialSpecies?: WoodSpecies;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (input: CreateSpeciesInput) => Promise<void>;
}

function EditSpeciesFormBody({
  title,
  initialSpecies,
  currencyCode,
  colors,
  onClose,
  onSave,
}: EditSpeciesFormBodyProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  const [draft, setDraft] = useState<SpeciesFormDraft>(() =>
    initialSpecies ? speciesToFormDraft(initialSpecies) : createEmptySpeciesDraft(),
  );
  const [touched, setTouched] = useState<Partial<Record<SpeciesField, boolean>>>({});
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const evaluation = useMemo(() => validateSpeciesForm(draft), [draft]);

  const getError = (field: SpeciesField): string | undefined => {
    if (evaluation.valid) return undefined;
    const err = evaluation.fieldErrors[field];
    if (!err) return undefined;
    const raw = draft[field];
    if (!touched[field] && raw.trim().length === 0) return undefined;
    return t(err.key);
  };

  const handleSave = async () => {
    setTouched({ nameEn: true, nameBn: true, defaultRatePerCft: true });
    if (!evaluation.valid || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await onSave(evaluation.value);
      onClose();
    } catch {
      // Caller surfaces alert; keep modal open with user edits intact.
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const nameEnErr = getError('nameEn');
  const nameBnErr = getError('nameBn');
  const rateErr = getError('defaultRatePerCft');

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{title}</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
          onPress={onClose}
          hitSlop={8}
        >
          <Text style={[styles.closeText, { color: colors.primary }]}>{t('common.close')}</Text>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('species.fields.nameEn')}
            </Text>
            <TextInput
              testID="species-name-en"
              value={draft.nameEn}
              onChangeText={(nameEn) => {
                setTouched((prev) => ({ ...prev, nameEn: true }));
                setDraft((prev) => ({ ...prev, nameEn }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, nameEn: true }))}
              placeholder={t('species.fields.nameEnPlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('species.fields.nameEn')}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: nameEnErr ? colors.danger : colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {nameEnErr ? (
              <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
                {nameEnErr}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('species.fields.nameBn')}
            </Text>
            <TextInput
              testID="species-name-bn"
              value={draft.nameBn}
              onChangeText={(nameBn) => {
                setTouched((prev) => ({ ...prev, nameBn: true }));
                setDraft((prev) => ({ ...prev, nameBn }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, nameBn: true }))}
              placeholder={t('species.fields.nameBnPlaceholder')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('species.fields.nameBn')}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: nameBnErr ? colors.danger : colors.border,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {nameBnErr ? (
              <Text style={[styles.error, { color: colors.danger }]} accessibilityRole="alert">
                {nameBnErr}
              </Text>
            ) : null}
          </View>

          <View style={styles.row}>
            <NumericField
              testID="species-rate"
              label={t('species.fields.defaultRate')}
              unit={symbol}
              value={draft.defaultRatePerCft}
              onChangeText={(defaultRatePerCft) => {
                setTouched((prev) => ({ ...prev, defaultRatePerCft: true }));
                setDraft((prev) => ({ ...prev, defaultRatePerCft }));
              }}
              onBlur={() => setTouched((prev) => ({ ...prev, defaultRatePerCft: true }))}
              placeholder="0"
              error={rateErr}
              colors={colors}
            />
          </View>

          <Pressable
            testID="species-favorite-toggle"
            accessibilityRole="checkbox"
            accessibilityLabel={t('species.fields.markFavorite')}
            accessibilityState={{ checked: draft.isFavorite }}
            onPress={() => setDraft((prev) => ({ ...prev, isFavorite: !prev.isFavorite }))}
            style={[
              styles.favoriteRow,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <MaterialCommunityIcons
              name={draft.isFavorite ? 'star' : 'star-outline'}
              size={22}
              color={draft.isFavorite ? colors.secondary : colors.textMuted}
            />
            <Text style={[styles.favoriteText, { color: colors.text }]}>
              {t('species.fields.markFavorite')}
            </Text>
          </Pressable>

          <Pressable
            testID="species-save-btn"
            accessibilityRole="button"
            accessibilityState={{ disabled: !evaluation.valid || saving }}
            disabled={!evaluation.valid || saving}
            onPress={() => void handleSave()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: evaluation.valid ? colors.primary : colors.surfaceMuted,
                opacity: evaluation.valid && !saving ? 1 : 0.6,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                { color: evaluation.valid ? colors.primaryText : colors.textMuted },
              ]}
            >
              {t('common.save')}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

/** Modal wrapping the species create/edit form; unmounts inner state when hidden. */
export function EditSpeciesModal({
  visible,
  title,
  initialSpecies,
  currencyCode,
  colors,
  onClose,
  onSave,
}: EditSpeciesModalProps) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <EditSpeciesFormBody
          key={initialSpecies ? `edit-${initialSpecies.id}` : 'create'}
          title={title}
          initialSpecies={initialSpecies}
          currencyCode={currencyCode}
          colors={colors}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
  },
  input: {
    minHeight: 48,
    borderWidth: 1.5,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  row: {
    flexDirection: 'row',
  },
  error: {
    fontSize: 12,
    fontWeight: '500',
  },
  favoriteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    minHeight: 48,
    paddingHorizontal: SPACING.md,
  },
  favoriteText: {
    fontSize: 15,
    fontWeight: '600',
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
