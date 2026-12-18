import type { PhotoEvidence, PremisesAssessmentRecord } from '../../../types/premises';
import type {
  ImprovementRecommendation,
  QuestionAnswer,
  QuestionDefinition,
  RecommendationGroup,
} from '../types/assessment';

export const RISK_OPTIONS_BY_QUESTION: Record<
  string,
  { group: RecommendationGroup; badOptions: string[] }
> = {
  UE_04_DAMAGED_UTENSILS: { group: 'needs_attention', badOptions: ['yes'] },
  UE_05_CLEANING_METHOD: {
    group: 'needs_attention',
    badOptions: ['plain_water_only', 'ash_or_sand'],
  },
  UE_06_CLEANING_FREQUENCY: {
    group: 'recommended_improvement',
    badOptions: ['occasionally', 'never'],
  },
  UE_07_SEPARATE_TOOLS: { group: 'needs_attention', badOptions: ['no'] },
  UE_08_UTENSIL_STORAGE: {
    group: 'recommended_improvement',
    badOptions: ['on_floor_or_mat'],
  },
  WI_02_WATER_TREATMENT: { group: 'needs_attention', badOptions: ['no_treatment'] },
  WI_04_VEG_WASH_WATER: {
    group: 'recommended_improvement',
    badOptions: ['stored_bucket_water'],
  },
  WI_05_WATER_STORAGE: {
    group: 'needs_attention',
    badOptions: ['open_bucket_or_drum'],
  },
  WI_06_TANK_CLEANING_FREQ: {
    group: 'recommended_improvement',
    badOptions: ['occasionally', 'never'],
  },
  WI_07_EDIBLE_ICE_SOURCE: {
    group: 'needs_attention',
    badOptions: ['local_ice_block_vendor'],
  },
  FP_01_WASH_VEGETABLES: {
    group: 'needs_attention',
    badOptions: ['wipe_with_cloth', 'do_not_wash'],
  },
  FP_02_CUT_ONIONS_STORAGE: {
    group: 'needs_attention',
    badOptions: ['open_room_temp'],
  },
  FP_03_CUT_LEMONS_STORAGE: {
    group: 'recommended_improvement',
    badOptions: ['open_room_temp'],
  },
  FP_04_CHUTNEY_STORAGE: {
    group: 'needs_attention',
    badOptions: ['open_vessel'],
  },
  FP_05_MILK_DAIRY_STORAGE: {
    group: 'needs_attention',
    badOptions: ['room_temp_open'],
  },
  FP_06_RAW_COOKED_SEPARATION: { group: 'needs_attention', badOptions: ['no'] },
  FP_07_REFRIGERATION_PRACTICE: {
    group: 'needs_attention',
    badOptions: ['no_cold_storage'],
  },
  FP_08_TEMPERATURE_CHECK: {
    group: 'recommended_improvement',
    badOptions: ['no'],
  },
  FP_09_UNSOLD_FOOD: {
    group: 'needs_attention',
    badOptions: ['keep_unrefrigerated_next_day'],
  },
  FP_10_EXPIRY_CONDITION_CHECK: {
    group: 'recommended_improvement',
    badOptions: ['occasionally', 'never'],
  },
  PH_01_WASH_BEFORE_PREP: { group: 'needs_attention', badOptions: ['no'] },
  PH_02_SOAP_AVAILABILITY: { group: 'needs_attention', badOptions: ['no'] },
  PH_03_AFTER_HANDLING_CASH: {
    group: 'needs_attention',
    badOptions: ['wipe_on_cloth', 'handle_food_directly'],
  },
  PH_04_AFTER_TOILET: {
    group: 'needs_attention',
    badOptions: ['water_only', 'occasionally'],
  },
  PH_05_CLEAN_CLOTHING: { group: 'recommended_improvement', badOptions: ['no'] },
  PH_06_HAIR_RESTRAINT: { group: 'recommended_improvement', badOptions: ['no'] },
  PH_07_CUTS_AND_WOUNDS: {
    group: 'needs_attention',
    badOptions: ['cloth_bandage', 'continue_uncovered'],
  },
  PH_08_ILLNESS_MANAGEMENT: {
    group: 'needs_attention',
    badOptions: ['work_as_usual'],
  },
  OI_02_SUPPLIER_TRACEABILITY: {
    group: 'recommended_improvement',
    badOptions: ['no'],
  },
  OI_03_INGREDIENT_EXPIRY_CHECK: { group: 'needs_attention', badOptions: ['no'] },
  OI_04_DRY_INGREDIENT_STORAGE: {
    group: 'recommended_improvement',
    badOptions: ['sacks_on_floor', 'open_containers'],
  },
  OI_05_FRYING_OIL_REUSE: {
    group: 'needs_attention',
    badOptions: ['top_up_repeatedly'],
  },
  OI_06_USED_OIL_DISPOSAL: {
    group: 'recommended_improvement',
    badOptions: ['pour_into_drain', 'reuse_until_finished'],
  },
  CW_01_SURFACE_CLEANING_FREQ: {
    group: 'needs_attention',
    badOptions: ['occasionally', 'never'],
  },
  CW_03_SEPARATE_CLOTHS: { group: 'recommended_improvement', badOptions: ['no'] },
  CW_04_CHEMICAL_STORAGE: {
    group: 'needs_attention',
    badOptions: ['near_food_containers'],
  },
  CW_05_COVERED_WASTE_BINS: { group: 'needs_attention', badOptions: ['no'] },
  CW_06_WASTE_DISPOSAL_FREQ: {
    group: 'recommended_improvement',
    badOptions: ['every_few_days'],
  },
  CW_07_WASTEWATER_DISPOSAL: {
    group: 'recommended_improvement',
    badOptions: ['open_street_drain'],
  },
  CW_08_DUST_PROTECTION: {
    group: 'needs_attention',
    badOptions: ['open_to_air'],
  },
  PC_01_FLIES_INSECTS: {
    group: 'needs_attention',
    badOptions: ['often_present'],
  },
  PC_02_RODENT_COCKROACH: {
    group: 'needs_attention',
    badOptions: ['occasional_signs', 'frequent_signs'],
  },
  PC_03_EXPOSED_FOOD_PROTECTION: { group: 'needs_attention', badOptions: ['no'] },
  CS_01_INGREDIENT_AWARENESS: {
    group: 'recommended_improvement',
    badOptions: ['no'],
  },
  CS_02_ALLERGEN_COMMUNICATION: {
    group: 'recommended_improvement',
    badOptions: ['no_process', 'not_sure_about_allergens'],
  },
  CS_03_ALLERGEN_CROSS_CONTACT: {
    group: 'recommended_improvement',
    badOptions: ['no'],
  },
  CS_04_ILLNESS_COMPLAINTS: {
    group: 'needs_attention',
    badOptions: ['refund_and_ignore', 'never_had_plan'],
  },
  BS_01_PANI_WATER_PREP: {
    group: 'needs_attention',
    badOptions: ['regular_tap_water'],
  },
  BS_02_POTATO_FILLING_STORAGE: {
    group: 'needs_attention',
    badOptions: ['open_bowl'],
  },
  BS_03_PANI_SERVING_HAND: {
    group: 'needs_attention',
    badOptions: ['bare_hands'],
  },
  BS_04_TEA_MILK_BOILING: {
    group: 'needs_attention',
    badOptions: ['left_open_ambient'],
  },
  BS_06_JUICE_FRUIT_SORTING: { group: 'needs_attention', badOptions: ['no'] },
  BS_07_JUICER_CLEANING: {
    group: 'needs_attention',
    badOptions: ['occasionally', 'never'],
  },
  BS_08_RAW_MEAT_CHILLING: {
    group: 'needs_attention',
    badOptions: ['ambient_not_chilled'],
  },
  BS_11_CREAM_PASTRY_STORAGE: {
    group: 'needs_attention',
    badOptions: ['open_counter'],
  },
  BS_12_EGG_HANDLING: {
    group: 'recommended_improvement',
    badOptions: ['same_surface_as_rte'],
  },
  BS_13_DAIRY_SWEETS_DISPLAY: {
    group: 'needs_attention',
    badOptions: ['open_tray'],
  },
  BS_14_FOOD_TRANSPORT_BOXES: {
    group: 'needs_attention',
    badOptions: ['open_or_plastic_bags'],
  },
  BS_15_DELIVERY_PACKAGING_QUALITY: {
    group: 'recommended_improvement',
    badOptions: ['no'],
  },
  BS_16_EXTERNAL_PREP_HYGIENE: {
    group: 'needs_attention',
    badOptions: ['no'],
  },
};

export function generateRecommendations(params: {
  applicableQuestions: QuestionDefinition[];
  answers: Record<string, QuestionAnswer>;
  premisesAssessment?: PremisesAssessmentRecord | null;
  photos?: PhotoEvidence[];
}): ImprovementRecommendation[] {
  const { applicableQuestions, answers, premisesAssessment, photos = [] } = params;
  const seenRecIds = new Set<string>();
  const results: ImprovementRecommendation[] = [];

  for (const q of applicableQuestions) {
    const ans = answers[q.id];
    if (!ans || ans.selectedOptionIds.length === 0) continue;

    const linkedPhoto = photos.find((p) =>
      q.relatedPhotoCategories.includes(p.category)
    );

    const recId = q.recommendationId ?? `REC_${q.id}`;
    const rule = RISK_OPTIONS_BY_QUESTION[q.id];
    const hasRiskAnswer = rule
      ? ans.selectedOptionIds.some((id) => rule.badOptions.includes(id))
      : false;

    if (hasRiskAnswer && rule && !seenRecIds.has(recId)) {
      seenRecIds.add(recId);
      results.push({
        id: recId,
        group: rule.group,
        questionId: q.id,
        relatedPhotoCategories: q.relatedPhotoCategories,
        linkedPhotoId: linkedPhoto?.id ?? null,
        regulatorySource: q.regulatorySource,
      });
      continue;
    }

    // If user answered "unsure" on a medium/high risk question, flag for further info
    if (
      ans.selectedOptionIds.includes('unsure') &&
      q.riskLevel !== 'low' &&
      !seenRecIds.has(recId)
    ) {
      seenRecIds.add(recId);
      results.push({
        id: recId,
        group: 'further_info_required',
        questionId: q.id,
        relatedPhotoCategories: q.relatedPhotoCategories,
        linkedPhotoId: linkedPhoto?.id ?? null,
        regulatorySource: q.regulatorySource,
      });
    }
  }

  // Also surface reported unavailable facilities from Module 04 without inventing compliance
  if (premisesAssessment) {
    for (const req of Object.values(premisesAssessment.requirements)) {
      if (req.status === 'facility_unavailable') {
        const recId = `REC_FACILITY_${req.requirementId}`;
        if (!seenRecIds.has(recId)) {
          seenRecIds.add(recId);
          results.push({
            id: recId,
            group: 'further_info_required',
            questionId: req.requirementId,
            relatedPhotoCategories: [req.requirementId],
            linkedPhotoId: null,
            regulatorySource: 'FSSAI_SCHEDULE_4',
          });
        }
      }
    }
  }

  return results;
}
