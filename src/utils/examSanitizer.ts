import type {
  ExamConfiguration,
  ExamQuestionBankRecord,
  SanitizedExamQuestion,
} from '../types/exam';
import type { LanguageCode } from '../types/profile';

/**
 * Strips correctOptionId, explanations, and internal governance fields
 * before any question can be sent to a client exam session.
 */
export function sanitizeExamQuestionForClient(
  question: ExamQuestionBankRecord,
  language: LanguageCode
): SanitizedExamQuestion {
  return {
    id: question.id,
    questionCode: question.questionCode,
    questionVersion: question.questionVersion,
    bankVersion: question.bankVersion,
    topicId: question.topicId,
    difficulty: question.difficulty,
    questionStyle: question.questionStyle,
    applicabilityScope: question.applicabilityScope,
    criticalSafetyTopic: question.criticalSafetyTopic,
    language,
    prompt: question.prompts[language],
    options: question.options.map((opt) => ({
      optionId: opt.optionId,
      optionKey: opt.optionKey,
      text: opt.text[language],
    })),
  };
}

export function validateExamConfiguration(config: ExamConfiguration): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (config.questionsPerExam <= 0) {
    errors.push('questionsPerExam must be positive');
  }
  if (
    config.generalQuestionCount + config.contextSpecificQuestionCount !==
    config.questionsPerExam
  ) {
    errors.push(
      'generalQuestionCount + contextSpecificQuestionCount must equal questionsPerExam'
    );
  }
  if (config.durationMinutes <= 0) {
    errors.push('durationMinutes must be positive');
  }
  if (config.optionsPerQuestion !== 4) {
    errors.push('optionsPerQuestion must be 4');
  }
  if (config.correctAnswersPerQuestion !== 1) {
    errors.push('correctAnswersPerQuestion must be 1');
  }
  if (config.supportedLanguages.length === 0) {
    errors.push('supportedLanguages must not be empty');
  }
  return { valid: errors.length === 0, errors };
}
