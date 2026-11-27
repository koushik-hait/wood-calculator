import { useTranslation } from 'react-i18next';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { LotItemInput, LotItemRecord, WoodSpecies } from '../../db';
import type { CurrencyCode, UnitSystem } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { SPACING, type ThemeColors } from '../../theme';
import { MeasurementForm } from '../calculator/MeasurementForm';

interface EditItemModalProps {
  visible: boolean;
  title: string;
  initialItem?: LotItemInput | LotItemRecord;
  unitSystem: UnitSystem;
  currencyCode: CurrencyCode;
  language: AppLanguage;
  speciesList: ReadonlyArray<WoodSpecies>;
  colors: ThemeColors;
  onClose: () => void;
  onSubmit: (item: LotItemInput) => void;
}

/** Full-screen modal wrapper around MeasurementForm that mounts fresh state whenever opened. */
export function EditItemModal({
  visible,
  title,
  initialItem,
  unitSystem,
  currencyCode,
  language,
  speciesList,
  colors,
  onClose,
  onSubmit,
}: EditItemModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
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
          {visible ? (
            <MeasurementForm
              unitSystem={initialItem?.unitSystem ?? unitSystem}
              currencyCode={currencyCode}
              language={language}
              speciesList={speciesList}
              colors={colors}
              initialItem={initialItem}
              submitLabel={t('calc.actions.saveChanges')}
              onSubmit={onSubmit}
            />
          ) : null}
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
  title: {
    fontSize: 17,
    fontWeight: '800',
  },
  closeText: {
    fontSize: 15,
    fontWeight: '700',
  },
  body: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xl * 2,
  },
});
