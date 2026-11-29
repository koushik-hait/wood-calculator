import type { LotWithItems, WoodSpecies } from '../../../db';
import { buildLotPdfHtml, escapeHtml } from '../lotPdfTemplate';

const SPECIES_MAP = new Map<number, WoodSpecies>([
  [1, { id: 1, nameEn: 'Segun', nameBn: 'সেগুন', defaultRatePerCft: 1000, isFavorite: true }],
]);

const SAMPLE_LOT: LotWithItems = {
  id: 12,
  title: 'Yard Bill <Special> & "Test"',
  customerName: "Karim & Sons 'Timber'",
  notes: 'Cash paid <on site>',
  currencyCode: 'INR',
  totalCft: 16000 / 2304 + (10 * 6 * 2 * 4) / 144,
  totalCbm: (16000 / 2304 + (10 * 6 * 2 * 4) / 144) * 0.0283168466,
  totalAmount: (16000 / 2304) * 1000 + ((10 * 6 * 2 * 4) / 144) * 1200,
  createdAt: '2026-11-28T06:00:00.000Z',
  updatedAt: '2026-11-28T06:00:00.000Z',
  items: [
    {
      id: 1,
      lotId: 12,
      calcType: 'round_log',
      woodSpeciesId: 1,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      widthIn: null,
      thicknessIn: null,
      taperFactor: 1.0,
      quantity: 1,
      ratePerCft: 1000,
      volumeCft: 16000 / 2304,
      amount: (16000 / 2304) * 1000,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
    {
      id: 2,
      lotId: 12,
      calcType: 'sawn_timber',
      woodSpeciesId: null,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: null,
      widthIn: 6,
      thicknessIn: 2,
      taperFactor: 1.0,
      quantity: 4,
      ratePerCft: 1200,
      volumeCft: (10 * 6 * 2 * 4) / 144,
      amount: ((10 * 6 * 2 * 4) / 144) * 1200,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
  ],
};

describe('features/pdf/lotPdfTemplate', () => {
  it('escapes HTML special characters safely', () => {
    expect(escapeHtml(`<script>alert("x'&")</script>`)).toBe(
      '&lt;script&gt;alert(&quot;x&#39;&amp;&quot;)&lt;/script&gt;',
    );
  });

  it('builds a self-contained offline English PDF memo with totals, shop header, and escaped fields', () => {
    const html = buildLotPdfHtml({
      lot: SAMPLE_LOT,
      speciesMap: SPECIES_MAP,
      language: 'en',
      shopName: '<Timber & Co>',
      userName: 'Rohan',
    });

    // Zero outbound URLs (Acceptance Criterion #6 offline privacy)
    expect(html).not.toMatch(/https?:\/\//i);

    // Header & escaped metadata
    expect(html).toContain('&lt;Timber &amp; Co&gt;');
    expect(html).toContain('Rohan');
    expect(html).toContain('Yard Bill &lt;Special&gt; &amp; &quot;Test&quot;');
    expect(html).toContain('Karim &amp; Sons &#39;Timber&#39;');
    expect(html).toContain('Cash paid &lt;on site&gt;');
    expect(html).toContain('2026-11-28');

    // Itemized dimensions, species, rates, and CFT (Acceptance Criterion #3)
    expect(html).toContain('Segun');
    expect(html).toContain('10 ft × 40 in');
    expect(html).toContain('6.94');
    expect(html).toContain('10 ft × 6 in × 2 in');
    expect(html).toContain('3.33');
    expect(html).toContain('₹1000.00');
    expect(html).toContain('₹1200.00');

    // Grand totals (6.9444 + 3.3333 = 10.2777 -> 10.28 CFT, 0.291 CBM, 5 pcs)
    expect(html).toContain('10.28');
    expect(html).toContain('0.291');
    expect(html).toContain('10944.44');

    // A4 pagination and overflow CSS rules
    expect(html).toContain('table-header-group');
    expect(html).toContain('break-inside: avoid');
    expect(html).toContain('overflow-wrap: anywhere');
    expect(html).toContain('white-space: pre-wrap');
  });

  it('renders Bengali labels and species names when language is bn', () => {
    const html = buildLotPdfHtml({
      lot: { ...SAMPLE_LOT, currencyCode: 'BDT' },
      speciesMap: SPECIES_MAP,
      language: 'bn',
    });

    expect(html).toContain('গোল কাঠ');
    expect(html).toContain('চেরা কাঠ');
    expect(html).toContain('সেগুন');
    expect(html).toContain('মোট সিএফটি');
    expect(html).toContain('৳');
  });

  it('handles standing trees, zero rates, and omitted optional profile/lot metadata', () => {
    const html = buildLotPdfHtml({
      lot: {
        ...SAMPLE_LOT,
        customerName: '   ',
        notes: '',
        items: [
          {
            id: 3,
            lotId: 12,
            calcType: 'standing_tree',
            woodSpeciesId: 999,
            unitSystem: 'metric',
            lengthFt: 10,
            girthIn: 40,
            widthIn: null,
            thicknessIn: null,
            taperFactor: 0.75,
            quantity: 2,
            ratePerCft: 0,
            volumeCft: 10,
            amount: 0,
            inputSource: 'manual',
            rawTranscript: null,
            createdAt: '2026-11-28T06:00:00.000Z',
          },
        ],
      },
      speciesMap: SPECIES_MAP,
      language: 'en',
      shopName: '   ',
      userName: '',
    });

    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).toContain('Wood CFT Calculator');
    expect(html).toContain('Standing Tree');
    expect(html).toContain('Taper 0.75');
    expect(html).not.toContain('Prepared By');
    expect(html).not.toContain('Customer:');
    expect(html).not.toContain('<div class="notes-box">');
    expect(html).not.toContain('Notes:');
    expect(html).toContain('—');
  });
});
