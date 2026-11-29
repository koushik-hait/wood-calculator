import { useFocusEffect, useRouter } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { listSpecies, type LotItemInput, type WoodSpecies } from '@/src/db';
import { formatCft } from '@/src/domain/math';
import { MeasurementForm } from '@/src/features/calculator/MeasurementForm';
import { useLotCart } from '@/src/state/LotCartContext';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Main Calculator tab screen with quick unit/language toggles and Add-to-Lot workflow. */
export default function CalculatorScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const db = useSQLiteContext();
  const { language, unitSystem, currencyCode, colors, setLanguage, setUnitSystem } = useSettings();
  const { addItem } = useLotCart();

  const [speciesList, setSpeciesList] = useState<WoodSpecies[]>([]);
  const [lastAddedCft, setLastAddedCft] = useState<string | null>(null);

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

  const handleAddToLot = (item: LotItemInput) => {
    const added = addItem(item);
    setLastAddedCft(formatCft(added.volumeCft));
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.screen, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.screen}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.topBar}>
            <Text style={[styles.heading, { color: colors.text }]} numberOfLines={1}>
              {t('app.name')}
            </Text>
            <View style={styles.pillGroup}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  unitSystem === 'imperial' ? t('units.imperial') : t('units.metric')
                }
                onPress={() =>
                  void setUnitSystem(unitSystem === 'imperial' ? 'metric' : 'imperial').catch(
                    () => {},
                  )
                }
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.text }]}>
                  {unitSystem === 'imperial' ? t('units.imperial') : t('units.metric')}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={language === 'en' ? 'Switch to Bengali' : 'Switch to English'}
                onPress={() => void setLanguage(language === 'en' ? 'bn' : 'en').catch(() => {})}
                style={[
                  styles.quickPill,
                  { backgroundColor: colors.primary, borderColor: colors.primary },
                ]}
              >
                <Text style={[styles.quickPillText, { color: colors.primaryText }]}>
                  {language === 'en' ? 'বাংলা' : 'EN'}
                </Text>
              </Pressable>
            </View>
          </View>

          {lastAddedCft ? (
            <View
              accessibilityLiveRegion="polite"
              style={[
                styles.banner,
                { backgroundColor: colors.successSurface, borderColor: colors.primary },
              ]}
            >
              <Text style={[styles.bannerText, { color: colors.text }]}>
                {t('calc.feedback.addedToLot', { cft: lastAddedCft })}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setLastAddedCft(null);
                  router.push('/(tabs)/lot');
                }}
              >
                <Text style={[styles.bannerLink, { color: colors.primary }]}>
                  {t('calc.actions.viewLot')}
                </Text>
              </Pressable>
            </View>
          ) : null}

          <MeasurementForm
            unitSystem={unitSystem}
            currencyCode={currencyCode}
            language={language}
            speciesList={speciesList}
            colors={colors}
            resetDimensionsAfterSubmit
            onManageSpecies={() => router.push('/species')}
            onSubmit={handleAddToLot}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  heading: {
    flex: 1,
    fontSize: 18,
    fontWeight: '800',
  },
  pillGroup: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  quickPill: {
    minHeight: 36,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  bannerText: {
    flex: 1,
    marginRight: SPACING.sm,
    fontSize: 13,
    fontWeight: '600',
  },
  bannerLink: {
    fontSize: 13,
    fontWeight: '800',
  },
});
