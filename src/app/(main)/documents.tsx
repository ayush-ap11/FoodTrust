import { router } from 'expo-router';
import {
  Award,
  FileText,
  Image as ImageIcon,
  MoreVertical,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react-native';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DocumentPreviewModal } from '@/components/documents/DocumentPreviewModal';
import { DocumentStatusBadge } from '@/components/documents/DocumentStatusBadge';
import { GlassPanel } from '@/components/glass/GlassPanel';
import { PremiumActionButton } from '@/components/glass/PremiumActionButton';
import { DocumentWalletIllustration } from '@/components/illustrations/dashboard/DocumentWalletIllustration';
import { EmptyDocumentsIllustration } from '@/components/illustrations/dashboard/EmptyDocumentsIllustration';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, DimensionsToken, FontFamily, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import type { StoredDocumentMeta } from '@/types/registration';

export default function DocumentsTabScreen() {
  const { t, registration, documents, refreshDocuments } = useFoodTrust();
  const [previewDoc, setPreviewDoc] = useState<StoredDocumentMeta | null>(null);
  const [sheetDoc, setSheetDoc] = useState<StoredDocumentMeta | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const regRoute = registration?.completedAt
    ? '/(registration)/registration-summary'
    : registration?.lastStep
    ? `/(registration)/${registration.lastStep}`
    : '/(registration)/registration-status';

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshDocuments();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.innerMax}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerText}>
              <AppText variant="title" color={BrandPalette.primaryText}>
                {t.assessment.dashboard.documentsTab.title}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.assessment.dashboard.documentsTab.subtitle}
              </AppText>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t.common.continue}
              onPress={handleRefresh}
              style={styles.refreshBtn}
            >
              <RefreshCw
                size={18}
                color={refreshing ? BrandPalette.emerald : BrandPalette.primaryText}
                strokeWidth={2.1}
              />
            </Pressable>
          </View>

          {/* FoodTrust Digital Certificate Entry */}
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: '/(assessment)/certificate' as never,
                params: { returnTo: 'documents' },
              })
            }
            style={({ pressed }) => [styles.docCard, pressed && styles.pressed]}
          >
            <View style={styles.docIconBox}>
              <Award size={20} color="#BD9648" strokeWidth={2.1} />
            </View>
            <View style={styles.docInfo}>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                {t.certificateScreen.title}
              </AppText>
              <AppText variant="caption" color={Colors.textSecondary}>
                {t.certificateScreen.ctaViewCertificate}
              </AppText>
            </View>
          </Pressable>

          {/* Registration Declaration Wallet Summary */}
          <GlassPanel borderRadius={24} padding={18} shadowStrength="soft">
            <View style={styles.walletTop}>
              <DocumentWalletIllustration size={56} />
              <View style={styles.walletInfo}>
                <AppText variant="caption" color={Colors.textSecondary}>
                  {t.registration.reviewScreen.labels.businessReg}
                </AppText>
                <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.walletTitle}>
                  {registration?.registrationType
                    ? t.registration.statusScreen.types[registration.registrationType].title
                    : t.registration.statuses.NOT_PROVIDED}
                </AppText>
                <View style={styles.badgeWrap}>
                  <DocumentStatusBadge
                    status={registration?.verificationStatus ?? 'NOT_PROVIDED'}
                  />
                </View>
              </View>
            </View>
            <View style={styles.ctaWrap}>
              <PremiumActionButton
                label={t.assessment.dashboard.documentsTab.manageRegistration}
                onPress={() => router.push(regRoute as never)}
              />
            </View>
          </GlassPanel>

          {/* Document Wallet List or Custom Empty State */}
          {documents.length === 0 ? (
            <GlassPanel borderRadius={24} padding={24} shadowStrength="soft">
              <View style={styles.emptyWrap}>
                <EmptyDocumentsIllustration size={88} />
                <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.emptyTitle}>
                  {t.assessment.dashboard.documentsTab.noDocsYet}
                </AppText>
              </View>
            </GlassPanel>
          ) : (
            <View style={styles.docsList}>
              {documents.map((doc) => {
                const isPdf = doc.mimeType === 'application/pdf';
                const Icon = isPdf ? FileText : ImageIcon;
                const dateLabel = doc.updatedAt
                  ? new Date(doc.updatedAt).toLocaleDateString()
                  : '';

                return (
                  <Pressable
                    key={doc.id}
                    accessibilityRole="button"
                    onPress={() => setPreviewDoc(doc)}
                    style={({ pressed }) => [styles.docCard, pressed && styles.pressed]}
                  >
                    <View style={styles.docIconBox}>
                      <Icon size={20} color={BrandPalette.emerald} strokeWidth={2.1} />
                    </View>
                    <View style={styles.docInfo}>
                      <AppText
                        variant="bodyMedium"
                        color={BrandPalette.primaryText}
                        numberOfLines={1}
                        style={styles.docName}
                      >
                        {doc.displayName || doc.category.replace(/_/g, ' ').toUpperCase()}
                      </AppText>
                      <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
                        {doc.category.replace(/_/g, ' ')}
                        {dateLabel ? ` · ${dateLabel}` : ''}
                      </AppText>
                      <View style={styles.badgeWrap}>
                        <DocumentStatusBadge status={doc.verificationStatus} />
                      </View>
                    </View>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setSheetDoc(doc)}
                      style={styles.moreBtn}
                    >
                      <MoreVertical size={18} color={Colors.textSecondary} />
                    </Pressable>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>

      {previewDoc ? (
        <DocumentPreviewModal
          visible={Boolean(previewDoc)}
          document={previewDoc}
          onClose={() => setPreviewDoc(null)}
          onReplace={() => {
            setPreviewDoc(null);
            router.push(regRoute as never);
          }}
          onRemove={() => setPreviewDoc(null)}
        />
      ) : null}

      <Modal
        visible={Boolean(sheetDoc)}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetDoc(null)}
      >
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSheetDoc(null)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} numberOfLines={1} style={styles.flex1}>
                {sheetDoc?.displayName ?? t.assessment.dashboard.documentsTab.title}
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSheetDoc(null)}
                style={styles.closeBtn}
              >
                <X size={18} color={BrandPalette.primaryText} />
              </Pressable>
            </View>

            <View style={styles.sheetGroup}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  const doc = sheetDoc;
                  setSheetDoc(null);
                  if (doc) setPreviewDoc(doc);
                }}
                style={styles.sheetRow}
              >
                <FileText size={18} color={BrandPalette.emerald} />
                <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                  {t.common.continue}
                </AppText>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setSheetDoc(null);
                  router.push(regRoute as never);
                }}
                style={[styles.sheetRow, styles.rowDivider]}
              >
                <Upload size={18} color={BrandPalette.emerald} />
                <AppText variant="bodyMedium" color={BrandPalette.primaryText}>
                  {t.assessment.dashboard.documentsTab.manageRegistration}
                </AppText>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 112,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  refreshBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.white,
  },
  walletTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  walletInfo: {
    flex: 1,
    gap: 3,
  },
  walletTitle: {
    fontFamily: FontFamily.semiBold,
  },
  badgeWrap: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  ctaWrap: {
    marginTop: 14,
  },
  emptyWrap: {
    alignItems: 'center',
    gap: 12,
  },
  emptyTitle: {
    textAlign: 'center',
    color: Colors.textSecondary,
  },
  docsList: {
    gap: 10,
  },
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 20,
    backgroundColor: Colors.white,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.07)',
    shadowColor: '#10271F',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  docIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.10)',
  },
  docInfo: {
    flex: 1,
    gap: 2,
  },
  docName: {
    fontFamily: FontFamily.semiBold,
  },
  moreBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.92,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8, 28, 24, 0.42)',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    gap: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  flex1: {
    flex: 1,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGroup: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    overflow: 'hidden',
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
});
