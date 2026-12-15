import { File } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Sharing from 'expo-sharing';
import { Eye, FileText } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Colors, Radii, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { documentRepository } from '@/storage/LocalDocumentRepository';
import type { StoredDocumentMeta } from '@/types/registration';
import { formatFileSize } from '@/utils/registrationValidation';
import { AppText } from '../ui/AppText';
import { ErrorMessage } from '../ui/ErrorMessage';
import { DocumentPreviewModal } from './DocumentPreviewModal';
import { DocumentStatusBadge } from './DocumentStatusBadge';

export interface DocumentSummaryCardProps {
  label: string;
  documentId: string | null;
  onEditPress?: () => void;
}

export function DocumentSummaryCard({
  label,
  documentId,
  onEditPress,
}: DocumentSummaryCardProps) {
  const { t, documents } = useFoodTrust();
  const [docMeta, setDocMeta] = useState<StoredDocumentMeta | null>(null);
  const [fileMissing, setFileMissing] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [viewerError, setViewerError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!documentId) {
        setDocMeta(null);
        setFileMissing(false);
        return;
      }
      const fromContext = documents.find((d) => d.id === documentId);
      const meta = fromContext ?? (await documentRepository.getDocument(documentId));
      if (!active) return;
      if (!meta) {
        setDocMeta(null);
        setFileMissing(true);
        return;
      }
      const exists = await documentRepository.checkDocumentExists(documentId);
      if (!active) return;
      setDocMeta(meta);
      setFileMissing(!exists);
    }
    void load();
    return () => {
      active = false;
    };
  }, [documentId, documents]);

  const isPdf = docMeta?.mimeType === 'application/pdf';

  async function handleOpen() {
    if (!docMeta) return;
    setViewerError(null);
    if (!isPdf) {
      setPreviewOpen(true);
      return;
    }
    try {
      const file = new File(docMeta.fileUri);
      if (Platform.OS !== 'web' && (await file.canPreview())) {
        await file.preview({ title: docMeta.displayName });
        return;
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(docMeta.fileUri, {
          mimeType: docMeta.mimeType,
          dialogTitle: docMeta.displayName,
        });
        return;
      }
      setViewerError(t.registration.documents.viewerUnavailable);
    } catch {
      setViewerError(t.registration.documents.viewerUnavailable);
    }
  }

  return (
    <View style={styles.wrapper}>
      <AppText variant="caption" color={Colors.textSecondary}>
        {label}
      </AppText>

      {docMeta && !fileMissing ? (
        <View style={styles.docBox}>
          {isPdf ? (
            <View style={styles.pdfThumb}>
              <FileText size={20} color={Colors.emerald} strokeWidth={2} />
            </View>
          ) : (
            <Image
              source={{ uri: docMeta.fileUri }}
              style={styles.imgThumb}
              contentFit="cover"
            />
          )}

          <View style={styles.metaCol}>
            <AppText variant="bodyMedium" color={Colors.textPrimary} numberOfLines={1}>
              {docMeta.displayName}
            </AppText>
            <AppText variant="caption" color={Colors.textSecondary}>
              {isPdf ? 'PDF' : docMeta.mimeType.replace('image/', '').toUpperCase()} ·{' '}
              {formatFileSize(docMeta.sizeBytes)}
            </AppText>
            <DocumentStatusBadge status={docMeta.verificationStatus} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.registration.documents.viewDocument}
            onPress={() => void handleOpen()}
            style={styles.viewBtn}
          >
            <Eye size={15} color={Colors.emerald} strokeWidth={2.2} />
            <AppText variant="caption" color={Colors.emerald}>
              {t.registration.documents.viewDocument}
            </AppText>
          </Pressable>
        </View>
      ) : fileMissing ? (
        <ErrorMessage message={t.registration.documents.missingFile} />
      ) : (
        <DocumentStatusBadge status="NOT_PROVIDED" />
      )}

      <ErrorMessage message={viewerError} />

      <DocumentPreviewModal
        visible={previewOpen}
        document={docMeta}
        onClose={() => setPreviewOpen(false)}
        onReplace={() => {
          setPreviewOpen(false);
          onEditPress?.();
        }}
        onRemove={() => {
          setPreviewOpen(false);
          onEditPress?.();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  docBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radii.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceSubtle,
    padding: Spacing.sm,
  },
  imgThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.white,
  },
  pdfThumb: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metaCol: {
    flex: 1,
    gap: 2,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: Colors.border,
  },
});
