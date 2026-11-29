import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { buildLotPdfHtml, type LotPdfTemplateParams } from './lotPdfTemplate';

export class PdfSharingUnavailableError extends Error {
  constructor() {
    super('PDF sharing is unavailable on this device.');
    this.name = 'PdfSharingUnavailableError';
  }
}

/** Generates a local PDF bill in cache and opens the OS share sheet offline. */
export async function shareLotPdf(
  params: LotPdfTemplateParams,
  dialogTitle: string,
): Promise<string> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new PdfSharingUnavailableError();
  }
  const html = buildLotPdfHtml(params);
  const { uri } = await Print.printToFileAsync({ html, width: 595, height: 842 });
  await Sharing.shareAsync(uri, {
    mimeType: 'application/pdf',
    UTI: '.pdf',
    dialogTitle,
  });
  return uri;
}

/** Sends a lot memo directly to the native print / Save-as-PDF dialog offline. */
export async function printLotMemo(params: LotPdfTemplateParams): Promise<void> {
  const html = buildLotPdfHtml(params);
  await Print.printAsync({ html });
}
