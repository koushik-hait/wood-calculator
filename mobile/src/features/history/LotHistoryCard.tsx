import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LotRecord } from '../../db';
import { formatCbm, formatCft, formatCurrency } from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LotHistoryCardProps {
  lot: LotRecord;
  colors: ThemeColors;
  onPress: () => void;
}

/** Displays a saved lot summary card in the History list. */
export function LotHistoryCard({ lot, colors, onPress }: LotHistoryCardProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(lot.currencyCode);
  const displayDate = lot.createdAt.slice(0, 10);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
          {lot.title}
        </Text>
        <Text style={[styles.date, { color: colors.textMuted }]}>{displayDate}</Text>
      </View>

      {lot.customerName ? (
        <Text style={[styles.customer, { color: colors.textMuted }]} numberOfLines={1}>
          {lot.customerName}
        </Text>
      ) : null}

      <View style={styles.metricsRow}>
        <Text style={[styles.cft, { color: colors.primary }]}>
          {formatCft(lot.totalCft)} {t('common.cft')}
        </Text>
        <Text style={[styles.cbm, { color: colors.textMuted }]}>
          {formatCbm(lot.totalCbm)} {t('common.cbm')}
        </Text>
        {lot.totalAmount > 0 ? (
          <Text style={[styles.amount, { color: colors.text }]}>
            {symbol}
            {formatCurrency(lot.totalAmount)}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: 4,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
  },
  date: {
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  customer: {
    fontSize: 13,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: SPACING.xs,
  },
  cft: {
    fontSize: 16,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  cbm: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
