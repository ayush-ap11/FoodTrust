import { BusinessCategoryId, FoodTypeId } from '@/types/profile';

export interface BusinessCategoryMeta {
  id: BusinessCategoryId;
  iconName:
    | 'Store'
    | 'Soup'
    | 'Coffee'
    | 'Citrus'
    | 'Sandwich'
    | 'UtensilsCrossed'
    | 'Flame'
    | 'Croissant'
    | 'Cookie'
    | 'Milk'
    | 'Package'
    | 'Cloud'
    | 'Home'
    | 'Truck'
    | 'ChefHat'
    | 'Building2'
    | 'PlusCircle';
  suggestedFoodTypes: FoodTypeId[];
}

export const BUSINESS_CATEGORIES: BusinessCategoryMeta[] = [
  {
    id: 'street_food_vendor',
    iconName: 'Store',
    suggestedFoodTypes: ['fried_food', 'chutneys_sauces', 'fresh_vegetables', 'beverages'],
  },
  {
    id: 'pani_puri_chaat',
    iconName: 'Soup',
    suggestedFoodTypes: ['chutneys_sauces', 'fresh_vegetables', 'fried_food', 'ice_drinks'],
  },
  {
    id: 'tea_coffee_stall',
    iconName: 'Coffee',
    suggestedFoodTypes: ['beverages', 'milk_dairy', 'bakery_products', 'fried_food'],
  },
  {
    id: 'juice_fruit_centre',
    iconName: 'Citrus',
    suggestedFoodTypes: ['cut_fruits', 'beverages', 'ice_drinks', 'milk_dairy'],
  },
  {
    id: 'vada_pav_snacks',
    iconName: 'Sandwich',
    suggestedFoodTypes: ['fried_food', 'chutneys_sauces', 'bakery_products', 'beverages'],
  },
  {
    id: 'restaurant',
    iconName: 'UtensilsCrossed',
    suggestedFoodTypes: [
      'cooked_rice',
      'fresh_vegetables',
      'chicken',
      'chutneys_sauces',
      'beverages',
    ],
  },
  {
    id: 'dhaba',
    iconName: 'Flame',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'milk_dairy', 'chicken', 'fried_food'],
  },
  {
    id: 'bakery',
    iconName: 'Croissant',
    suggestedFoodTypes: ['bakery_products', 'eggs', 'milk_dairy', 'sweets'],
  },
  {
    id: 'sweet_shop',
    iconName: 'Cookie',
    suggestedFoodTypes: ['sweets', 'milk_dairy', 'fried_food', 'packaged_foods'],
  },
  {
    id: 'dairy_products',
    iconName: 'Milk',
    suggestedFoodTypes: ['milk_dairy', 'sweets', 'beverages', 'packaged_foods'],
  },
  {
    id: 'tiffin_service',
    iconName: 'Package',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'chutneys_sauces', 'milk_dairy'],
  },
  {
    id: 'cloud_kitchen',
    iconName: 'Cloud',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'chicken', 'fried_food', 'beverages'],
  },
  {
    id: 'home_kitchen',
    iconName: 'Home',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'sweets', 'bakery_products'],
  },
  {
    id: 'food_truck',
    iconName: 'Truck',
    suggestedFoodTypes: ['fried_food', 'beverages', 'chutneys_sauces', 'chicken'],
  },
  {
    id: 'catering_service',
    iconName: 'ChefHat',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'sweets', 'chutneys_sauces', 'beverages'],
  },
  {
    id: 'canteen',
    iconName: 'Building2',
    suggestedFoodTypes: ['cooked_rice', 'fresh_vegetables', 'beverages', 'fried_food', 'packaged_foods'],
  },
  {
    id: 'other',
    iconName: 'PlusCircle',
    suggestedFoodTypes: [],
  },
];
