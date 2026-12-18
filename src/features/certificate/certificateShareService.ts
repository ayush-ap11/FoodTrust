import * as Sharing from 'expo-sharing';
import { validateCachedPdfFile } from './certificateFileService';
import { sanitizeCertificateFilename } from './certificateMapper';

export interface SharePdfOutcome {
  status: 'shared' | 'unavailable' | 'cancelled' | 'failed';
  errorCode?: string;
}

export async function shareCertificatePdf(params: {
  localPdfUri: string;
  certificateNumber: string;
  dialogTitle: string;
}): Promise<SharePdfOutcome> {
  const valid = await validateCachedPdfFile(params.localPdfUri, 1);
  if (!valid.valid) {
    return { status: 'failed', errorCode: valid.errorCode ?? 'FILE_MISSING' };
  }

  const available = await Sharing.isAvailableAsync().catch(() => false);
  if (!available) {
    return { status: 'unavailable', errorCode: 'sharing_unavailable' };
  }

  try {
    await Sharing.shareAsync(params.localPdfUri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: params.dialogTitle || sanitizeCertificateFilename(params.certificateNumber),
    });
    return { status: 'shared' };
  } catch {
    return { status: 'cancelled' };
  }
}
