import { Bookmark, Lock, X } from 'lucide-react-native';
import React from 'react';
import {
  Modal,
  PixelRatio,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppText } from '@/components/ui/AppText';
import { BrandPalette, Colors, FontFamily } from '@/constants/tokens';
import type { ExamCandidateResponse, ExamSessionQuestionItem } from '@/types/exam';

export interface ExamQuestionPaletteProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  questions: ExamSessionQuestionItem[];
  responses: Record<string, ExamCandidateResponse>;
  currentIndex: number;
  onSelectIndex: (idx: number) => void;
  labels: {
    answered: string;
    unanswered: string;
    marked: string;
    locked?: string;
  };
}

export function ExamQuestionPalette({
  visible,
  onClose,
  title,
  questions,
  responses,
  currentIndex,
  onSelectIndex,
  labels,
}: ExamQuestionPaletteProps) {
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const columns = width < 350 || fontScale >= 1.3 ? 4 : 5;
  const cellBasis = `${Math.floor(100 / columns) - 2}%` as `${number}%`;

  let answeredCount = 0;
  let markedCount = 0;
  let lockedCount = 0;
  for (const q of questions) {
    const r = responses[q.sessionQuestionId];
    if (r?.selectedOptionId) answeredCount += 1;
    if (r?.markedForReview) markedCount += 1;
    if (r?.locked || r?.timedOut) lockedCount += 1;
  }
  const unansweredCount = Math.max(0, questions.length - answeredCount);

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
            <AppText variant="label" color={BrandPalette.primaryText} style={styles.title}>
              {title}
            </AppText>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <X size={18} color={BrandPalette.primaryText} strokeWidth={2.2} />
            </Pressable>
          </View>

          <View style={styles.legendRow}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, styles.dotAnswered]} />
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.answered} ({answeredCount})
              </AppText>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, styles.dotUnanswered]} />
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.unanswered} ({unansweredCount})
              </AppText>
            </View>
            <View style={styles.legendItem}>
              <Bookmark size={12} color={Colors.warningText} fill={Colors.warningText} />
              <AppText variant="caption" color={Colors.textSecondary}>
                {labels.marked} ({markedCount})
              </AppText>
            </View>
            {labels.locked && lockedCount > 0 ? (
              <View style={styles.legendItem}>
                <Lock size={12} color={Colors.disabledText} strokeWidth={2.2} />
                <AppText variant="caption" color={Colors.textSecondary}>
                  {labels.locked} ({lockedCount})
                </AppText>
              </View>
            ) : null}
          </View>

          <ScrollView contentContainerStyle={styles.grid}>
            {questions.map((q, idx) => {
              const r = responses[q.sessionQuestionId];
              const isAnswered = Boolean(r?.selectedOptionId);
              const isMarked = Boolean(r?.markedForReview);
              const isLocked = Boolean(r?.locked || r?.timedOut);
              const isCurrent = idx === currentIndex;

              return (
                <Pressable
                  key={q.sessionQuestionId}
                  accessibilityRole="button"
                  disabled={isLocked}
                  accessibilityLabel={`${idx + 1} ${isLocked ? labels.locked ?? 'Locked' : isAnswered ? labels.answered : labels.unanswered}${isMarked ? `, ${labels.marked}` : ''}`}
                  onPress={() => {
                    if (isLocked) return;
                    onSelectIndex(idx);
                    onClose();
                  }}
                  style={[
                    styles.cell,
                    { width: cellBasis },
                    isAnswered && !isLocked && styles.cellAnswered,
                    isLocked && styles.cellLocked,
                    isCurrent && styles.cellCurrent,
                  ]}
                >
                  <AppText
                    variant="caption"
                    style={[
                      styles.cellText,
                      isAnswered && !isLocked && styles.cellTextAnswered,
                      isLocked && styles.cellTextLocked,
                    ]}
                  >
                    {idx + 1}
                  </AppText>
                  {isLocked ? (
                    <Lock
                      size={10}
                      color={Colors.disabledText}
                      strokeWidth={2.2}
                      style={styles.bookmarkPin}
                    />
                  ) : isMarked ? (
                    <Bookmark
                      size={11}
                      color={isAnswered ? Colors.white : Colors.warningText}
                      fill={isAnswered ? Colors.white : Colors.warningText}
                      style={styles.bookmarkPin}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(8, 28, 24, 0.45)',
  },
  sheet: {
    backgroundColor: Colors.white,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 28,
    maxHeight: '72%',
    gap: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: FontFamily.semiBold,
    fontSize: 16,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: 'rgba(20, 35, 30, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 999,
  },
  dotAnswered: {
    backgroundColor: BrandPalette.emerald,
  },
  dotUnanswered: {
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.28)',
    backgroundColor: Colors.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 8,
  },
  cell: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(20, 35, 30, 0.14)',
    backgroundColor: Colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  cellAnswered: {
    backgroundColor: BrandPalette.emerald,
    borderColor: BrandPalette.emerald,
  },
  cellLocked: {
    backgroundColor: Colors.disabledSurface,
    borderColor: 'rgba(20, 35, 30, 0.08)',
  },
  cellCurrent: {
    borderColor: BrandPalette.deepForest,
    borderWidth: 2.5,
  },
  cellText: {
    fontFamily: FontFamily.semiBold,
    fontSize: 14,
    color: BrandPalette.primaryText,
  },
  cellTextAnswered: {
    color: Colors.white,
  },
  cellTextLocked: {
    color: Colors.disabledText,
  },
  bookmarkPin: {
    position: 'absolute',
    top: 4,
    right: 4,
  },
});
