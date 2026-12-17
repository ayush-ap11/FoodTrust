import type { BusinessCategoryId } from '@/types/profile';
import type { BusinessCategoryMeta } from './categories';

export const CATEGORY_SEARCH_ALIASES: Record<BusinessCategoryId, readonly string[]> = {
  street_food_vendor: [
    'street food',
    'stall',
    'thela',
    'cart',
    'chaat',
    'snacks',
    'स्ट्रीट फूड',
    'ठेला',
    'चाट',
    'गाडी',
  ],
  pani_puri_chaat: [
    'pani puri',
    'panipuri',
    'golgappa',
    'puchka',
    'bhel',
    'sev puri',
    'ragda',
    'chaat',
    'पानीपुरी',
    'पाणीपुरी',
    'गोलगप्पा',
    'भेल',
  ],
  tea_coffee_stall: [
    'tea',
    'chai',
    'coffee',
    'tapri',
    'kulhad',
    'चाय',
    'चहा',
    'कॉफी',
    'टपरी',
  ],
  juice_fruit_centre: [
    'juice',
    'fruit',
    'shake',
    'smoothie',
    'sugarcane',
    'ras',
    'जूस',
    'रस',
    'फल',
    'ज्यूस',
    'फळ',
  ],
  vada_pav_snacks: [
    'vada pav',
    'vadapav',
    'samosa',
    'bhajiya',
    'pakoda',
    'poha',
    'misal',
    'snacks',
    'वड़ा पाव',
    'वडापाव',
    'समोसा',
    'भजी',
    'नाश्ता',
  ],
  restaurant: [
    'restaurant',
    'hotel',
    'dining',
    'thali',
    'meals',
    'udupi',
    'रेस्तरां',
    'होटल',
    'रेस्टॉरंट',
    'थाली',
  ],
  dhaba: ['dhaba', 'highway', 'tandoor', 'roti', 'naan', 'ढाबा', 'तंदूर'],
  bakery: [
    'bakery',
    'cake',
    'bread',
    'pastry',
    'biscuit',
    'toast',
    'puffs',
    'बेकरी',
    'केक',
    'पाव',
  ],
  sweet_shop: [
    'sweet',
    'mithai',
    'halwai',
    'laddoo',
    'jalebi',
    'barfi',
    'pedha',
    'मिठाई',
    'हलवाई',
    'जलेबी',
    'लाडू',
  ],
  dairy_products: [
    'dairy',
    'milk',
    'paneer',
    'curd',
    'dahi',
    'lassi',
    'ghee',
    'डेयरी',
    'दूध',
    'पनीर',
    'दही',
    'दुग्धजन्य',
  ],
  tiffin_service: [
    'tiffin',
    'dabba',
    'mess',
    'lunchbox',
    'meal box',
    'टिफिन',
    'डब्बा',
    'मेस',
  ],
  cloud_kitchen: [
    'cloud kitchen',
    'delivery kitchen',
    'online',
    'zomato',
    'swiggy',
    'क्लाउड किचन',
  ],
  home_kitchen: [
    'home kitchen',
    'homemade',
    'ghar',
    'home food',
    'होम किचन',
    'घरगुती',
    'घर का खाना',
  ],
  food_truck: ['food truck', 'van', 'mobile kitchen', 'फूड ट्रक', 'वैन'],
  catering_service: [
    'catering',
    'events',
    'wedding',
    'party',
    'buffet',
    'कैटरिंग',
    'केटरिंग',
  ],
  canteen: ['canteen', 'cafeteria', 'office', 'college', 'school', 'कैंटीन', 'कँटीन'],
  other: ['other', 'custom', 'अन्य', 'इतर'],
};

export function normalizeSearchText(raw: string): string {
  return raw.normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function filterBusinessCategories(
  categories: readonly BusinessCategoryMeta[],
  query: string,
  localizedLabels: Record<BusinessCategoryId, string>
): BusinessCategoryMeta[] {
  const q = normalizeSearchText(query);
  if (!q) return [...categories];

  return categories.filter((meta) => {
    const label = normalizeSearchText(localizedLabels[meta.id] ?? '');
    if (label.includes(q)) return true;

    const aliases = CATEGORY_SEARCH_ALIASES[meta.id] ?? [];
    return aliases.some((alias) => normalizeSearchText(alias).includes(q));
  });
}
