import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LotItemInput } from '../../db';
import { type CurrencyCode, formatCft, formatCurrency } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';
import { formatItemDimensions } from '../calculator/calculatorForm';

interface LotItemRowProps {
  index: number;
  item: Pick<
    LotItemInput,
    | 'calcType'
    | 'unitSystem'
    | 'lengthFt'
    | 'girthIn'
    | 'widthIn'
    | 'thicknessIn'
    | 'taperFactor'
    | 'quantity'
    | 'ratePerCft'
  >;
  volumeCft: number;
  amount: number;
  speciesName: string | null;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
  onEdit: () => void;
  onDelete: () => void;
}

/** Renders a single lot line item with badges, formatted dimensions, volume, rate, and edit/delete actions. */
export function LotItemRow({
  index,
  item,
  volumeCft,
  amount,
  speciesName,
  currencyCode,
  colors,
  onEdit,
  onDelete,
}: LotItemRowProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  const modeLabel =
    item.calcType === 'round_log'
      ? t('calc.modes.roundLog')
      : item.calcType === 'sawn_timber'
        ? t('calc.modes.sawnTimber')
        : t('calc.modes.standingTree');

  const dimensions = formatItemDimensions(item, {
    ft: t('units.ft'),
    in: t('units.in'),
    m: t('units.m'),
    cm: t('units.cm'),
    taperPrefix: t('lot.detail.taperTag', { value: '' }).trim(),
  });

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.topRow}>
        <View style={styles.badgeRow}>
          <Text style={[styles.indexText, { color: colors.textMuted }]}>#{index + 1}</Text>
          <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.badgeText, { color: colors.text }]}>{modeLabel}</Text>
          </View>
          {speciesName ? (
            <View style={[styles.badge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.badgeText, { color: colors.secondaryText }]}>{speciesName}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.iconActions}>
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

      <Text style={[styles.dimensions, { color: colors.text }]}>
        {dimensions} · {item.quantity} {t('common.pcs')}
      </Text>

      <View style={styles.bottomRow}>
        <Text style={[styles.cftText, { color: colors.primary }]}>
          {formatCft(volumeCft)} {t('common.cft')}
        </Text>
        <View style={styles.priceGroup}>
          {(item.ratePerCft ?? 0) > 0 ? (
            <Text style={[styles.rateText, { color: colors.textMuted }]}>
              @{symbol}
              {formatCurrency(item.ratePerCft ?? 0)}
              {t('common.perCft')}
            </Text>
          ) : null}
          {amount > 0 ? (
            <Text style={[styles.amountText, { color: colors.text }]}>
              {symbol}
              {formatCurrency(amount)}
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flexWrap: 'wrap',
    flex: 1,
  },
  indexText: {
    fontSize: 12,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  iconBtn: {
    padding: 4,
  },
  dimensions: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginTop: 2,
  },
  cftText: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  priceGroup: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: SPACING.sm,
  },
  rateText: {
    fontSize: 12,
    fontVariant: ['tabular-nums'],
  },
  amountText: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
