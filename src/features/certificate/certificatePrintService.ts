import * as Print from 'expo-print';
import { validateCachedPdfFile } from './certificateFileService';

export interface PrintPdfOutcome {
  status: 'opened' | 'cancelled' | 'failed';
  errorCode?: string;
}

export async function printCertificatePdf(params: {
  localPdfUri: string;
}): Promise<PrintPdfOutcome> {
  const valid = await validateCachedPdfFile(params.localPdfUri, 1);
  if (!valid.valid) {
    return { status: 'failed', errorCode: valid.errorCode ?? 'FILE_MISSING' };
  }

  try {
    await Print.printAsync({
      uri: params.localPdfUri,
      orientation: Print.Orientation.landscape,
    });
    return { status: 'opened' };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'print_failed';
    if (/cancel/i.test(msg)) {
      return { status: 'cancelled' };
    }
    return { status: 'failed', errorCode: msg };
  }
}
