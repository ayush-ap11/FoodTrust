-- B10.1 Split Seed Part 00: Exam Configuration & Topics
-- Bank Version: 2026.1.0-b101 | Topics: 13
-- Prerequisites: 01_exam_question_bank.sql
-- Idempotent: safe to re-run.

begin;
set local search_path = pg_catalog, public, ft_exam_private;

-- 1. Exam Configuration
insert into public.ft_exam_configs (
  config_version, bank_version, questions_per_exam, duration_minutes,
  general_question_count, context_specific_question_count,
  options_per_question, correct_answers_per_question,
  negative_marking_enabled, shuffle_questions, shuffle_options,
  supported_languages, active
) values (
  '1.0.0', '2026.1.0-b101', 25, 20,
  15, 10,
  4, 1,
  false, true, true,
  array['en','hi','mr']::text[], true
)
on conflict (config_version) do update set
  bank_version = excluded.bank_version,
  updated_at = now();

-- 2. Exam Topics
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('personal_hygiene', 15, 'Personal Hygiene', 'व्यक्तिगत स्वच्छता', 'वैयक्तिक स्वच्छता') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('water_ice_safety', 15, 'Water and Ice Safety', 'पानी और बर्फ की सुरक्षा', 'पाणी आणि बर्फाची सुरक्षितता') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('food_prep_handling', 25, 'Food Preparation and Handling', 'भोजन तैयार करना और संभालना', 'अन्न तयार करणे आणि हाताळणी') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('food_storage_refrigeration', 25, 'Food Storage and Refrigeration', 'भोजन भंडारण और प्रशीतन', 'अन्न साठवणूक आणि शीतकरण') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('cross_contamination', 20, 'Cross-Contamination', 'क्रॉस-संदूषण से बचाव', 'परस्पर दूषित होण्यापासून बचाव') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('utensils_equipment', 15, 'Utensils and Equipment', 'बर्तन और उपकरण', 'भांडी आणि उपकरणे') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('cooking_frying_oil', 15, 'Cooking and Frying Oil', 'खाना पकाने और तलने का तेल', 'स्वयंपाक आणि तळण्याचे तेल') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('cleaning_sanitation', 15, 'Cleaning and Sanitation', 'सफाई और स्वच्छता', 'स्वच्छता आणि निर्जंतुकीकरण') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('waste_pest_management', 10, 'Waste and Pest Management', 'कचरा और कीट प्रबंधन', 'कचरा आणि कीटक व्यवस्थापन') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('food_spoilage_leftovers', 20, 'Food Spoilage and Leftovers', 'भोजन खराब होना और बचा हुआ भोजन', 'अन्न खराब होणे आणि उरलेले अन्न') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('packaging_sourcing', 10, 'Packaging and Ingredient Sourcing', 'पैकेजिंग और सामग्री खरीद', 'पॅकेजिंग आणि साहित्य खरेदी') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('allergens', 5, 'Allergens', 'एलर्जी कारक तत्व', 'ॲलर्जी घटक') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;
insert into public.ft_exam_topics (id, target_question_count, title_en, title_hi, title_mr) values ('fssai_awareness', 10, 'FSSAI Awareness', 'FSSAI जागरूकता', 'FSSAI जनजागृती') on conflict (id) do update set target_question_count = excluded.target_question_count, title_en = excluded.title_en, title_hi = excluded.title_hi, title_mr = excluded.title_mr;

commit;
