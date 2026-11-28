import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { WoodSpecies } from '../../db';
import { type CurrencyCode, formatCurrency } from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface SpeciesListItemProps {
  species: WoodSpecies;
  language: AppLanguage;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onToggleFavorite: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

/** Row card for viewing and managing a single wood species and its default CFT rate. */
export function SpeciesListItem({
  species,
  language,
  currencyCode,
  colors,
  onToggleFavorite,
  onEdit,
  onDelete,
}: SpeciesListItemProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);
  const primaryName = language === 'bn' ? species.nameBn : species.nameEn;
  const secondaryName = language === 'bn' ? species.nameEn : species.nameBn;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('species.actions.favorite')}
        accessibilityState={{ selected: species.isFavorite }}
        onPress={onToggleFavorite}
        hitSlop={8}
        style={styles.starBtn}
      >
        <MaterialCommunityIcons
          name={species.isFavorite ? 'star' : 'star-outline'}
          size={24}
          color={species.isFavorite ? colors.secondary : colors.textMuted}
        />
      </Pressable>

      <View style={styles.infoCol}>
        <Text style={[styles.primaryName, { color: colors.text }]} numberOfLines={1}>
          {primaryName}
        </Text>
        <Text style={[styles.secondaryName, { color: colors.textMuted }]} numberOfLines={1}>
          {secondaryName}
        </Text>
        <Text
          style={[
            styles.rateText,
            { color: species.defaultRatePerCft > 0 ? colors.primary : colors.textMuted },
          ]}
        >
          {species.defaultRatePerCft > 0
            ? `${symbol}${formatCurrency(species.defaultRatePerCft)} ${t('common.perCft')}`
            : t('species.noDefaultRate')}
        </Text>
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.edit')}
          onPress={onEdit}
          hitSlop={8}
          style={styles.iconBtn}
        >
          <MaterialCommunityIcons name="pencil-outline" size={20} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('common.delete')}
          onPress={onDelete}
          hitSlop={8}
          style={styles.iconBtn}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={colors.danger} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.md,
  },
  starBtn: {
    padding: 4,
  },
  infoCol: {
    flex: 1,
    gap: 2,
  },
  primaryName: {
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryName: {
    fontSize: 13,
  },
  rateText: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconBtn: {
    padding: 4,
  },
});
