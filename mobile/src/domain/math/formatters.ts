export function roundDecimal(value: number, decimals: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const factor = 10 ** decimals;
  const rounded =
    (Math.sign(value) * Math.round((Math.abs(value) + Number.EPSILON) * factor)) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function formatCft(value: number): string {
  return roundDecimal(value, 2).toFixed(2);
}

export function formatCbm(value: number): string {
  return roundDecimal(value, 3).toFixed(3);
}

export function formatCurrency(value: number): string {
  return roundDecimal(value, 2).toFixed(2);
}
