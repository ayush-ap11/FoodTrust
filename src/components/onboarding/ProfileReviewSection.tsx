import { ChevronDown, ChevronUp, Pencil } from 'lucide-react-native';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BrandPalette, Colors, DimensionsToken, FontFamily } from '@/constants/tokens';

export interface ProfileReviewSectionProps {
  icon: React.ReactNode;
  title: string;
  summary: string;
  expanded: boolean;
  onToggle: () => void;
  onEdit: () => void;
  editLabel: string;
  hasError?: boolean;
  fixLabel?: string;
  children: React.ReactNode;
}

/**
 * Expandable profile review section with compact summary,
 * direct Edit/Fix action, and clean hairline separator.
 */
export function ProfileReviewSection({
  icon,
  title,
  summary,
  expanded,
  onToggle,
  onEdit,
  editLabel,
  hasError = false,
  fixLabel,
  children,
}: ProfileReviewSectionProps) {
  return (
    <View style={[styles.section, hasError && styles.sectionError]}>
      <View style={styles.headerRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={`${title}, ${summary}`}
          onPress={onToggle}
          style={({ pressed }) => [
            styles.toggleArea,
            pressed && styles.pressedSoft,
          ]}
        >
          <View style={[styles.iconBox, hasError && styles.iconBoxError]}>
            {icon}
          </View>
          <View style={styles.titleCol}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.summary} numberOfLines={2}>
              {summary}
            </Text>
          </View>
          {expanded ? (
            <ChevronUp size={18} color={BrandPalette.secondaryText} strokeWidth={2.2} />
          ) : (
            <ChevronDown size={18} color={BrandPalette.secondaryText} strokeWidth={2.2} />
          )}
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${hasError && fixLabel ? fixLabel : editLabel} ${title}`}
          onPress={onEdit}
          style={({ pressed }) => [
            styles.editBtn,
            hasError && styles.fixBtn,
            pressed && styles.pressedSoft,
          ]}
        >
          <Pencil
            size={12}
            color={hasError ? Colors.error : BrandPalette.emerald}
            strokeWidth={2.2}
          />
          <Text style={[styles.editText, hasError && styles.fixText]}>
            {hasError && fixLabel ? fixLabel : editLabel}
          </Text>
        </Pressable>
      </View>

      {expanded ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    paddingVertical: 12,
  },
  sectionError: {
    backgroundColor: '#FFF7F6',
    borderRadius: 14,
    paddingHorizontal: 10,
    marginVertical: 4,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleArea: {
    flex: 1,
    minHeight: DimensionsToken.minTouchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EDF6F1',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBoxError: {
    backgroundColor: '#FDE8E6',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    lineHeight: 20,
    color: BrandPalette.primaryText,
    includeFontPadding: false,
  },
  summary: {
    fontFamily: FontFamily.regular,
    fontSize: 12,
    lineHeight: 17,
    color: BrandPalette.secondaryText,
    includeFontPadding: false,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: '#EDF6F1',
  },
  fixBtn: {
    backgroundColor: '#FDE8E6',
  },
  editText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 12,
    color: BrandPalette.emerald,
    includeFontPadding: false,
  },
  fixText: {
    color: Colors.error,
  },
  body: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(20, 35, 30, 0.08)',
    gap: 8,
  },
  pressedSoft: {
    opacity: 0.72,
  },
});
