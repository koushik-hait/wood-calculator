import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import {
  type CalcResult,
  type CurrencyCode,
  formatCbm,
  formatCft,
  formatCurrency,
} from '../../domain/math';
import { formatCurrencySymbol, RADIUS, SPACING, type ThemeColors } from '../../theme';

interface LiveResultCardProps {
  result: CalcResult | null;
  quantity: number;
  currencyCode: CurrencyCode;
  colors: ThemeColors;
}

/** Displays live CFT, CBM, per-piece CFT, and estimated currency total for the current measurement. */
export function LiveResultCard({
  result,
  quantity,
  currencyCode,
  colors,
}: LiveResultCardProps) {
  const { t } = useTranslation();
  const cftText = formatCft(result?.totalCft ?? 0);
  const cbmText = formatCbm(result?.totalCbm ?? 0);
  const symbol = formatCurrencySymbol(currencyCode);
  const showAmount = result !== null && result.amount > 0;
  const showPerPiece = result !== null && quantity > 1;

  return (
    <View
      accessibilityLiveRegion="polite"
      style={[
        styles.card,
        { backgroundColor: colors.primary, borderColor: colors.primary },
      ]}
    >
      <Text style={[styles.caption, { color: colors.primaryText }]}>
        {t('calc.result.totalVolume')}
      </Text>
      <View style={styles.mainRow}>
        <View style={styles.metricBlock}>
          <Text
            testID="live-cft-value"
            style={[styles.primaryValue, { color: colors.primaryText }]}
          >
            {cftText}
          </Text>
          <Text style={[styles.unitLabel, { color: colors.primaryText }]}>{t('common.cft')}</Text>
        </View>
        <View style={styles.divider} />
        <View style={styles.metricBlock}>
          <Text
            testID="live-cbm-value"
            style={[styles.secondaryValue, { color: colors.primaryText }]}
          >
            {cbmText}
          </Text>
          <Text style={[styles.unitLabel, { color: colors.primaryText }]}>{t('common.cbm')}</Text>
        </View>
      </View>

      {showPerPiece || showAmount ? (
        <View style={styles.footerRow}>
          {showPerPiece ? (
            <Text style={[styles.footerText, { color: colors.primaryText }]}>
              {t('calc.result.perPiece', { cft: formatCft(result.unitCft) })}
            </Text>
          ) : (
            <View />
          )}
          {showAmount ? (
            <Text
              testID="live-amount-value"
              style={[styles.amountText, { color: colors.primaryText }]}
            >
              {symbol}
              {formatCurrency(result.amount)}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.lg,
  },
  caption: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.85,
    marginBottom: SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  mainRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  metricBlock: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  primaryValue: {
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  secondaryValue: {
    fontSize: 22,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  unitLabel: {
    fontSize: 13,
    fontWeight: '700',
    opacity: 0.9,
  },
  divider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.28)',
    marginHorizontal: SPACING.sm,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SPACING.md,
    paddingTop: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.22)',
  },
  footerText: {
    fontSize: 13,
    fontWeight: '600',
    opacity: 0.9,
    fontVariant: ['tabular-nums'],
  },
  amountText: {
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
