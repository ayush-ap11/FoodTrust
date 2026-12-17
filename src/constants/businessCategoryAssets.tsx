import React from 'react';
import { BusinessCategorySvg } from '@/components/illustrations/BusinessCategorySvgs';
import type { BusinessCategoryId } from '@/types/profile';

export const BUSINESS_CATEGORY_ASSET_MAP: Record<
  BusinessCategoryId,
  (size?: number) => React.ReactNode
> = {
  street_food_vendor: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'street_food_vendor', size }),
  pani_puri_chaat: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'pani_puri_chaat', size }),
  tea_coffee_stall: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'tea_coffee_stall', size }),
  juice_fruit_centre: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'juice_fruit_centre', size }),
  vada_pav_snacks: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'vada_pav_snacks', size }),
  restaurant: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'restaurant', size }),
  dhaba: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'dhaba', size }),
  bakery: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'bakery', size }),
  sweet_shop: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'sweet_shop', size }),
  dairy_products: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'dairy_products', size }),
  tiffin_service: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'tiffin_service', size }),
  cloud_kitchen: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'cloud_kitchen', size }),
  home_kitchen: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'home_kitchen', size }),
  food_truck: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'food_truck', size }),
  catering_service: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'catering_service', size }),
  canteen: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'canteen', size }),
  other: (size = 72) =>
    React.createElement(BusinessCategorySvg, { categoryId: 'other', size }),
};

export function renderBusinessCategoryAsset(
  categoryId: BusinessCategoryId | string,
  size = 72
): React.ReactNode {
  const renderer =
    BUSINESS_CATEGORY_ASSET_MAP[categoryId as BusinessCategoryId] ??
    BUSINESS_CATEGORY_ASSET_MAP.other;
  return renderer(size);
}
