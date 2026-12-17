import { Image } from 'expo-image';
import { X } from 'lucide-react-native';
import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, DimensionsToken, Spacing } from '@/constants/tokens';
import { useFoodTrust } from '@/hooks/useFoodTrust';
import { resolveDocumentPreviewUri } from '@/lib/supabase';
import type { StoredDocumentMeta } from '@/types/registration';
import { AppButton } from '../ui/AppButton';
import { AppText } from '../ui/AppText';

export interface DocumentPreviewModalProps {
  visible: boolean;
  document: StoredDocumentMeta | null;
  onClose: () => void;
  onReplace: () => void;
  onRemove: () => void;
}

export function DocumentPreviewModal({
  visible,
  document,
  onClose,
  onReplace,
  onRemove,
}: DocumentPreviewModalProps) {
  const { t } = useFoodTrust();
  const [resolved, setResolved] = useState<{ docId: string; uri: string } | null>(null);

  useEffect(() => {
    let active = true;
    if (!visible || !document) {
      return;
    }
    const targetDocId = document.id;
    void resolveDocumentPreviewUri(document)
      .then((res) => {
        if (active && res.uri) {
          setResolved({ docId: targetDocId, uri: res.uri });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible, document]);

  if (!document) return null;
  const previewUri = resolved?.docId === document.id ? resolved.uri : document.fileUri;

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <View style={styles.header}>
          <AppText variant="bodyMedium" color={Colors.white} numberOfLines={1} style={styles.title}>
            {document.displayName}
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t.common.cancel}
            hitSlop={8}
            onPress={onClose}
            style={styles.closeBtn}
          >
            <X size={22} color={Colors.white} strokeWidth={2.2} />
          </Pressable>
        </View>

        <ScrollView
          style={styles.viewer}
          contentContainerStyle={styles.viewerContent}
          maximumZoomScale={3}
          minimumZoomScale={1}
          centerContent
        >
          <Image
            source={{ uri: previewUri }}
            style={styles.fullImage}
            contentFit="contain"
          />
        </ScrollView>

        <View style={styles.footer}>
          <View style={styles.btnWrap}>
            <AppButton
              label={t.registration.documents.replaceDocument}
              variant="secondary"
              onPress={() => {
                onClose();
                onReplace();
              }}
            />
          </View>
          <View style={styles.btnWrap}>
            <AppButton
              label={t.registration.documents.removeDocument}
              variant="danger"
              onPress={() => {
                onClose();
                onRemove();
              }}
            />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#0E1714',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  title: {
    flex: 1,
  },
  closeBtn: {
    width: DimensionsToken.minTouchTarget,
    height: DimensionsToken.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewer: {
    flex: 1,
  },
  viewerContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.sm,
  },
  fullImage: {
    width: '100%',
    height: '100%',
    minHeight: 360,
  },
  footer: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingVertical: Spacing.md,
    backgroundColor: '#152621',
  },
  btnWrap: {
    flex: 1,
  },
});
