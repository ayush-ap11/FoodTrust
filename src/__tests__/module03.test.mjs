import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);

const {
  getNextStepAfterStatus,
  isFssaiRegistrationType,
} = require('../../.tmp-test/constants/regulatory.js');
const {
  computeRegistrationVerificationStatus,
  formatFileSize,
  formatFssaiGrouped,
  isValidDocumentMagicBytes,
  isValidFssaiNumber,
  maskIdentifier,
  normalizeFssaiNumber,
  normalizeIndianNumerals,
  validateDocumentCandidate,
  validateFssaiDetails,
  validateStreetVendorDetails,
} = require('../../.tmp-test/utils/registrationValidation.js');
const {
  invalidateVerificationOnEdit,
} = require('../../.tmp-test/services/verification/VerificationService.js');
const { createEmptyProfile } = require('../../.tmp-test/storage/migration.js');
const { en } = require('../../.tmp-test/i18n/en.js');
const { hi } = require('../../.tmp-test/i18n/hi.js');
const { mr } = require('../../.tmp-test/i18n/mr.js');

test('registration branching routes each type to the right screen', () => {
  assert.equal(isFssaiRegistrationType('FSSAI_REGISTRATION'), true);
  assert.equal(isFssaiRegistrationType('FSSAI_STATE'), true);
  assert.equal(isFssaiRegistrationType('FSSAI_CENTRAL'), true);
  assert.equal(isFssaiRegistrationType('STREET_VENDOR'), false);

  assert.equal(getNextStepAfterStatus('FSSAI_REGISTRATION', false), 'fssai-details');
  assert.equal(getNextStepAfterStatus('STREET_VENDOR', true), 'street-vendor-details');
  assert.equal(getNextStepAfterStatus('APPLICATION_PENDING', false), 'application-details');
  assert.equal(getNextStepAfterStatus('NOT_REGISTERED', true), 'training-certificate');
  assert.equal(getNextStepAfterStatus('NOT_REGISTERED', false), 'document-review');
  assert.equal(getNextStepAfterStatus('UNKNOWN', false), 'document-review');
});

test('14-digit FSSAI validation, Indian numeral normalization, grouping, and masking', () => {
  assert.equal(normalizeIndianNumerals('१२३४५६७८९०१२३४'), '12345678901234');
  assert.equal(normalizeFssaiNumber('1234-5678 9012/34'), '12345678901234');
  assert.equal(isValidFssaiNumber('1234 5678 9012 34'), true);
  assert.equal(isValidFssaiNumber('१२३४५६७८९०१२३४'), true);
  assert.equal(isValidFssaiNumber('1234567890123'), false);

  assert.equal(formatFssaiGrouped('12345678901234'), '1234 5678 9012 34');
  assert.equal(maskIdentifier('12345678901234'), '••••••••••1234');
});

test('FSSAI and Street Vendor validation enforce required fields without requiring expiry', () => {
  const fssaiErrors = validateFssaiDetails({
    fssaiNumber: '12345',
    registeredBusinessName: 'A',
    registeredPremisesAddress: '12',
    licenceCategory: 'FSSAI_REGISTRATION',
    issueDate: '',
    validityType: 'perpetual',
    validityDate: '',
    officialStatus: 'unknown',
    documentId: null,
  });
  assert.equal(fssaiErrors.fssaiNumber, true);
  assert.equal(fssaiErrors.registeredBusinessName, true);
  assert.equal(fssaiErrors.registeredPremisesAddress, true);

  const validFssai = validateFssaiDetails({
    fssaiNumber: '12345678901234',
    registeredBusinessName: 'Ganesh Chaat Corner',
    registeredPremisesAddress: 'MG Road, Pune 411001',
    licenceCategory: 'FSSAI_REGISTRATION',
    issueDate: '',
    validityType: 'perpetual',
    validityDate: '',
    officialStatus: 'active',
    documentId: null,
  });
  assert.deepEqual(validFssai, {});

  const svErrors = validateStreetVendorDetails({
    covNumber: '',
    issuingAuthority: '',
    localAuthorityName: '',
    townVendingCommittee: '',
    issuingState: '',
    issueDate: '',
    documentId: null,
  });
  assert.equal(svErrors.issuingAuthority, true);
  assert.equal(svErrors.issuingState, true);
});

test('document validation checks size, type, empty files, and magic bytes', () => {
  const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
  const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
  const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46]);
  const badHeader = new Uint8Array([0x00, 0x01, 0x02, 0x03]);

  assert.equal(isValidDocumentMagicBytes(jpegHeader, 'image/jpeg'), true);
  assert.equal(isValidDocumentMagicBytes(pngHeader, 'image/png'), true);
  assert.equal(isValidDocumentMagicBytes(pdfHeader, 'application/pdf'), true);
  assert.equal(isValidDocumentMagicBytes(badHeader, 'application/pdf'), false);

  assert.equal(
    validateDocumentCandidate({
      name: 'cert.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024 * 500,
      headerBytes: pdfHeader,
    }).valid,
    true
  );

  assert.equal(
    validateDocumentCandidate({
      name: 'script.exe',
      mimeType: 'application/octet-stream',
      sizeBytes: 1024,
    }).errorCode,
    'unsupported_type'
  );

  assert.equal(
    validateDocumentCandidate({
      name: 'empty.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 0,
    }).errorCode,
    'empty_file'
  );

  assert.equal(
    validateDocumentCandidate({
      name: 'huge.png',
      mimeType: 'image/png',
      sizeBytes: 11 * 1024 * 1024,
    }).errorCode,
    'too_large'
  );

  assert.equal(
    validateDocumentCandidate({
      name: 'spoof.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
      headerBytes: badHeader,
    }).errorCode,
    'corrupted_file'
  );

  assert.equal(formatFileSize(2048), '2.0 KB');
});

test('verification status transitions never claim VERIFIED locally and invalidate on edit', () => {
  const baseProfile = createEmptyProfile('9000000000', 'en');
  const baseRecord = {
    schemaVersion: 1,
    profileId: baseProfile.id,
    businessId: baseProfile.id,
    registrationType: 'NOT_REGISTERED',
    verificationStatus: 'NOT_PROVIDED',
    fssai: {
      fssaiNumber: '12345678901234',
      registeredBusinessName: 'Test Shop',
      registeredPremisesAddress: 'Test Street, Pune',
      licenceCategory: 'FSSAI_REGISTRATION',
      issueDate: '',
      validityType: 'perpetual',
      validityDate: '',
      officialStatus: 'unknown',
      documentId: null,
    },
    streetVendor: {
      covNumber: '',
      issuingAuthority: '',
      localAuthorityName: '',
      townVendingCommittee: '',
      issuingState: '',
      issueDate: '',
      documentId: null,
    },
    applicationPending: {
      applicationRefNumber: '',
      applicationDate: '',
      applicationCategory: '',
      documentId: null,
    },
    fostacTraining: {
      wantsToAddCertificate: null,
      holderName: '',
      certificateNumber: '',
      trainingProgramme: '',
      issuingOrganisation: '',
      completionDate: '',
      validityDate: '',
      documentId: null,
    },
    accuracyConfirmed: true,
    lastStep: 'document-review',
    updatedAt: new Date().toISOString(),
    completedAt: null,
  };

  assert.equal(computeRegistrationVerificationStatus(baseRecord, false), 'NOT_PROVIDED');

  const fssaiDraft = { ...baseRecord, registrationType: 'FSSAI_REGISTRATION' };
  assert.equal(computeRegistrationVerificationStatus(fssaiDraft, false), 'DRAFT');
  assert.equal(computeRegistrationVerificationStatus(fssaiDraft, true), 'SAVED_LOCALLY');

  assert.equal(invalidateVerificationOnEdit('VERIFIED'), 'REQUIRES_UPDATE');
  assert.equal(invalidateVerificationOnEdit('PENDING_REVIEW'), 'REQUIRES_UPDATE');
  assert.equal(invalidateVerificationOnEdit('SAVED_LOCALLY'), 'SAVED_LOCALLY');
});

test('Module 03 translations exist across English, Hindi, and Marathi', () => {
  for (const dict of [en, hi, mr]) {
    assert.ok(dict.registration.entryButton.length > 0);
    assert.ok(dict.registration.statusScreen.title.length > 0);
    assert.ok(dict.registration.fssaiScreen.numberError.length > 0);
    assert.ok(dict.registration.documents.errors.too_large.length > 0);
    assert.ok(dict.registration.reviewScreen.savedTitle.length > 0);
  }
});
