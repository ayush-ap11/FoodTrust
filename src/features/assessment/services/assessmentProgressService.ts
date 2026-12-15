import { QUESTION_BANK } from '../data/questionBank';
import type {
  AssessmentCategoryId,
  QuestionAnswer,
  QuestionDefinition,
} from '../types/assessment';

export interface AssessmentProgressSummary {
  totalApplicable: number;
  answeredCount: number;
  remainingCount: number;
  ratio: number;
  completedCategories: AssessmentCategoryId[];
  firstUnansweredIndex: number;
}

export function isQuestionAnswered(answer: QuestionAnswer | undefined): boolean {
  if (!answer || !Array.isArray(answer.selectedOptionIds)) return false;
  return answer.selectedOptionIds.length > 0;
}

export function computeAssessmentProgress(
  applicableIds: string[],
  answers: Record<string, QuestionAnswer>,
  bank: QuestionDefinition[] = QUESTION_BANK
): AssessmentProgressSummary {
  const totalApplicable = applicableIds.length;
  if (totalApplicable === 0) {
    return {
      totalApplicable: 0,
      answeredCount: 0,
      remainingCount: 0,
      ratio: 0,
      completedCategories: [],
      firstUnansweredIndex: 0,
    };
  }

  const byId = new Map(bank.map((q) => [q.id, q]));
  let answeredCount = 0;
  let firstUnansweredIndex = -1;
  const categoryTotals = new Map<AssessmentCategoryId, { total: number; answered: number }>();

  for (let i = 0; i < applicableIds.length; i++) {
    const qId = applicableIds[i];
    const q = byId.get(qId);
    const answered = isQuestionAnswered(answers[qId]);
    if (answered) {
      answeredCount++;
    } else if (firstUnansweredIndex === -1) {
      firstUnansweredIndex = i;
    }

    if (q) {
      const entry = categoryTotals.get(q.categoryId) ?? { total: 0, answered: 0 };
      entry.total++;
      if (answered) entry.answered++;
      categoryTotals.set(q.categoryId, entry);
    }
  }

  const completedCategories: AssessmentCategoryId[] = [];
  for (const [catId, counts] of categoryTotals.entries()) {
    if (counts.total > 0 && counts.answered === counts.total) {
      completedCategories.push(catId);
    }
  }

  return {
    totalApplicable,
    answeredCount,
    remainingCount: Math.max(0, totalApplicable - answeredCount),
    ratio: Math.min(1, Math.max(0, answeredCount / totalApplicable)),
    completedCategories,
    firstUnansweredIndex: firstUnansweredIndex === -1 ? 0 : firstUnansweredIndex,
  };
}
