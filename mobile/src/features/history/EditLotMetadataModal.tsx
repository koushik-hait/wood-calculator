import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SegmentedControl } from '../../components/SegmentedControl';
import type { LotRecord, UpdateLotMetadataPatch } from '../../db';
import type { CurrencyCode } from '../../domain/math';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';

interface EditLotMetadataModalProps {
  visible: boolean;
  lot: LotRecord | null;
  colors: ThemeColors;
  onClose: () => void;
  onSave: (patch: UpdateLotMetadataPatch) => Promise<void>;
}

/** Modal form for editing a saved lot's title, customer name, notes, and currency. */
export function EditLotMetadataModal({
  visible,
  lot,
  colors,
  onClose,
  onSave,
}: EditLotMetadataModalProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [notes, setNotes] = useState('');
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>('INR');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (lot && visible) {
      setTitle(lot.title);
      setCustomerName(lot.customerName);
      setNotes(lot.notes);
      setCurrencyCode(lot.currencyCode);
    }
  }, [lot, visible]);

  const titleValid = title.trim().length > 0;

  const handleSave = async () => {
    if (!titleValid || saving) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        customerName: customerName.trim(),
        notes: notes.trim(),
        currencyCode,
      });
      onClose();
    } catch {
      // Parent handles error reporting; keep modal open to preserve user edits.
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.headerTitle, { color: colors.text }]}>
            {t('lot.detail.editDetailsTitle')}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            onPress={onClose}
            hitSlop={8}
          >
            <Text style={[styles.closeText, { color: colors.primary }]}>{t('common.close')}</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('lot.fields.title')}</Text>
            <TextInput
              testID="edit-lot-title-input"
              accessibilityLabel={t('lot.fields.title')}
              value={title}
              onChangeText={setTitle}
              placeholder={t('lot.fields.titlePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: titleValid ? colors.border : colors.danger,
                  backgroundColor: colors.surface,
                },
              ]}
            />
            {!titleValid ? (
              <Text style={[styles.error, { color: colors.danger }]}>
                {t('calc.errors.required')}
              </Text>
            ) : null}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('lot.fields.customerName')}
            </Text>
            <TextInput
              testID="edit-lot-customer-input"
              accessibilityLabel={t('lot.fields.customerName')}
              value={customerName}
              onChangeText={setCustomerName}
              placeholder={t('lot.fields.customerPlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>{t('lot.fields.notes')}</Text>
            <TextInput
              testID="edit-lot-notes-input"
              accessibilityLabel={t('lot.fields.notes')}
              value={notes}
              onChangeText={setNotes}
              placeholder={t('lot.fields.notesPlaceholder')}
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.input,
                styles.notesInput,
                { color: colors.text, borderColor: colors.border, backgroundColor: colors.surface },
              ]}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.textMuted }]}>
              {t('lot.fields.currency')}
            </Text>
            <SegmentedControl
              options={[
                { value: 'INR' as const, label: t('settings.currencies.INR'), testID: 'edit-lot-currency-inr' },
                { value: 'BDT' as const, label: t('settings.currencies.BDT'), testID: 'edit-lot-currency-bdt' },
              ]}
              value={currencyCode}
              onChange={setCurrencyCode}
              colors={colors}
            />
          </View>

          <Pressable
            testID="edit-lot-save-btn"
            accessibilityRole="button"
            accessibilityLabel={t('common.save')}
            accessibilityState={{ disabled: !titleValid || saving }}
            disabled={!titleValid || saving}
            onPress={() => void handleSave()}
            style={[
              styles.saveBtn,
              {
                backgroundColor: titleValid ? colors.primary : colors.surfaceMuted,
                opacity: titleValid && !saving ? 1 : 0.6,
              },
            ]}
          >
            <Text
              style={[
                styles.saveBtnText,
                { color: titleValid ? colors.primaryText : colors.textMuted },
              ]}
            >
              {t('common.save')}
            </Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    minHeight: 46,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.md,
    fontSize: 15,
  },
  notesInput: {
    minHeight: 72,
    paddingTop: SPACING.sm,
    textAlignVertical: 'top',
  },
  error: {
    fontSize: 12,
    fontWeight: '500',
  },
  saveBtn: {
    minHeight: 50,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.sm,
  },
  saveBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
});
