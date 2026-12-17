import { selectExamQuestions } from './selectionEngine.mjs';

const CATEGORY_SCENARIOS = [
  { id: 'street_food_vendor', foods: ['fried_food', 'chutneys_sauces'], practices: ['preparesOnSite', 'usesFryingOil'], dietaryId: 'veg' },
  { id: 'pani_puri_chaat', foods: ['chutneys_sauces', 'fresh_vegetables', 'ice_drinks'], practices: ['preparesOnSite', 'preparesFreshChutneys', 'usesIce'], dietaryId: 'veg' },
  { id: 'tea_coffee_stall', foods: ['beverages', 'milk_dairy'], practices: ['preparesOnSite'], dietaryId: 'veg' },
  { id: 'juice_fruit_centre', foods: ['cut_fruits', 'beverages', 'ice_drinks'], practices: ['preparesOnSite', 'usesIce'], dietaryId: 'veg' },
  { id: 'vada_pav_snacks', foods: ['fried_food', 'chutneys_sauces', 'bakery_products'], practices: ['preparesOnSite', 'usesFryingOil'], dietaryId: 'veg' },
  { id: 'restaurant', foods: ['cooked_rice', 'fresh_vegetables', 'chicken', 'milk_dairy'], practices: ['preparesOnSite', 'usesRefrigeration', 'handlesRawMeat'], dietaryId: 'both' },
  { id: 'dhaba', foods: ['cooked_rice', 'fresh_vegetables', 'chicken', 'fried_food'], practices: ['preparesOnSite', 'usesFryingOil', 'handlesRawMeat'], dietaryId: 'both' },
  { id: 'bakery', foods: ['bakery_products', 'eggs', 'milk_dairy', 'sweets'], practices: ['preparesOnSite', 'usesRefrigeration'], dietaryId: 'both' },
  { id: 'sweet_shop', foods: ['sweets', 'milk_dairy', 'fried_food'], practices: ['preparesOnSite', 'usesRefrigeration', 'usesFryingOil'], dietaryId: 'veg' },
  { id: 'dairy_products', foods: ['milk_dairy', 'sweets', 'beverages'], practices: ['preparesOnSite', 'usesRefrigeration'], dietaryId: 'veg' },
  { id: 'tiffin_service', foods: ['cooked_rice', 'fresh_vegetables', 'chutneys_sauces'], practices: ['preparesOnSite', 'storesPreparedFood'], dietaryId: 'veg' },
  { id: 'cloud_kitchen', foods: ['cooked_rice', 'chicken', 'fried_food', 'beverages'], practices: ['preparesOnSite', 'usesRefrigeration', 'handlesRawMeat'], dietaryId: 'non_veg' },
  { id: 'home_kitchen', foods: ['cooked_rice', 'fresh_vegetables', 'sweets'], practices: ['preparesOnSite', 'storesPreparedFood'], dietaryId: 'veg' },
  { id: 'food_truck', foods: ['fried_food', 'beverages', 'chutneys_sauces'], practices: ['preparesOnSite', 'usesFryingOil'], dietaryId: 'both' },
  { id: 'catering_service', foods: ['cooked_rice', 'fresh_vegetables', 'sweets', 'chutneys_sauces'], practices: ['preparesOnSite', 'storesPreparedFood'], dietaryId: 'both' },
  { id: 'canteen', foods: ['cooked_rice', 'fresh_vegetables', 'beverages', 'fried_food'], practices: ['preparesOnSite', 'storesPreparedFood'], dietaryId: 'both' },
  { id: 'other', foods: ['other', 'packaged_foods'], practices: ['preparesOnSite'], dietaryId: 'veg' },
];

export function runSimulations(runsPerCategory = 100) {
  const summary = {
    totalSimulations: 0,
    failedGenerations: 0,
    categories: {},
  };

  for (const cat of CATEGORY_SCENARIOS) {
    let failed = 0;
    let totalUniqueSum = 0;
    let generalSum = 0;
    let contextualSum = 0;
    let easySum = 0;
    let mediumSum = 0;
    let advSum = 0;
    let fallbackExams = 0;
    let repeatSum = 0;
    const topicsSeen = new Set();
    let recentCodes = [];

    for (let i = 0; i < runsPerCategory; i += 1) {
      summary.totalSimulations += 1;
      const res = selectExamQuestions({
        context: {
          businessCategoryIds: [cat.id],
          foodTypeIds: cat.foods,
          practiceTags: cat.practices,
          dietaryId: cat.dietaryId,
        },
        executionMode: 'DEVELOPMENT',
        recentQuestionCodes: recentCodes,
      });

      if (!res.ok) {
        failed += 1;
        summary.failedGenerations += 1;
        continue;
      }

      const uniqueInExam = new Set(res.questions.map((q) => q.questionCode));
      totalUniqueSum += uniqueInExam.size;
      const gen = res.diagnostics.bucketCounts.GENERAL;
      generalSum += gen;
      contextualSum += res.questions.length - gen;
      easySum += res.diagnostics.difficultyCounts.easy;
      mediumSum += res.diagnostics.difficultyCounts.medium;
      advSum += res.diagnostics.difficultyCounts.advanced;
      if (res.diagnostics.fallbackEvents.length > 0) fallbackExams += 1;
      repeatSum += res.diagnostics.repeatCount;
      for (const q of res.questions) topicsSeen.add(q.topicId);
      recentCodes = res.questions.map((q) => q.questionCode);
    }

    const okRuns = runsPerCategory - failed;
    summary.categories[cat.id] = {
      runs: runsPerCategory,
      failed,
      avgUniqueQuestions: okRuns ? +(totalUniqueSum / okRuns).toFixed(2) : 0,
      avgGeneral: okRuns ? +(generalSum / okRuns).toFixed(2) : 0,
      avgContextual: okRuns ? +(contextualSum / okRuns).toFixed(2) : 0,
      avgDifficulty: okRuns
        ? {
            easy: +(easySum / okRuns).toFixed(2),
            medium: +(mediumSum / okRuns).toFixed(2),
            advanced: +(advSum / okRuns).toFixed(2),
          }
        : null,
      distinctTopicsCovered: topicsSeen.size,
      fallbackExams,
      avgRepeatsFromPrevAttempt: okRuns ? +(repeatSum / okRuns).toFixed(2) : 0,
    };
  }

  return summary;
}

if (process.argv[1]?.endsWith('simulateExams.mjs')) {
  const report = runSimulations(100);
  console.log(JSON.stringify(report, null, 2));
}
