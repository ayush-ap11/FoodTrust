import type { SupabaseClient } from '@supabase/supabase-js';
import type { RegistrationRecord } from '../../types/registration';
import { normalizeFssaiNumber, isValidFssaiNumber } from '../../utils/registrationValidation';
import { classifySyncError, ProfileSyncError } from './profileSyncRepository';

export interface FtRegistrationUpdatePayload {
  declaration: string;
  client_status: string;
  licence_number: string | null;
  registered_name: string | null;
  registered_address: { text: string } | null;
  issued_on: string | null;
  validity_mode: string | null;
  printed_expiry: string | null;
  application_reference: string | null;
  vendor_reference: string | null;
  authority: string | null;
  details: Record<string, unknown>;
  accuracy_confirmed: boolean;
  last_step: string | null;
  confirmed_at: string | null;
}

export interface FtRegistrationInsertPayload extends FtRegistrationUpdatePayload {
  owner_id: string;
  business_id: string;
}

function emptyToNull(value: string | undefined | null): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function toSqlDateOrNull(raw: string | undefined | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export function mapRegistrationToFtRegistration(
  ownerId: string,
  cloudBusinessId: string,
  record: RegistrationRecord
): {
  insertPayload: FtRegistrationInsertPayload;
  updatePayload: FtRegistrationUpdatePayload;
} {
  const normalizedFssai = normalizeFssaiNumber(record.fssai.fssaiNumber);
  const licenceNumber = isValidFssaiNumber(normalizedFssai) ? normalizedFssai : null;
  const regAddressText = emptyToNull(record.fssai.registeredPremisesAddress);

  const issuedOn =
    toSqlDateOrNull(record.fssai.issueDate) ??
    toSqlDateOrNull(record.streetVendor.issueDate) ??
    toSqlDateOrNull(record.applicationPending.applicationDate);

  const authority =
    emptyToNull(record.streetVendor.issuingAuthority) ??
    emptyToNull(record.streetVendor.localAuthorityName);

  const updatePayload: FtRegistrationUpdatePayload = {
    declaration: record.registrationType || '',
    client_status: record.verificationStatus,
    licence_number: licenceNumber,
    registered_name: emptyToNull(record.fssai.registeredBusinessName),
    registered_address: regAddressText ? { text: regAddressText } : null,
    issued_on: issuedOn,
    validity_mode: record.fssai.validityType || 'unknown',
    printed_expiry: toSqlDateOrNull(record.fssai.validityDate),
    application_reference: emptyToNull(record.applicationPending.applicationRefNumber),
    vendor_reference: emptyToNull(record.streetVendor.covNumber),
    authority,
    details: {
      fssai: {
        licenceCategory: record.fssai.licenceCategory,
        officialStatus: record.fssai.officialStatus,
      },
      streetVendor: {
        localAuthorityName: record.streetVendor.localAuthorityName,
        townVendingCommittee: record.streetVendor.townVendingCommittee,
        issuingState: record.streetVendor.issuingState,
        issueDate: record.streetVendor.issueDate,
      },
      applicationPending: {
        applicationDate: record.applicationPending.applicationDate,
        applicationCategory: record.applicationPending.applicationCategory,
      },
      fostacTraining: {
        wantsToAddCertificate: record.fostacTraining.wantsToAddCertificate,
        holderName: record.fostacTraining.holderName,
        certificateNumber: record.fostacTraining.certificateNumber,
        trainingProgramme: record.fostacTraining.trainingProgramme,
        issuingOrganisation: record.fostacTraining.issuingOrganisation,
        completionDate: record.fostacTraining.completionDate,
        validityDate: record.fostacTraining.validityDate,
      },
    },
    accuracy_confirmed: Boolean(record.accuracyConfirmed),
    last_step: record.lastStep || null,
    confirmed_at: record.completedAt ?? null,
  };

  return {
    updatePayload,
    insertPayload: {
      owner_id: ownerId,
      business_id: cloudBusinessId,
      ...updatePayload,
    },
  };
}

/**
 * Synchronizes a RegistrationRecord into `ft_registrations` using select-then-insert-or-update
 * so protected ownership/identity columns are never included in UPDATE payloads.
 */
export async function syncRegistrationToCloud(
  client: SupabaseClient,
  ownerId: string,
  cloudBusinessId: string,
  record: RegistrationRecord
): Promise<string> {
  const { insertPayload, updatePayload } = mapRegistrationToFtRegistration(
    ownerId,
    cloudBusinessId,
    record
  );

  const existing = await client
    .from('ft_registrations')
    .select('id')
    .eq('owner_id', ownerId)
    .eq('business_id', cloudBusinessId)
    .maybeSingle();

  if (existing.error) {
    throw new ProfileSyncError(
      classifySyncError(existing.error),
      'Failed to query cloud registration.'
    );
  }

  const existingId =
    existing.data && typeof existing.data.id === 'string' ? existing.data.id : null;

  if (existingId) {
    const updated = await client
      .from('ft_registrations')
      .update(updatePayload)
      .eq('id', existingId)
      .eq('owner_id', ownerId)
      .select('id')
      .single();

    if (updated.error || !updated.data?.id) {
      throw new ProfileSyncError(
        classifySyncError(updated.error),
        'Failed to update cloud registration.'
      );
    }
    return String(updated.data.id);
  }

  const inserted = await client
    .from('ft_registrations')
    .insert(insertPayload)
    .select('id')
    .single();

  if (inserted.error || !inserted.data?.id) {
    throw new ProfileSyncError(
      classifySyncError(inserted.error),
      'Failed to insert cloud registration.'
    );
  }
  return String(inserted.data.id);
}
