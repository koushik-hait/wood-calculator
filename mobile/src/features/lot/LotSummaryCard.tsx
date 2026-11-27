import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import {
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
  type LotTotals,
} from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LotSummaryCardProps {
  totals: LotTotals;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
}

/** Displays aggregated CFT, CBM, piece count, and monetary amount for a lot. */
export function LotSummaryCard({ totals, currencyCode, colors }: LotSummaryCardProps) {
  const { t } = useTranslation();
  const symbol = formatCurrencySymbol(currencyCode);

  return (
    <View style={[styles.card, { backgroundColor: colors.primary }]}>
      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalCft')}
          </Text>
          <Text testID="lot-summary-cft" style={[styles.bigValue, { color: colors.primaryText }]}>
            {formatCft(totals.totalCft)}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalCbm')}
          </Text>
          <Text testID="lot-summary-cbm" style={[styles.bigValue, { color: colors.primaryText }]}>
            {formatCbm(totals.totalCbm)}
          </Text>
        </View>
      </View>

      <View style={styles.divider} />

      <View style={styles.grid}>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.pieces')}
          </Text>
          <Text testID="lot-summary-pieces" style={[styles.smallValue, { color: colors.primaryText }]}>
            {totals.totalPieces}
          </Text>
        </View>
        <View style={styles.cell}>
          <Text style={[styles.label, { color: colors.primaryText }]}>
            {t('lot.summary.totalAmount')}
          </Text>
          <Text testID="lot-summary-amount" style={[styles.smallValue, { color: colors.primaryText }]}>
            {symbol}
            {formatCurrency(totals.totalAmount)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  grid: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  cell: {
    flex: 1,
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  bigValue: {
    fontSize: 26,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  smallValue: {
    fontSize: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
});
