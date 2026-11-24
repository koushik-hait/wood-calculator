import { formatCbm, formatCft, formatCurrency, roundDecimal } from '../formatters';

describe('math/formatters', () => {
  it('rounds using half-away-from-zero and normalizes -0 to 0', () => {
    expect(roundDecimal(6.9444444444, 2)).toBe(6.94);
    expect(roundDecimal(0.196644768, 3)).toBe(0.197);
    expect(roundDecimal(1.005, 2)).toBe(1.01);
    expect(roundDecimal(2.135, 2)).toBe(2.14);
    expect(roundDecimal(-2.135, 2)).toBe(-2.14);
    expect(roundDecimal(1000.015, 2)).toBe(1000.02);
    expect(roundDecimal(10.005, 2)).toBe(10.01);
    expect(roundDecimal(1e-7, 2)).toBe(0);
    expect(roundDecimal(Number.NaN, 2)).toBe(0);
    expect(roundDecimal(Number.POSITIVE_INFINITY, 2)).toBe(0);
    expect(Object.is(roundDecimal(-0.0001, 2), 0)).toBe(true);
  });

  it('formats CFT to 2 decimal places', () => {
    expect(formatCft(16000 / 2304)).toBe('6.94');
    expect(formatCft((10 * 6 * 2 * 4) / 144)).toBe('3.33');
    expect(formatCft(0)).toBe('0.00');
    expect(formatCft(-0.001)).toBe('0.00');
  });

  it('formats CBM to 3 decimal places', () => {
    expect(formatCbm((16000 / 2304) * 0.0283168466)).toBe('0.197');
    expect(formatCbm(0)).toBe('0.000');
  });

  it('formats currency totals to 2 decimal places', () => {
    expect(formatCurrency(1250.5)).toBe('1250.50');
    expect(formatCurrency(99.999)).toBe('100.00');
    expect(formatCurrency(-0.004)).toBe('0.00');
  });
});
