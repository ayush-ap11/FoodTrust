import type { LanguageCode } from '../../types/profile';
import { CERTIFICATE_COLORS } from './certificateConfig';
import { formatIstDate } from './certificateMapper';
import type {
  CertificateRegistrationDisplayStatus,
  CertificateSnapshot,
} from './certificateTypes';

export interface CertificateTemplateLabels {
  brandSubtitle: string;
  mainHeading: string;
  introText: string;
  assessmentStatement: string;
  ratingOutOfFive: string;
  overallScoreLabel: string;
  certificateIdLabel: string;
  issuedLabel: string;
  validUntilLabel: string;
  authorizedMarkLabel: string;
  demoMarkLabel: string;
  demoWatermark: string;
  footerDisclaimer: string;
  registrationLabels: Record<CertificateRegistrationDisplayStatus, string>;
}

const TEMPLATE_LABELS: Record<LanguageCode, CertificateTemplateLabels> = {
  en: {
    brandSubtitle: 'INDEPENDENT FOOD BUSINESS ASSESSMENT',
    mainHeading: 'Food Knowledge & Trust Rating',
    introText: 'This certificate recognises',
    assessmentStatement:
      'For completing the FoodTrust assessment of food handling knowledge and everyday hygiene practices.',
    ratingOutOfFive: '{stars} / 5',
    overallScoreLabel: 'Overall Score: {score} / 100',
    certificateIdLabel: 'Certificate ID',
    issuedLabel: 'Issue Date',
    validUntilLabel: 'Valid Until',
    authorizedMarkLabel: 'FoodTrust Assessment System',
    demoMarkLabel: 'Prototype Demonstration Issuer',
    demoWatermark: '',
    footerDisclaimer:
      'Independent FoodTrust assessment. This certificate does not replace an FSSAI registration or licence and does not guarantee food safety.',
    registrationLabels: {
      fssai_verified: 'FSSAI Registration Verified',
      fssai_submitted: 'FSSAI Registration Submitted',
      street_vendor_verified: 'Street Vendor Registration Verified',
      street_vendor_submitted: 'Street Vendor Registration Submitted',
      verification_pending: 'Registration Verification Pending',
      not_provided: 'Registration Not Provided',
      expired: 'Registration Expired / Inactive',
    },
  },
  hi: {
    brandSubtitle: 'स्वतंत्र खाद्य व्यवसाय मूल्यांकन',
    mainHeading: 'खाद्य ज्ञान एवं विश्वास रेटिंग',
    introText: 'यह प्रमाणपत्र सम्मानित करता है',
    assessmentStatement:
      'खाद्य प्रबंधन ज्ञान और दैनिक स्वच्छता अभ्यास के FoodTrust मूल्यांकन को सफलतापूर्वक पूरा करने के लिए।',
    ratingOutOfFive: '{stars} / 5',
    overallScoreLabel: 'कुल स्कोर: {score} / 100',
    certificateIdLabel: 'प्रमाणपत्र आईडी',
    issuedLabel: 'जारी तिथि',
    validUntilLabel: 'वैधता तिथि',
    authorizedMarkLabel: 'FoodTrust मूल्यांकन प्रणाली',
    demoMarkLabel: 'प्रोटोटाइप डेमो जारीकर्ता',
    demoWatermark: '',
    footerDisclaimer:
      'स्वतंत्र FoodTrust मूल्यांकन। यह प्रमाणपत्र FSSAI पंजीकरण या लाइसेंस का स्थान नहीं लेता और न ही खाद्य सुरक्षा की गारंटी देता है।',
    registrationLabels: {
      fssai_verified: 'FSSAI पंजीकरण सत्यापित',
      fssai_submitted: 'FSSAI पंजीकरण जमा',
      street_vendor_verified: 'स्ट्रीट वेंडर पंजीकरण सत्यापित',
      street_vendor_submitted: 'स्ट्रीट वेंडर पंजीकरण जमा',
      verification_pending: 'पंजीकरण सत्यापन लंबित',
      not_provided: 'पंजीकरण विवरण उपलब्ध नहीं',
      expired: 'पंजीकरण समाप्त / निष्क्रिय',
    },
  },
  mr: {
    brandSubtitle: 'स्वतंत्र अन्न व्यवसाय मूल्यांकन',
    mainHeading: 'अन्न ज्ञान व विश्वास मानांकन',
    introText: 'हे प्रमाणपत्र सन्मानित करते',
    assessmentStatement:
      'अन्न हाताळणी ज्ञान आणि दैनंदिन स्वच्छता सवयींचे FoodTrust मूल्यांकन यशस्वीरित्या पूर्ण केल्याबद्दल.',
    ratingOutOfFive: '{stars} / 5',
    overallScoreLabel: 'एकूण गुण: {score} / 100',
    certificateIdLabel: 'प्रमाणपत्र क्रमांक',
    issuedLabel: 'जारी दिनांक',
    validUntilLabel: 'वैधता दिनांक',
    authorizedMarkLabel: 'FoodTrust मूल्यांकन प्रणाली',
    demoMarkLabel: 'प्रोटोटाइप डेमो जारीकर्ता',
    demoWatermark: '',
    footerDisclaimer:
      'स्वतंत्र FoodTrust मूल्यांकन. हे प्रमाणपत्र FSSAI नोंदणी किंवा परवान्याला पर्याय नाही आणि अन्न सुरक्षिततेची हमी देत नाही.',
    registrationLabels: {
      fssai_verified: 'FSSAI नोंदणी प्रमाणित',
      fssai_submitted: 'FSSAI नोंदणी सादर',
      street_vendor_verified: 'पथविक्रेता नोंदणी प्रमाणित',
      street_vendor_submitted: 'पथविक्रेता नोंदणी सादर',
      verification_pending: 'नोंदणी पडताळणी प्रलंबित',
      not_provided: 'नोंदणी माहिती दिलेली नाही',
      expired: 'नोंदणी कालबाह्य / निष्क्रिय',
    },
  },
};

export function getCertificateTemplateLabels(
  language: LanguageCode
): CertificateTemplateLabels {
  return TEMPLATE_LABELS[language] ?? TEMPLATE_LABELS.en;
}

export function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStarsSvg(starRating: number): string {
  const safeStars = Math.min(5, Math.max(0, Math.floor(Number(starRating) || 0)));
  const stars = [0, 1, 2, 3, 4]
    .map((index) => {
      const filled = index < safeStars;
      const fill = filled ? '#F5B301' : '#E8E8E8';
      const stroke = filled ? '#D89B00' : '#B8B8B8';
      return `<svg width="28" height="28" viewBox="0 0 24 24" style="margin:0 4px;">
        <path d="M12 2.5L14.95 8.48L21.55 9.44L16.77 14.1L17.9 20.68L12 17.57L6.1 20.68L7.23 14.1L2.45 9.44L9.05 8.48L12 2.5Z"
          fill="${fill}" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`;
    })
    .join('');
  return `<div style="display:flex;align-items:center;justify-content:center;">${stars}</div>`;
}

function buildCornerOrnamentSvg(transform = ''): string {
  return `<svg width="44" height="44" viewBox="0 0 44 44" fill="none" style="${transform}">
    <path d="M4 34V10C4 6.686 6.686 4 10 4H34" stroke="${CERTIFICATE_COLORS.gold}" stroke-width="1.6"/>
    <path d="M10 28V14C10 11.791 11.791 10 14 10H28" stroke="${CERTIFICATE_COLORS.primaryEmerald}" stroke-opacity="0.45" stroke-width="1.1"/>
    <circle cx="10" cy="10" r="2.2" fill="${CERTIFICATE_COLORS.gold}"/>
  </svg>`;
}

function buildBrandEmblemSvg(): string {
  return `<svg width="40" height="40" viewBox="0 0 48 48" fill="none">
    <circle cx="24" cy="24" r="22" fill="#ECFDF5" stroke="${CERTIFICATE_COLORS.gold}" stroke-width="1.4"/>
    <path d="M24 9L12 14V23.5C12 31.2 17.1 37.9 24 40.5C30.9 37.9 36 31.2 36 23.5V14L24 9Z"
      fill="${CERTIFICATE_COLORS.primaryEmerald}"/>
    <path d="M18.5 24.5L22.2 28.2L29.8 20.5" stroke="#FFFEFA" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

/**
 * Generates a self-contained single-page A4 landscape HTML document
 * for FoodTrust certificates (no external network assets or fonts).
 */
export function buildCertificateHtml(snapshot: CertificateSnapshot): string {
  const labels = getCertificateTemplateLabels(snapshot.language);
  const businessName = escapeHtml(snapshot.businessNameSnapshot);
  const ownerName = escapeHtml(snapshot.ownerNameSnapshot);
  const location = escapeHtml(snapshot.locationSnapshot);
  const certId = escapeHtml(snapshot.certificateNumber);
  const issuedDate = escapeHtml(formatIstDate(snapshot.issuedAt, snapshot.language));
  const validUntilDate = escapeHtml(formatIstDate(snapshot.expiresAt, snapshot.language));
  const regLabel = escapeHtml(
    labels.registrationLabels[snapshot.registrationStatusSnapshot] ??
      labels.registrationLabels.not_provided
  );

  const ratingLabel = escapeHtml(
    labels.ratingOutOfFive.replace('{stars}', String(snapshot.starRating))
  );
  const scoreLabel = escapeHtml(
    labels.overallScoreLabel.replace('{score}', snapshot.overallScore.toFixed(2))
  );

  const businessFontSize =
    snapshot.businessNameSnapshot.length > 42
      ? '21px'
      : snapshot.businessNameSnapshot.length > 26
      ? '25px'
      : '30px';

  const ownerFontSize =
    snapshot.ownerNameSnapshot.length > 36 ? '14px' : '16px';

  const showDemoWatermark = snapshot.isDemo || snapshot.status === 'DEMO';
  const issuerLabel = escapeHtml(
    showDemoWatermark ? labels.demoMarkLabel : labels.authorizedMarkLabel
  );

  return `<!DOCTYPE html>
<html lang="${escapeHtml(snapshot.language)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>FoodTrust Certificate ${certId}</title>
<style>
  @page {
    size: A4 landscape;
    margin: 0;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 297mm;
    height: 210mm;
    background: ${CERTIFICATE_COLORS.background};
    color: ${CERTIFICATE_COLORS.charcoal};
    font-family: "Poppins", "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", "Segoe UI", system-ui, sans-serif;
    overflow: hidden;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .page {
    position: relative;
    width: 297mm;
    height: 210mm;
    padding: 11mm 13mm;
    background: ${CERTIFICATE_COLORS.background};
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .outer-frame {
    position: relative;
    flex: 1;
    border: 1.8pt solid ${CERTIFICATE_COLORS.primaryEmerald};
    padding: 3.5mm;
    display: flex;
    flex-direction: column;
    background: ${CERTIFICATE_COLORS.background};
  }
  .inner-frame {
    position: relative;
    flex: 1;
    border: 0.9pt solid ${CERTIFICATE_COLORS.gold};
    padding: 8mm 14mm 7mm 14mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    text-align: center;
  }
  .corner-tl { position: absolute; top: 3mm; left: 3mm; }
  .corner-tr { position: absolute; top: 3mm; right: 3mm; transform: scaleX(-1); }
  .corner-bl { position: absolute; bottom: 3mm; left: 3mm; transform: scaleY(-1); }
  .corner-br { position: absolute; bottom: 3mm; right: 3mm; transform: scale(-1, -1); }

  .bg-watermark {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    opacity: 0.035;
    font-size: 56px;
    font-weight: 700;
    letter-spacing: 6px;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
  }
  .demo-watermark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-18deg);
    font-size: 26px;
    font-weight: 700;
    letter-spacing: 3px;
    color: rgba(189, 150, 72, 0.24);
    border: 2px solid rgba(189, 150, 72, 0.26);
    padding: 6px 18px;
    border-radius: 8px;
    pointer-events: none;
    white-space: nowrap;
  }
  .top-brand {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .brand-name {
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 1px;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
  }
  .brand-sub {
    font-size: 9.5px;
    font-weight: 600;
    letter-spacing: 2.2px;
    color: ${CERTIFICATE_COLORS.secondaryText};
  }
  .main-heading {
    font-family: "Georgia", "Times New Roman", "Noto Serif Devanagari", serif;
    font-size: 24px;
    font-weight: 700;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
    margin-top: 4px;
  }
  .intro {
    font-size: 11.5px;
    color: ${CERTIFICATE_COLORS.secondaryText};
    margin-top: 2px;
  }
  .business-name {
    font-family: "Georgia", "Times New Roman", "Noto Sans Devanagari", serif;
    font-size: ${businessFontSize};
    font-weight: 700;
    color: ${CERTIFICATE_COLORS.charcoal};
    line-height: 1.2;
    max-width: 220mm;
    margin: 3px auto 0 auto;
    word-break: break-word;
  }
  .owner-line {
    font-size: ${ownerFontSize};
    font-weight: 600;
    color: ${CERTIFICATE_COLORS.secondaryEmerald};
    margin-top: 3px;
  }
  .location-line {
    font-size: 11.5px;
    color: ${CERTIFICATE_COLORS.secondaryText};
    margin-top: 1px;
  }
  .statement {
    font-size: 11px;
    color: ${CERTIFICATE_COLORS.secondaryText};
    max-width: 195mm;
    margin: 4px auto 0 auto;
    line-height: 1.38;
  }
  .rating-box {
    margin: 5px auto 0 auto;
    padding: 7px 22px;
    border-radius: 12px;
    border: 1px solid rgba(189, 150, 72, 0.38);
    background: rgba(243, 231, 201, 0.22);
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
  }
  .rating-metrics {
    display: flex;
    align-items: center;
    gap: 12px;
    font-size: 12.5px;
    font-weight: 600;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
  }
  .reg-pill {
    display: inline-block;
    margin: 4px auto 0 auto;
    padding: 3px 12px;
    border-radius: 999px;
    border: 1px solid rgba(8, 127, 91, 0.25);
    background: rgba(8, 127, 91, 0.06);
    font-size: 10.5px;
    font-weight: 600;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
  }
  .bottom-row {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    border-top: 1px solid rgba(16, 61, 50, 0.14);
    padding-top: 6px;
    margin-top: 6px;
    text-align: left;
  }
  .meta-group {
    display: flex;
    gap: 20px;
  }
  .meta-item {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .meta-label {
    font-size: 8.5px;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    color: ${CERTIFICATE_COLORS.secondaryText};
  }
  .meta-value {
    font-size: 10.5px;
    font-weight: 600;
    color: ${CERTIFICATE_COLORS.charcoal};
  }
  .sig-box {
    text-align: right;
    min-width: 58mm;
  }
  .sig-line {
    border-bottom: 1px solid ${CERTIFICATE_COLORS.gold};
    margin-bottom: 3px;
    height: 14px;
  }
  .sig-label {
    font-size: 9.5px;
    font-weight: 600;
    color: ${CERTIFICATE_COLORS.primaryEmerald};
  }
  .footer-disclaimer {
    margin-top: 4px;
    font-size: 8.5px;
    color: ${CERTIFICATE_COLORS.secondaryText};
    text-align: center;
    line-height: 1.3;
  }
</style>
</head>
<body>
  <div class="page">
    <div class="outer-frame">
      <div class="inner-frame">
        <div class="corner-tl">${buildCornerOrnamentSvg()}</div>
        <div class="corner-tr">${buildCornerOrnamentSvg()}</div>
        <div class="corner-bl">${buildCornerOrnamentSvg()}</div>
        <div class="corner-br">${buildCornerOrnamentSvg()}</div>

        <div class="bg-watermark">FOODTRUST</div>
        ${showDemoWatermark && labels.demoWatermark ? `<div class="demo-watermark">${escapeHtml(labels.demoWatermark)}</div>` : ''}

        <div class="top-brand">
          <div class="brand-row">
            ${buildBrandEmblemSvg()}
            <span class="brand-name">FoodTrust</span>
          </div>
          <div class="brand-sub">${escapeHtml(labels.brandSubtitle)}</div>
          <div class="main-heading">${escapeHtml(labels.mainHeading)}</div>
        </div>

        <div>
          <div class="intro">${escapeHtml(labels.introText)}</div>
          <div class="business-name">${businessName}</div>
          <div class="owner-line">${ownerName}</div>
          ${location ? `<div class="location-line">${location}</div>` : ''}
          <div class="statement">${escapeHtml(labels.assessmentStatement)}</div>
        </div>

        <div>
          <div class="rating-box">
            ${buildStarsSvg(snapshot.starRating)}
            <div class="rating-metrics">
              <span>${ratingLabel}</span>
              <span>•</span>
              <span>${scoreLabel}</span>
            </div>
          </div>
          <div>
            <span class="reg-pill">${regLabel}</span>
          </div>
        </div>

        <div>
          <div class="bottom-row">
            <div class="meta-group">
              <div class="meta-item">
                <span class="meta-label">${escapeHtml(labels.certificateIdLabel)}</span>
                <span class="meta-value">${certId}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">${escapeHtml(labels.issuedLabel)}</span>
                <span class="meta-value">${issuedDate}</span>
              </div>
              <div class="meta-item">
                <span class="meta-label">${escapeHtml(labels.validUntilLabel)}</span>
                <span class="meta-value">${validUntilDate}</span>
              </div>
            </div>
            <div class="sig-box">
              <div class="sig-line"></div>
              <div class="sig-label">${issuerLabel}</div>
            </div>
          </div>
          <div class="footer-disclaimer">${escapeHtml(labels.footerDisclaimer)}</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}
