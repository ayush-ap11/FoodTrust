export const CERTIFICATE_TEMPLATE_VERSION = 'FOODTRUST_CERT_V1';

/** Proposed prototype validity period (12 months), independently configurable. */
export const CERTIFICATE_VALIDITY_MONTHS = 12;

/** A4 landscape dimensions in PDF points (72 PPI = 297mm × 210mm). */
export const A4_LANDSCAPE_POINTS = {
  width: 842,
  height: 595,
} as const;

export const CERTIFICATE_COLORS = {
  background: '#FFFEFA',
  primaryEmerald: '#103D32',
  secondaryEmerald: '#087F5B',
  gold: '#BD9648',
  goldLight: '#F3E7C9',
  charcoal: '#202824',
  secondaryText: '#66726D',
  borderSubtle: 'rgba(189, 150, 72, 0.45)',
} as const;

export const CERTIFICATE_CONFIG = {
  templateVersion: CERTIFICATE_TEMPLATE_VERSION,
  validityMonths: CERTIFICATE_VALIDITY_MONTHS,
  a4Landscape: A4_LANDSCAPE_POINTS,
  maxPdfSizeBytes: 10_000_000,
  authorizedIssuerLabel: 'FoodTrust Assessment System',
  demoIssuerLabel: 'FoodTrust Prototype Demonstration',
} as const;
