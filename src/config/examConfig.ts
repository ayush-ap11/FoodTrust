import type {
  ExamConfiguration,
  ExamMarkingConfiguration,
  ExamTopicDefinition,
} from '../types/exam';

export const EXAM_BANK_VERSION = '2026.1.0-b101';
export const EXAM_CONFIG_VERSION = '1.0.0';
export const EXAM_MARKING_CONFIG_VERSION = '1.0.0';
export const MAX_EXAM_ATTEMPTS_PER_USER = Number.POSITIVE_INFINITY;

export const DEFAULT_EXAM_MARKING_CONFIGURATION: ExamMarkingConfiguration = {
  markingConfigVersion: EXAM_MARKING_CONFIG_VERSION,
  marksPerCorrect: 4,
  marksPerIncorrect: 0,
  marksPerUnanswered: 0,
  negativeMarkingEnabled: false,
  qualifyingPercentage: 60,
  maximumMarks: 100,
};

export const DEFAULT_EXAM_CONFIGURATION: ExamConfiguration = {
  configVersion: EXAM_CONFIG_VERSION,
  bankVersion: EXAM_BANK_VERSION,
  questionsPerExam: 25,
  durationMinutes: 20,
  generalQuestionCount: 15,
  contextSpecificQuestionCount: 10,
  optionsPerQuestion: 4,
  correctAnswersPerQuestion: 1,
  negativeMarkingEnabled: false,
  shuffleQuestions: true,
  shuffleOptions: true,
  supportedLanguages: ['en', 'hi', 'mr'],
  questionDurationSeconds: 60,
  questionWarningSeconds: 10,
  autoAdvanceOnQuestionExpiry: true,
  lockExpiredQuestions: true,
  strictForwardOnly: false,
};

export const EXAM_TOPICS: ExamTopicDefinition[] = [
  {
    id: 'personal_hygiene',
    targetQuestionCount: 15,
    title: {
      en: 'Personal Hygiene',
      hi: 'व्यक्तिगत स्वच्छता',
      mr: 'वैयक्तिक स्वच्छता',
    },
  },
  {
    id: 'water_ice_safety',
    targetQuestionCount: 15,
    title: {
      en: 'Water and Ice Safety',
      hi: 'पानी और बर्फ की सुरक्षा',
      mr: 'पाणी आणि बर्फाची सुरक्षितता',
    },
  },
  {
    id: 'food_prep_handling',
    targetQuestionCount: 25,
    title: {
      en: 'Food Preparation and Handling',
      hi: 'भोजन तैयार करना और संभालना',
      mr: 'अन्न तयार करणे आणि हाताळणी',
    },
  },
  {
    id: 'food_storage_refrigeration',
    targetQuestionCount: 25,
    title: {
      en: 'Food Storage and Refrigeration',
      hi: 'भोजन भंडारण और प्रशीतन',
      mr: 'अन्न साठवणूक आणि शीतकरण',
    },
  },
  {
    id: 'cross_contamination',
    targetQuestionCount: 20,
    title: {
      en: 'Cross-Contamination',
      hi: 'क्रॉस-संदूषण से बचाव',
      mr: 'परस्पर दूषित होण्यापासून बचाव',
    },
  },
  {
    id: 'utensils_equipment',
    targetQuestionCount: 15,
    title: {
      en: 'Utensils and Equipment',
      hi: 'बर्तन और उपकरण',
      mr: 'भांडी आणि उपकरणे',
    },
  },
  {
    id: 'cooking_frying_oil',
    targetQuestionCount: 15,
    title: {
      en: 'Cooking and Frying Oil',
      hi: 'खाना पकाने और तलने का तेल',
      mr: 'स्वयंपाक आणि तळण्याचे तेल',
    },
  },
  {
    id: 'cleaning_sanitation',
    targetQuestionCount: 15,
    title: {
      en: 'Cleaning and Sanitation',
      hi: 'सफाई और स्वच्छता',
      mr: 'स्वच्छता आणि निर्जंतुकीकरण',
    },
  },
  {
    id: 'waste_pest_management',
    targetQuestionCount: 10,
    title: {
      en: 'Waste and Pest Management',
      hi: 'कचरा और कीट प्रबंधन',
      mr: 'कचरा आणि कीटक व्यवस्थापन',
    },
  },
  {
    id: 'food_spoilage_leftovers',
    targetQuestionCount: 20,
    title: {
      en: 'Food Spoilage and Leftovers',
      hi: 'भोजन खराब होना और बचा हुआ भोजन',
      mr: 'अन्न खराब होणे आणि उरलेले अन्न',
    },
  },
  {
    id: 'packaging_sourcing',
    targetQuestionCount: 10,
    title: {
      en: 'Packaging and Ingredient Sourcing',
      hi: 'पैकेजिंग और सामग्री खरीद',
      mr: 'पॅकेजिंग आणि साहित्य खरेदी',
    },
  },
  {
    id: 'allergens',
    targetQuestionCount: 5,
    title: {
      en: 'Allergens',
      hi: 'एलर्जी कारक तत्व',
      mr: 'ॲलर्जी घटक',
    },
  },
  {
    id: 'fssai_awareness',
    targetQuestionCount: 10,
    title: {
      en: 'FSSAI Awareness',
      hi: 'FSSAI जागरूकता',
      mr: 'FSSAI जनजागृती',
    },
  },
];
