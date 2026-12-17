import type {
  ExamCandidateResponse,
  ExamDevScenarioId,
  ExamNavigationMode,
  ExamSessionPayload,
  ExamSessionQuestionItem,
} from '../../types/exam';
import type { LanguageCode } from '../../types/profile';

interface SyntheticQuestionEntry {
  code: string;
  topicId: ExamSessionQuestionItem['topicId'];
  prompts: Record<LanguageCode, string>;
  options: Record<LanguageCode, [string, string, string, string]>;
}

// Purely synthetic UI-testing questions — NO real answer keys or protected bank imports.
const SYNTHETIC_POOL: SyntheticQuestionEntry[] = [
  {
    code: 'SYN-01',
    topicId: 'personal_hygiene',
    prompts: {
      en: 'Before handling ready-to-eat chaat after collecting cash from a customer, what is the safest step?',
      hi: 'ग्राहक से पैसे लेने के बाद तैयार चाट छूने से पहले सबसे सुरक्षित कदम क्या है?',
      mr: 'ग्राहकाकडून पैसे घेतल्यानंतर तयार चाट हाताळण्यापूर्वी सर्वात सुरक्षित पाऊल कोणते?',
    },
    options: {
      en: ['Wash hands with soap and potable water', 'Wipe hands on apron', 'Rinse fingers in plain bucket', 'Use dry tissue only'],
      hi: ['साबुन और साफ पानी से हाथ धोएं', 'एप्रन से हाथ पोंछें', 'बाल्टी के पानी में उंगलियाँ डुबोएं', 'सिर्फ सूखे टिश्यू से पोंछें'],
      mr: ['साबण आणि स्वच्छ पाण्याने हात धुवावेत', 'ॲप्रनला हात पुसावेत', 'बादलीतील पाण्यात बोटे बुडवावीत', 'फक्त कोरड्या टिश्यूने पुसावेत'],
    },
  },
  {
    code: 'SYN-02',
    topicId: 'water_ice_safety',
    prompts: {
      en: 'Which water source is required for preparing pani puri water, chutneys, and ice cubes?',
      hi: 'पानी पूरी का पानी, चटनी और बर्फ बनाने के लिए किस पानी का उपयोग आवश्यक है?',
      mr: 'पाणीपुरीचे पाणी, चटणी आणि बर्फ बनवण्यासाठी कोणते पाणी वापरणे आवश्यक आहे?',
    },
    options: {
      en: ['Potable (safe drinking) water', 'Any borewell water without testing', 'Stagnant barrel water', 'Cooling-ice meltwater'],
      hi: ['पीने योग्य सुरक्षित (पोटेबल) पानी', 'बिना जांच का बोरवेल पानी', 'रुके ड्रम का पानी', 'पिघली हुई बर्फ का पानी'],
      mr: ['पिण्यायोग्य सुरक्षित पाणी', 'तपासणीशिवाय बोअरवेलचे पाणी', 'साचलेल्या ड्रमचे पाणी', 'वितळलेल्या बर्फाचे पाणी'],
    },
  },
  {
    code: 'SYN-03',
    topicId: 'cooking_frying_oil',
    prompts: {
      en: 'Why should freshly fried samosas or pakoras never be drained on old newspapers?',
      hi: 'ताज़े तले समोसे या पकौड़े पुराने अख़बार पर रखकर तेल क्यों नहीं सुखाना चाहिए?',
      mr: 'ताजे तळलेले समोसे किंवा भजी जुन्या वर्तमानपत्रावर ठेवून तेल का टिपू नये?',
    },
    options: {
      en: ['Printing ink chemicals and microbes can transfer into hot oily food', 'Newspapers cool snacks too quickly', 'Newspapers make food too crisp', 'Newspapers absorb too little oil'],
      hi: ['स्याही के रसायन और कीटाणु गरम तेल वाले खाने में जा सकते हैं', 'अख़बार नाश्ते को जल्दी ठंडा करते हैं', 'अख़बार से खाना ज़्यादा कुरकुरा होता है', 'अख़बार कम तेल सोखता है'],
      mr: ['शाईतील रसायने व जंतू गरम तेलकट अन्नात उतरू शकतात', 'वर्तमानपत्रामुळे पदार्थ लवकर थंड होतात', 'वर्तमानपत्रामुळे पदार्थ जास्त कुरकुरीत होतात', 'वर्तमानपत्र कमी तेल शोषते'],
    },
  },
  {
    code: 'SYN-04',
    topicId: 'food_storage_refrigeration',
    prompts: {
      en: 'Where should sealed raw chicken containers be stored inside a refrigerator holding cooked sweets?',
      hi: 'पकी मिठाई वाले फ्रिज के अंदर कच्चे चिकन के बंद डिब्बे कहाँ रखने चाहिए?',
      mr: 'शिजलेली मिठाई असलेल्या फ्रिजमध्ये कच्च्या चिकनचे बंद डबे कुठे ठेवावेत?',
    },
    options: {
      en: ['On the bottom shelf below all ready-to-eat foods', 'On the top shelf above sweets', 'Inside the door rack above milk', 'Uncovered next to paneer'],
      hi: ['तैयार खाने से नीचे सबसे निचले शेल्फ पर', 'मिठाई के ऊपर सबसे ऊपरी शेल्फ पर', 'दरवाज़े में दूध के ऊपर', 'पनीर के पास बिना ढके'],
      mr: ['तयार अन्नाच्या खाली सर्वात खालच्या कप्प्यावर', 'मिठाईच्या वर सर्वात वरच्या कप्प्यावर', 'दरवाज्याच्या रॅकमध्ये दुधाच्या वर', 'पनीरशेजारी न झाकता'],
    },
  },
  {
    code: 'SYN-05',
    topicId: 'food_spoilage_leftovers',
    prompts: {
      en: 'When you are uncertain whether a leftover perishable curry is still safe to serve, what should you do?',
      hi: 'जब संदेह हो कि बची हुई सब्ज़ी परोसने के लिए सुरक्षित है या नहीं, तो क्या करना चाहिए?',
      mr: 'उरलेली नाशवंत भाजी वाढण्यास सुरक्षित आहे की नाही याबाबत शंका असल्यास काय करावे?',
    },
    options: {
      en: ['Discard it safely—never risk customer health', 'Boil briefly and serve anyway', 'Add extra spices and lemon', 'Mix with fresh morning curry'],
      hi: ['इसे सुरक्षित रूप से फेंक दें—ग्राहक की सेहत का जोखिम न लें', 'हल्का उबालकर परोस दें', 'अतिरिक्त मसाला और नींबू मिलाएं', 'ताज़ी सुबह की सब्ज़ी में मिला दें'],
      mr: ['ती सुरक्षितपणे टाकून द्यावी—ग्राहकाच्या आरोग्याशी खेळू नये', 'थोडी उकळून वाढावी', 'जास्त मसाला आणि लिंबू टाकावे', 'सकाळच्या ताज्या भाजीत मिसळावी'],
    },
  },
  {
    code: 'SYN-06',
    topicId: 'cross_contamination',
    prompts: {
      en: 'This is a long-text multilingual wrap verification question. A busy food business prepares vegetarian paneer tikka, fresh onion-coriander salad, and raw marinated chicken during evening rush hour on a compact stainless-steel counter. Which sequence best prevents cross-contamination between raw poultry and ready-to-eat salad items when space is limited?',
      hi: 'यह एक लंबे पाठ वाली बहुभाषी परीक्षण प्रश्न है। एक व्यस्त खाद्य व्यवसाय शाम की भीड़ में एक छोटी स्टेनलेस-स्टील मेज़ पर शाकाहारी पनीर टिक्का, ताज़ा प्याज़-धनिया सलाद और कच्चा मैरिनेटेड चिकन तैयार करता है। सीमित जगह में कच्चे चिकन और तैयार सलाद के बीच क्रॉस-संदूषण रोकने का सबसे अच्छा क्रम कौन-सा है?',
      mr: 'हा एक लांब मजकुराचा बहुभाषिक चाचणी प्रश्न आहे. एक गजबजलेला अन्न व्यवसाय संध्याकाळच्या गर्दीत लहान स्टेनलेस-स्टील टेबलावर पनीर टिक्का, ताजी कांदा-कोथिंबीर कोशिंबीर आणि कच्चे मॅरिनेटेड चिकन तयार करतो. जागा मर्यादित असताना कच्चे चिकन आणि तयार कोशिंबीर यांच्यातील परस्पर दूषितीकरण टाळण्यासाठी कोणता क्रम सर्वोत्तम आहे?',
    },
    options: {
      en: [
        'Prepare ready-to-eat salad first on a sanitized surface, store it covered, then handle raw chicken and wash/sanitize all tools afterwards',
        'Chop raw chicken first and wipe the cutting board with a dry kitchen cloth before slicing onions and coriander',
        'Use the same tongs for raw chicken and grilled paneer so fewer utensils need washing during rush hour',
        'Place raw chicken trays above the salad bowls inside the chiller to save shelf space',
      ],
      hi: [
        'पहले साफ-सैनिटाइज़ मेज़ पर तैयार सलाद काटकर ढककर रखें, फिर कच्चा चिकन संभालें और बाद में सभी बर्तन व मेज़ अच्छी तरह धोकर सैनिटाइज़ करें',
        'पहले कच्चा चिकन काटें और प्याज़-धनिया काटने से पहले कटिंग बोर्ड को सूखे कपड़े से पोंछ लें',
        'भीड़ में बर्तन बचाने के लिए कच्चे चिकन और ग्रिल्ड पनीर के लिए एक ही चिमटे का इस्तेमाल करें',
        'फ्रिज में जगह बचाने के लिए कच्चे चिकन की ट्रे सलाद के कटोरे के ऊपर रखें',
      ],
      mr: [
        'आधी स्वच्छ निर्जंतुक टेबलावर तयार कोशिंबीर कापून झाकून ठेवावी, नंतर कच्चे चिकन हाताळावे आणि शेवटी सर्व साधने व टेबल स्वच्छ धुवून निर्जंतुक करावे',
        'आधी कच्चे चिकन कापावे आणि कांदे-कोथिंबीर कापण्यापूर्वी बोर्ड कोरड्या फडक्याने पुसून घ्यावा',
        'गर्दीत भांडी वाचवण्यासाठी कच्चे चिकन आणि ग्रिल्ड पनीरसाठी एकच चिमटा वापरावा',
        'फ्रिजमध्ये जागा वाचवण्यासाठी कच्च्या चिकनचा ट्रे कोशिंबिरीच्या वाडग्यावर ठेवावा',
      ],
    },
  },
];

export function buildSyntheticDevSession(params: {
  scenarioId: ExamDevScenarioId;
  language: LanguageCode;
  businessId?: string;
  ownerId?: string;
}): {
  payload: ExamSessionPayload;
  initialResponses: Record<string, ExamCandidateResponse>;
  initialIndex: number;
  initialNavigationMode: ExamNavigationMode;
  questionDurationSeconds: number;
  simulateOffline: boolean;
} {
  const nowMs = Date.now();
  let totalQuestions = 25;
  let durationSeconds = 20 * 60;
  let questionDurationSeconds = 60;
  let simulateOffline = false;
  let useLongFirst = false;

  if (params.scenarioId === 'B_QUICK_5') {
    totalQuestions = 5;
    durationSeconds = 2 * 60;
  } else if (params.scenarioId === 'C_EXPIRY_30S') {
    totalQuestions = 5;
    durationSeconds = 30;
  } else if (params.scenarioId === 'D_RESUME') {
    totalQuestions = 5;
    durationSeconds = 10 * 60;
  } else if (params.scenarioId === 'E_OFFLINE_RECOVERY') {
    totalQuestions = 5;
    durationSeconds = 5 * 60;
    simulateOffline = true;
  } else if (params.scenarioId === 'F_LONG_TEXT') {
    totalQuestions = 5;
    durationSeconds = 5 * 60;
    useLongFirst = true;
  } else if (params.scenarioId === 'G_PENDING_REVIEW') {
    totalQuestions = 25;
    durationSeconds = 20 * 60;
  } else if (params.scenarioId === 'H_LAST_PENDING') {
    totalQuestions = 25;
    durationSeconds = 20 * 60;
  } else if (params.scenarioId === 'I_QUESTION_TIMEOUT') {
    totalQuestions = 5;
    durationSeconds = 90;
    questionDurationSeconds = 10;
  } else if (params.scenarioId === 'J_MIXED_REVIEW') {
    totalQuestions = 10;
    durationSeconds = 10 * 60;
  } else if (params.scenarioId === 'K_RAPID_INTERACTION') {
    totalQuestions = 5;
    durationSeconds = 5 * 60;
  } else if (
    params.scenarioId === 'M_EXCELLENT_96' ||
    params.scenarioId === 'N_GOOD_80' ||
    params.scenarioId === 'O_QUALIFIED_60' ||
    params.scenarioId === 'P_NEEDS_IMPROVEMENT_40' ||
    params.scenarioId === 'Q_ALL_UNANSWERED_0' ||
    params.scenarioId === 'R_PERFECT_100'
  ) {
    totalQuestions = 25;
    durationSeconds = 20 * 60;
  } else if (
    params.scenarioId === 'S_QUESTION_TIMEOUT_EVAL' ||
    params.scenarioId === 'T_EVALUATION_FAILURE' ||
    params.scenarioId === 'U_LIVE_PRACTICE_5' ||
    params.scenarioId === 'V_CAMERA_MONITORING' ||
    params.scenarioId === 'W_MICROPHONE_MONITORING' ||
    params.scenarioId === 'X_APP_SWITCH' ||
    params.scenarioId === 'Y_SCREENSHOT_PROTECTION' ||
    params.scenarioId === 'Z_MONITORING_RECOVERY' ||
    params.scenarioId.startsWith('FD')
  ) {
    totalQuestions = params.scenarioId === 'FD10_LONG_RUNNING_MONITORING' ? 15 : 5;
    durationSeconds = params.scenarioId === 'FD10_LONG_RUNNING_MONITORING' ? 15 * 60 : 5 * 60;
  }

  const sessionId = `dev_preview_${params.scenarioId.toLowerCase()}`;
  const expiresAt = new Date(nowMs + durationSeconds * 1000).toISOString();

  const questions: ExamSessionQuestionItem[] = Array.from(
    { length: totalQuestions },
    (_, idx) => {
      const poolItem = useLongFirst && idx === 0
        ? SYNTHETIC_POOL[5]
        : SYNTHETIC_POOL[idx % 5];
      const sqId = `${sessionId}_q_${idx + 1}`;
      const optList = poolItem.options[params.language];
      return {
        sessionQuestionId: sqId,
        orderIndex: idx + 1,
        questionCode: `${poolItem.code}-${idx + 1}`,
        topicId: poolItem.topicId,
        difficulty: 'easy',
        questionStyle: 'scenario',
        criticalSafetyTopic: idx === 0,
        prompt: poolItem.prompts[params.language],
        options: optList.map((text, optIdx) => ({
          sessionOptionId: `${sqId}_so_${optIdx}`,
          optionId: `${poolItem.code.toLowerCase()}_opt_${optIdx}`,
          displayOrder: optIdx + 1,
          text,
        })),
      };
    }
  );

  const initialResponses: Record<string, ExamCandidateResponse> = {};
  let initialIndex = 0;
  let initialNavigationMode: ExamNavigationMode = 'normal';

  if (params.scenarioId === 'D_RESUME') {
    initialResponses[questions[0].sessionQuestionId] = {
      sessionQuestionId: questions[0].sessionQuestionId,
      selectedOptionId: questions[0].options[0].optionId,
      markedForReview: false,
      revision: 1,
      syncStatus: 'saved_locally',
      updatedAt: new Date(nowMs - 60_000).toISOString(),
    };
    initialResponses[questions[1].sessionQuestionId] = {
      sessionQuestionId: questions[1].sessionQuestionId,
      selectedOptionId: null,
      markedForReview: true,
      revision: 1,
      syncStatus: 'saved_locally',
      updatedAt: new Date(nowMs - 30_000).toISOString(),
    };
    initialIndex = 2;
  } else if (params.scenarioId === 'G_PENDING_REVIEW') {
    // 25 Q: 20 answered unmarked; Q3(idx 2), Q6(idx 5), Q12(idx 11) marked; Q10(idx 9), Q15(idx 14) unanswered
    questions.forEach((q, idx) => {
      const qNum = idx + 1;
      const isMarked = qNum === 3 || qNum === 6 || qNum === 12;
      const isUnanswered = qNum === 10 || qNum === 15;
      if (isUnanswered) return;
      initialResponses[q.sessionQuestionId] = {
        sessionQuestionId: q.sessionQuestionId,
        selectedOptionId: q.options[0].optionId,
        markedForReview: isMarked,
        revision: 1,
        syncStatus: 'saved_locally',
        updatedAt: new Date(nowMs - 30_000).toISOString(),
      };
    });
    initialIndex = 2; // Q3
    initialNavigationMode = 'pending_review';
  } else if (params.scenarioId === 'H_LAST_PENDING') {
    // All answered & unmarked except Q15 (idx 14)
    questions.forEach((q, idx) => {
      if (idx + 1 === 15) return;
      initialResponses[q.sessionQuestionId] = {
        sessionQuestionId: q.sessionQuestionId,
        selectedOptionId: q.options[0].optionId,
        markedForReview: false,
        revision: 1,
        syncStatus: 'saved_locally',
        updatedAt: new Date(nowMs - 30_000).toISOString(),
      };
    });
    initialIndex = 14; // Q15
    initialNavigationMode = 'pending_review';
  } else if (params.scenarioId === 'J_MIXED_REVIEW') {
    // Q1 answered+marked, Q2 unanswered+marked, Q3 unanswered, Q4 timedOut+locked, Q5..10 answered
    questions.forEach((q, idx) => {
      if (idx === 0) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: true,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
        };
      } else if (idx === 1) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: null,
          markedForReview: true,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
        };
      } else if (idx === 2) {
        // Unanswered
      } else if (idx === 3) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: null,
          markedForReview: false,
          revision: 1,
          syncStatus: 'expired',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
          timeSpentSeconds: 60,
          timedOut: true,
          locked: true,
        };
      } else {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
        };
      }
    });
    initialIndex = 0;
    initialNavigationMode = 'pending_review';
  } else if (
    params.scenarioId === 'M_EXCELLENT_96' ||
    params.scenarioId === 'N_GOOD_80' ||
    params.scenarioId === 'O_QUALIFIED_60' ||
    params.scenarioId === 'P_NEEDS_IMPROVEMENT_40' ||
    params.scenarioId === 'Q_ALL_UNANSWERED_0' ||
    params.scenarioId === 'R_PERFECT_100'
  ) {
    const countsByScenario: Record<string, { correct: number; incorrect: number }> = {
      M_EXCELLENT_96: { correct: 24, incorrect: 1 },
      N_GOOD_80: { correct: 20, incorrect: 3 },
      O_QUALIFIED_60: { correct: 15, incorrect: 10 },
      P_NEEDS_IMPROVEMENT_40: { correct: 10, incorrect: 10 },
      Q_ALL_UNANSWERED_0: { correct: 0, incorrect: 0 },
      R_PERFECT_100: { correct: 25, incorrect: 0 },
    };
    const target = countsByScenario[params.scenarioId];
    questions.forEach((q, idx) => {
      if (idx < target.correct) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
        };
      } else if (idx < target.correct + target.incorrect) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[1].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 30_000).toISOString(),
        };
      }
    });
  } else if (params.scenarioId === 'S_QUESTION_TIMEOUT_EVAL') {
    // Q1 answered+timedOut, Q2 unanswered+timedOut, Q3 answered+marked+timedOut, Q4 correct, Q5 incorrect
    questions.forEach((q, idx) => {
      if (idx === 0) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 20_000).toISOString(),
          timeSpentSeconds: 60,
          timedOut: true,
          locked: true,
        };
      } else if (idx === 1) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: null,
          markedForReview: false,
          revision: 1,
          syncStatus: 'expired',
          updatedAt: new Date(nowMs - 20_000).toISOString(),
          timeSpentSeconds: 60,
          timedOut: true,
          locked: true,
        };
      } else if (idx === 2) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: true,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 20_000).toISOString(),
          timeSpentSeconds: 60,
          timedOut: true,
          locked: true,
        };
      } else if (idx === 3) {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[0].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 10_000).toISOString(),
        };
      } else {
        initialResponses[q.sessionQuestionId] = {
          sessionQuestionId: q.sessionQuestionId,
          selectedOptionId: q.options[1].optionId,
          markedForReview: false,
          revision: 1,
          syncStatus: 'saved_locally',
          updatedAt: new Date(nowMs - 10_000).toISOString(),
        };
      }
    });
  } else if (params.scenarioId === 'T_EVALUATION_FAILURE') {
    questions.forEach((q, idx) => {
      initialResponses[q.sessionQuestionId] = {
        sessionQuestionId: q.sessionQuestionId,
        selectedOptionId: idx < 4 ? q.options[0].optionId : q.options[1].optionId,
        markedForReview: false,
        revision: 1,
        syncStatus: 'saved_locally',
        updatedAt: new Date(nowMs - 10_000).toISOString(),
      };
    });
  }

  return {
    payload: {
      session: {
        id: sessionId,
        ownerId: params.ownerId ?? 'dev_owner',
        businessId: params.businessId ?? 'dev_business',
        assessmentId: null,
        bankVersion: 'dev-synthetic-b104',
        configurationVersion: '1.0.0',
        language: params.language,
        status: 'IN_PROGRESS',
        executionMode: 'DEVELOPMENT',
        isPracticeOnly: true,
        totalQuestions,
        durationSeconds,
        readiness: {
          readinessStatus: 'READY',
          backgroundPlainWhite: true,
          singleCandidatePresent: true,
          lightingAdequate: true,
          faceVisible: true,
          cameraPermitted: true,
          microphonePermitted: true,
          consentAccepted: true,
          monitoringDisclosed: true,
          integrityEventsCount: 0,
        },
        createdAt: new Date(nowMs - 5_000).toISOString(),
        startedAt: new Date(nowMs).toISOString(),
        expiresAt,
        submittedAt: null,
        updatedAt: new Date(nowMs).toISOString(),
      },
      questions,
    },
    initialResponses,
    initialIndex,
    initialNavigationMode,
    questionDurationSeconds,
    simulateOffline,
  };
}

export function getSyntheticPromptAndOptions(
  questionCode: string,
  language: LanguageCode
): { prompt: string; optionTexts: string[] } | null {
  const baseCode = questionCode.replace(/-\d+$/, '');
  const found = SYNTHETIC_POOL.find((q) => q.code === baseCode);
  if (!found) return null;
  return {
    prompt: found.prompts[language],
    optionTexts: found.options[language],
  };
}

/**
 * Returns synthetic-only answer keys for local UI preview / testing scenarios.
 * Never contains real B10.1 question bank keys.
 */
export function getSyntheticAnswerKeys(
  questions: ExamSessionQuestionItem[]
): Record<string, string> {
  const keys: Record<string, string> = {};
  for (const q of questions) {
    const baseCode = q.questionCode.replace(/-\d+$/, '').toLowerCase();
    keys[q.questionCode] = `${baseCode}_opt_0`;
  }
  return keys;
}
