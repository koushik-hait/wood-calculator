import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SegmentedControl } from '@/src/components/SegmentedControl';
import { useSettings } from '@/src/state/SettingsContext';
import { RADIUS, SPACING } from '@/src/theme';

/** Offline preferences screen for language, theme, default units, and currency. */
export default function SettingsScreen() {
  const { t } = useTranslation();
  const {
    language,
    theme,
    unitSystem,
    currencyCode,
    colors,
    setLanguage,
    setTheme,
    setUnitSystem,
    setCurrencyCode,
  } = useSettings();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.language')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'en' as const, label: t('settings.languages.en') },
            { value: 'bn' as const, label: t('settings.languages.bn') },
          ]}
          value={language}
          onChange={(v) => void setLanguage(v).catch(() => {})}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.theme')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'system' as const, label: t('settings.themes.system') },
            { value: 'light' as const, label: t('settings.themes.light') },
            { value: 'dark' as const, label: t('settings.themes.dark') },
          ]}
          value={theme}
          onChange={(v) => void setTheme(v).catch(() => {})}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.units')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'imperial' as const, label: t('units.imperial') },
            { value: 'metric' as const, label: t('units.metric') },
          ]}
          value={unitSystem}
          onChange={(v) => void setUnitSystem(v).catch(() => {})}
          colors={colors}
        />
      </View>

      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          {t('settings.sections.currency')}
        </Text>
        <SegmentedControl
          options={[
            { value: 'INR' as const, label: t('settings.currencies.INR') },
            { value: 'BDT' as const, label: t('settings.currencies.BDT') },
          ]}
          value={currencyCode}
          onChange={(v) => void setCurrencyCode(v).catch(() => {})}
          colors={colors}
        />
      </View>

      <Text style={[styles.footer, { color: colors.textMuted }]}>{t('settings.footer')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    fontSize: 12,
    textAlign: 'center',
    marginTop: SPACING.sm,
    lineHeight: 18,
  },
});
