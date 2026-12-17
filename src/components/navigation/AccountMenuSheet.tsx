import {
  AlertTriangle,
  ChevronRight,
  Globe,
  LogOut,
  Pencil,
  UserRound,
  X,
} from 'lucide-react-native';
import React from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import { getCandidateInitials } from './AccountAvatarButton';

export interface AccountMenuSheetProps {
  visible: boolean;
  onClose: () => void;
  fullName: string;
  businessName: string;
  hasUnsyncedData: boolean;
  labels: {
    viewProfile: string;
    editProfile: string;
    changeLanguage: string;
    logout: string;
    unsyncedWarning: string;
    close: string;
  };
  onViewProfile: () => void;
  onEditProfile: () => void;
  onChangeLanguage: () => void;
  onLogout: () => void;
}

export function AccountMenuSheet({
  visible,
  onClose,
  fullName,
  businessName,
  hasUnsyncedData,
  labels,
  onViewProfile,
  onEditProfile,
  onChangeLanguage,
  onLogout,
}: AccountMenuSheetProps) {
  const initials = getCandidateInitials(fullName);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.identityRow}>
              <View style={styles.avatarLg}>
                <AppText variant="subtitle" color={BrandPalette.deepForest} style={styles.initialsLg}>
                  {initials}
                </AppText>
              </View>
              <View style={styles.identityText}>
                <AppText variant="bodyMedium" color={BrandPalette.primaryText} numberOfLines={1}>
                  {fullName}
                </AppText>
                <AppText variant="caption" color={Colors.textSecondary} numberOfLines={1}>
                  {businessName}
                </AppText>
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={labels.close}
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={18} color={BrandPalette.primaryText} strokeWidth={2.2} />
            </Pressable>
          </View>

          {hasUnsyncedData ? (
            <View style={styles.warnBox}>
              <AlertTriangle size={15} color={Colors.warningText} strokeWidth={2.2} />
              <AppText variant="caption" color={Colors.warningText} style={styles.flex1}>
                {labels.unsyncedWarning}
              </AppText>
            </View>
          ) : null}

          <View style={styles.menuGroup}>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onViewProfile();
              }}
              style={styles.menuRow}
            >
              <UserRound size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.flex1}>
                {labels.viewProfile}
              </AppText>
              <ChevronRight size={17} color={Colors.textSecondary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onEditProfile();
              }}
              style={[styles.menuRow, styles.rowDivider]}
            >
              <Pencil size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.flex1}>
                {labels.editProfile}
              </AppText>
              <ChevronRight size={17} color={Colors.textSecondary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onChangeLanguage();
              }}
              style={[styles.menuRow, styles.rowDivider]}
            >
              <Globe size={18} color={BrandPalette.emerald} strokeWidth={2.1} />
              <AppText variant="bodyMedium" color={BrandPalette.primaryText} style={styles.flex1}>
                {labels.changeLanguage}
              </AppText>
              <ChevronRight size={17} color={Colors.textSecondary} />
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onClose();
                onLogout();
              }}
              style={[styles.menuRow, styles.rowDivider]}
            >
              <LogOut size={18} color={Colors.error} strokeWidth={2.1} />
              <AppText variant="bodyMedium" color={Colors.error} style={styles.flex1}>
                {labels.logout}
              </AppText>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  identityRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarLg: {
    width: 46,
    height: 46,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(5, 150, 105, 0.25)',
  },
  initialsLg: {
    fontFamily: FontFamily.bold,
    fontSize: 16,
  },
  identityText: {
    flex: 1,
    gap: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  warnBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  flex1: {
    flex: 1,
  },
  menuGroup: {
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 35, 30, 0.08)',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    overflow: 'hidden',
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    minHeight: 50,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 35, 30, 0.06)',
  },
});
