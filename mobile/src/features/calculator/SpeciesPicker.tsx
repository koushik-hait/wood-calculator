import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WoodSpecies } from '../../db';
import type { AppLanguage } from '../../i18n';
import { RADIUS, SPACING, type ThemeColors } from '../../theme';

interface SpeciesPickerProps {
  speciesList: ReadonlyArray<WoodSpecies>;
  selectedSpeciesId: number | null;
  language: AppLanguage;
  colors: ThemeColors;
  onSelect: (species: WoodSpecies | null) => void;
}

/** Horizontal chip selector for optional wood species selection. */
export function SpeciesPicker({
  speciesList,
  selectedSpeciesId,
  language,
  colors,
  onSelect,
}: SpeciesPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{t('calc.fields.species')}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: selectedSpeciesId === null }}
          onPress={() => onSelect(null)}
          style={[
            styles.chip,
            {
              backgroundColor:
                selectedSpeciesId === null ? colors.secondary : colors.surface,
              borderColor:
                selectedSpeciesId === null ? colors.secondary : colors.border,
            },
          ]}
        >
          <Text
            style={[
              styles.chipText,
              { color: selectedSpeciesId === null ? colors.secondaryText : colors.text },
            ]}
          >
            {t('common.none')}
          </Text>
        </Pressable>

        {speciesList.map((species) => {
          const active = selectedSpeciesId === species.id;
          const displayName = language === 'bn' ? species.nameBn : species.nameEn;
          return (
            <Pressable
              key={species.id}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onSelect(species)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? colors.secondary : colors.surface,
                  borderColor: active ? colors.secondary : colors.border,
                },
              ]}
            >
              <Text style={[styles.chipText, { color: active ? colors.secondaryText : colors.text }]}>
                {displayName}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: SPACING.xs,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: SPACING.xs,
  },
  row: {
    gap: SPACING.sm,
    paddingVertical: 2,
  },
  chip: {
    minHeight: 38,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
