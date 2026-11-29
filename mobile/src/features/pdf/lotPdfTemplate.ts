import type { LotWithItems, WoodSpecies } from '../../db';
import {
  aggregateLotTotals,
  formatCbm,
  formatCft,
  formatCurrency,
} from '../../domain/math';
import type { AppLanguage } from '../../i18n';
import bn from '../../i18n/locales/bn.json';
import en from '../../i18n/locales/en.json';
import { formatCurrencySymbol } from '../../theme';
import { formatItemDimensions } from '../calculator/calculatorForm';

export interface LotPdfTemplateParams {
  lot: LotWithItems;
  speciesMap: ReadonlyMap<number, WoodSpecies>;
  language: AppLanguage;
  shopName?: string;
  userName?: string;
}

const HTML_ESCAPE_MAP: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes HTML special characters to prevent markup corruption or injection. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] ?? ch);
}

/** Builds a self-contained offline A4 HTML memo for a saved timber lot. */
export function buildLotPdfHtml({
  lot,
  speciesMap,
  language,
  shopName,
  userName,
}: LotPdfTemplateParams): string {
  const dict = language === 'bn' ? bn : en;
  const symbol = formatCurrencySymbol(lot.currencyCode);
  const totals = aggregateLotTotals(
    lot.items.map((item) => ({
      quantity: item.quantity,
      volumeCft: item.volumeCft,
      amount: item.amount,
    })),
  );

  const headerTitle = (shopName ?? '').trim() || dict.app.name;
  const preparedBy = (userName ?? '').trim();
  const dateText = lot.createdAt.slice(0, 10);

  const rowsHtml = lot.items
    .map((item, idx) => {
      const modeLabel =
        item.calcType === 'round_log'
          ? dict.calc.modes.roundLog
          : item.calcType === 'sawn_timber'
            ? dict.calc.modes.sawnTimber
            : dict.calc.modes.standingTree;

      const sp = item.woodSpeciesId ? speciesMap.get(item.woodSpeciesId) : undefined;
      const speciesName = sp ? (language === 'bn' ? sp.nameBn : sp.nameEn) : '';

      const dimensions = formatItemDimensions(item, {
        ft: dict.units.ft,
        in: dict.units.in,
        m: dict.units.m,
        cm: dict.units.cm,
        taperPrefix: dict.lot.detail.taperTag.replace('{{value}}', '').trim(),
      });

      const rateCell =
        item.ratePerCft > 0 ? `${symbol}${formatCurrency(item.ratePerCft)}` : '—';
      const amountCell =
        item.amount > 0 ? `${symbol}${formatCurrency(item.amount)}` : '—';

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td>
            <div class="item-type">${escapeHtml(modeLabel)}</div>
            ${speciesName ? `<div class="item-species">${escapeHtml(speciesName)}</div>` : ''}
          </td>
          <td class="mono">${escapeHtml(dimensions)}</td>
          <td class="num">${item.quantity}</td>
          <td class="num bold">${formatCft(item.volumeCft)}</td>
          <td class="num">${escapeHtml(rateCell)}</td>
          <td class="num bold">${escapeHtml(amountCell)}</td>
        </tr>`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${escapeHtml(language)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: 'Noto Sans Bengali', 'Noto Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #1A1C19;
      font-size: 12px;
      line-height: 1.45;
    }
    .header {
      border-bottom: 2px solid #1B5E20;
      padding-bottom: 12px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .header > div {
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .shop-name {
      font-size: 20px;
      font-weight: 800;
      color: #1B5E20;
      margin: 0 0 4px 0;
    }
    .badge {
      display: inline-block;
      background: #E8F5E9;
      color: #1B5E20;
      border: 1px solid #1B5E20;
      border-radius: 4px;
      padding: 2px 8px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.4px;
    }
    .meta-right {
      text-align: right;
      font-size: 12px;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .lot-title {
      font-size: 16px;
      font-weight: 700;
      margin: 0 0 6px 0;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .meta-line {
      color: #454943;
      margin: 2px 0;
    }
    .summary-grid {
      display: flex;
      gap: 10px;
      margin-bottom: 16px;
    }
    .summary-box {
      flex: 1;
      border: 1px solid #DDD8CE;
      background: #F7F5F0;
      border-radius: 6px;
      padding: 8px 10px;
    }
    .summary-box.highlight {
      background: #1B5E20;
      border-color: #1B5E20;
      color: #FFFFFF;
    }
    .summary-label {
      font-size: 10px;
      text-transform: uppercase;
      opacity: 0.85;
      font-weight: 700;
      margin-bottom: 2px;
    }
    .summary-val {
      font-size: 16px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    thead {
      display: table-header-group;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th {
      background: #EFECE4;
      color: #1A1C19;
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      padding: 8px 6px;
      border-top: 1px solid #C8C2B6;
      border-bottom: 1px solid #C8C2B6;
    }
    th.num, td.num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    td {
      padding: 7px 6px;
      border-bottom: 1px solid #E5E1D8;
      vertical-align: top;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .item-type {
      font-weight: 700;
    }
    .item-species {
      font-size: 11px;
      color: #9C5A1A;
      font-weight: 600;
    }
    .mono {
      font-variant-numeric: tabular-nums;
    }
    .bold {
      font-weight: 700;
    }
    .notes-box {
      border: 1px solid #DDD8CE;
      background: #FAF8F4;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 16px;
      font-size: 11px;
      min-width: 0;
      overflow-wrap: anywhere;
      white-space: pre-wrap;
    }
    .footer {
      border-top: 1px solid #DDD8CE;
      padding-top: 8px;
      font-size: 10px;
      color: #5C615A;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="shop-name">${escapeHtml(headerTitle)}</h1>
      <span class="badge">${escapeHtml(dict.pdf.memoBadge)}</span>
      ${
        preparedBy
          ? `<div class="meta-line" style="margin-top:6px;">${escapeHtml(dict.pdf.preparedByLabel)}: <strong>${escapeHtml(preparedBy)}</strong></div>`
          : ''
      }
    </div>
    <div class="meta-right">
      <div class="lot-title">${escapeHtml(lot.title)}</div>
      <div class="meta-line">${escapeHtml(dict.pdf.lotPrefix)} #${lot.id} · ${escapeHtml(dict.pdf.dateLabel)}: ${escapeHtml(dateText)}</div>
      ${
        lot.customerName.trim()
          ? `<div class="meta-line">${escapeHtml(dict.pdf.customerLabel)}: <strong>${escapeHtml(lot.customerName)}</strong></div>`
          : ''
      }
    </div>
  </div>

  <div class="summary-grid">
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.pieces)}</div>
      <div class="summary-val">${totals.totalPieces}</div>
    </div>
    <div class="summary-box highlight">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalCft)}</div>
      <div class="summary-val">${formatCft(totals.totalCft)}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalCbm)}</div>
      <div class="summary-val">${formatCbm(totals.totalCbm)}</div>
    </div>
    <div class="summary-box">
      <div class="summary-label">${escapeHtml(dict.lot.summary.totalAmount)}</div>
      <div class="summary-val">${escapeHtml(symbol)}${formatCurrency(totals.totalAmount)}</div>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="num">${escapeHtml(dict.pdf.columns.hash)}</th>
        <th>${escapeHtml(dict.pdf.columns.item)}</th>
        <th>${escapeHtml(dict.pdf.columns.dimensions)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.qty)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.cft)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.rate)}</th>
        <th class="num">${escapeHtml(dict.pdf.columns.amount)}</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  ${
    lot.notes.trim()
      ? `<div class="notes-box"><strong>${escapeHtml(dict.pdf.notesLabel)}:</strong> ${escapeHtml(lot.notes)}</div>`
      : ''
  }

  <div class="footer">${escapeHtml(dict.pdf.footer)}</div>
</body>
</html>`;
}
