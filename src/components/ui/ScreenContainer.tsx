import React, { type ComponentRef, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, DimensionsToken, Spacing } from '@/constants/tokens';

export interface ScreenContainerProps {
  children: React.ReactNode;
  header?: React.ReactNode;
  footer?: React.ReactNode;
  scrollable?: boolean;
  contentStyle?: ViewStyle;
  scrollRef?: React.RefObject<ComponentRef<typeof ScrollView> | null>;
}

export function ScreenContainer({
  children,
  header,
  footer,
  scrollable = true,
  contentStyle,
  scrollRef,
}: ScreenContainerProps) {
  const internalRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const activeRef = scrollRef ?? internalRef;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {scrollable ? (
          <ScrollView
            ref={activeRef}
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, contentStyle]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.innerMax}>
              {header}
              <View style={styles.body}>{children}</View>
            </View>
          </ScrollView>
        ) : (
          <View style={[styles.scrollContent, styles.flex, contentStyle]}>
            <View style={[styles.innerMax, styles.flex]}>
              {header}
              <View style={[styles.body, styles.flex]}>{children}</View>
            </View>
          </View>
        )}

        {footer ? <View style={styles.footerWrap}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.white,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: DimensionsToken.horizontalPadding,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
  },
  innerMax: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
    gap: Spacing.lg,
  },
  body: {
    gap: Spacing.lg,
  },
  footerWrap: {
    width: '100%',
    maxWidth: DimensionsToken.maxContentWidth,
    alignSelf: 'center',
  },
});
