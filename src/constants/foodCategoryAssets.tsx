import React from 'react';
import { FoodCategorySvg } from '@/components/illustrations/FoodCategorySvgs';
import type { FoodTypeId } from '@/types/profile';

export const FOOD_CATEGORY_ASSET_MAP: Record<
  FoodTypeId,
  (size?: number) => React.ReactNode
> = {
  fresh_vegetables: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'fresh_vegetables', size }),
  cut_fruits: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'cut_fruits', size }),
  milk_dairy: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'milk_dairy', size }),
  meat: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'meat', size }),
  chicken: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'chicken', size }),
  fish_seafood: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'fish_seafood', size }),
  eggs: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'eggs', size }),
  fried_food: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'fried_food', size }),
  cooked_rice: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'cooked_rice', size }),
  chutneys_sauces: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'chutneys_sauces', size }),
  bakery_products: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'bakery_products', size }),
  sweets: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'sweets', size }),
  beverages: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'beverages', size }),
  ice_drinks: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'ice_drinks', size }),
  packaged_foods: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'packaged_foods', size }),
  other: (size = 44) =>
    React.createElement(FoodCategorySvg, { foodId: 'other', size }),
};

export function renderFoodCategoryAsset(
  foodId: FoodTypeId | string,
  size = 44
): React.ReactNode {
  const renderer =
    FOOD_CATEGORY_ASSET_MAP[foodId as FoodTypeId] ?? FOOD_CATEGORY_ASSET_MAP.other;
  return renderer(size);
}
