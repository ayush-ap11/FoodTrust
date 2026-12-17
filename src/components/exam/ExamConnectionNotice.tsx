import { WifiOff } from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { Colors } from '@/constants/tokens';

export function ExamConnectionNotice({ message }: { message: string }) {
  return (
    <View style={styles.banner}>
      <WifiOff size={15} color={Colors.warningText} strokeWidth={2.2} />
      <AppText variant="caption" color={Colors.warningText} style={styles.text}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: Colors.warningSurface,
  },
  text: {
    flex: 1,
    lineHeight: 17,
  },
});
