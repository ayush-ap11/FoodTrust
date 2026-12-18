import * as Print from 'expo-print';
import { A4_LANDSCAPE_POINTS } from './certificateConfig';
import {
  persistGeneratedPdfToOwnerCache,
  validateCachedPdfFile,
} from './certificateFileService';
import { buildCertificateHtml } from './certificateTemplate';
import type {
  CertificatePdfValidationResult,
  CertificateSnapshot,
} from './certificateTypes';

/**
 * Generates a single-page A4 landscape PDF using expo-print, validates header,
 * page count, and non-zero size, and persists a durable owner-scoped copy.
 */
export async function generateCertificatePdf(
  certificate: CertificateSnapshot
): Promise<CertificatePdfValidationResult> {
  if (certificate.localPdfUri) {
    const existing = await validateCachedPdfFile(certificate.localPdfUri, 1);
    if (existing.valid) {
      return existing;
    }
  }

  try {
    const html = buildCertificateHtml(certificate);
    const printed = await Print.printToFileAsync({
      html,
      width: A4_LANDSCAPE_POINTS.width,
      height: A4_LANDSCAPE_POINTS.height,
    });

    if (!printed?.uri) {
      return {
        valid: false,
        fileUri: null,
        sizeBytes: 0,
        numberOfPages: 0,
        sha256: null,
        errorCode: 'GENERATION_FAILED',
      };
    }

    const pages = typeof printed.numberOfPages === 'number' ? printed.numberOfPages : 1;
    return await persistGeneratedPdfToOwnerCache({
      sourceTempUri: printed.uri,
      ownerId: certificate.ownerId,
      certificateNumber: certificate.certificateNumber,
      numberOfPages: pages,
    });
  } catch {
    return {
      valid: false,
      fileUri: null,
      sizeBytes: 0,
      numberOfPages: 0,
      sha256: null,
      errorCode: 'GENERATION_FAILED',
    };
  }
}
