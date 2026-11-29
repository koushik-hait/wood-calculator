import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { LotWithItems } from '../../../db';
import { PdfSharingUnavailableError, printLotMemo, shareLotPdf } from '../pdfExport';

jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(),
  printAsync: jest.fn(),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

const SAMPLE_LOT: LotWithItems = {
  id: 1,
  title: 'Test Lot',
  customerName: '',
  notes: '',
  currencyCode: 'INR',
  totalCft: 16000 / 2304,
  totalCbm: (16000 / 2304) * 0.0283168466,
  totalAmount: 0,
  createdAt: '2026-11-28T06:00:00.000Z',
  updatedAt: '2026-11-28T06:00:00.000Z',
  items: [
    {
      id: 1,
      lotId: 1,
      calcType: 'round_log',
      woodSpeciesId: null,
      unitSystem: 'imperial',
      lengthFt: 10,
      girthIn: 40,
      widthIn: null,
      thicknessIn: null,
      taperFactor: 1.0,
      quantity: 1,
      ratePerCft: 0,
      volumeCft: 16000 / 2304,
      amount: 0,
      inputSource: 'manual',
      rawTranscript: null,
      createdAt: '2026-11-28T06:00:00.000Z',
    },
  ],
};

describe('features/pdf/pdfExport', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('generates PDF via expo-print and opens Android share sheet via expo-sharing', async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///data/cache/Print/lot-1.pdf',
    });
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (Sharing.shareAsync as jest.Mock).mockResolvedValue(undefined);

    const uri = await shareLotPdf(
      {
        lot: SAMPLE_LOT,
        speciesMap: new Map(),
        language: 'en',
        shopName: 'Sawmill',
      },
      'Share Wood CFT Memo',
    );

    expect(uri).toBe('file:///data/cache/Print/lot-1.pdf');
    expect(Print.printToFileAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('Sawmill'),
    });
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///data/cache/Print/lot-1.pdf', {
      mimeType: 'application/pdf',
      UTI: '.pdf',
      dialogTitle: 'Share Wood CFT Memo',
    });
  });

  it('throws PdfSharingUnavailableError when Sharing is unavailable', async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///data/cache/Print/lot-1.pdf',
    });
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);

    await expect(
      shareLotPdf(
        { lot: SAMPLE_LOT, speciesMap: new Map(), language: 'en' },
        'Share',
      ),
    ).rejects.toThrow(PdfSharingUnavailableError);
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });

  it('prints memo HTML via Print.printAsync', async () => {
    (Print.printAsync as jest.Mock).mockResolvedValue(undefined);

    await printLotMemo({
      lot: SAMPLE_LOT,
      speciesMap: new Map(),
      language: 'en',
    });

    expect(Print.printAsync).toHaveBeenCalledWith({
      html: expect.stringContaining('Test Lot'),
    });
  });
});
