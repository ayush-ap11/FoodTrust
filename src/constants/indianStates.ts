export interface IndianStateOption {
  code: string;
  name: string;
  type: 'state' | 'ut';
}

export const INDIAN_STATES_AND_UTS: IndianStateOption[] = [
  { code: 'AN', name: 'Andaman and Nicobar Islands', type: 'ut' },
  { code: 'AP', name: 'Andhra Pradesh', type: 'state' },
  { code: 'AR', name: 'Arunachal Pradesh', type: 'state' },
  { code: 'AS', name: 'Assam', type: 'state' },
  { code: 'BR', name: 'Bihar', type: 'state' },
  { code: 'CH', name: 'Chandigarh', type: 'ut' },
  { code: 'CG', name: 'Chhattisgarh', type: 'state' },
  { code: 'DN', name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'ut' },
  { code: 'DL', name: 'Delhi', type: 'ut' },
  { code: 'GA', name: 'Goa', type: 'state' },
  { code: 'GJ', name: 'Gujarat', type: 'state' },
  { code: 'HR', name: 'Haryana', type: 'state' },
  { code: 'HP', name: 'Himachal Pradesh', type: 'state' },
  { code: 'JK', name: 'Jammu and Kashmir', type: 'ut' },
  { code: 'JH', name: 'Jharkhand', type: 'state' },
  { code: 'KA', name: 'Karnataka', type: 'state' },
  { code: 'KL', name: 'Kerala', type: 'state' },
  { code: 'LA', name: 'Ladakh', type: 'ut' },
  { code: 'LD', name: 'Lakshadweep', type: 'ut' },
  { code: 'MP', name: 'Madhya Pradesh', type: 'state' },
  { code: 'MH', name: 'Maharashtra', type: 'state' },
  { code: 'MN', name: 'Manipur', type: 'state' },
  { code: 'ML', name: 'Meghalaya', type: 'state' },
  { code: 'MZ', name: 'Mizoram', type: 'state' },
  { code: 'NL', name: 'Nagaland', type: 'state' },
  { code: 'OD', name: 'Odisha', type: 'state' },
  { code: 'PY', name: 'Puducherry', type: 'ut' },
  { code: 'PB', name: 'Punjab', type: 'state' },
  { code: 'RJ', name: 'Rajasthan', type: 'state' },
  { code: 'SK', name: 'Sikkim', type: 'state' },
  { code: 'TN', name: 'Tamil Nadu', type: 'state' },
  { code: 'TS', name: 'Telangana', type: 'state' },
  { code: 'TR', name: 'Tripura', type: 'state' },
  { code: 'UP', name: 'Uttar Pradesh', type: 'state' },
  { code: 'UK', name: 'Uttarakhand', type: 'state' },
  { code: 'WB', name: 'West Bengal', type: 'state' },
];

const STATE_ALIASES: Record<string, string[]> = {
  DL: ['delhi', 'new delhi', 'दिल्ली', 'नई दिल्ली'],
  MH: ['maharashtra', 'bombay', 'mumbai', 'pune', 'महाराष्ट्र'],
  KA: ['karnataka', 'bangalore', 'bengaluru', 'कर्नाटक'],
  TN: ['tamil nadu', 'madras', 'chennai', 'तमिलनाडु', 'तमिळनाडू'],
  UP: ['uttar pradesh', 'उत्तर प्रदेश'],
  GJ: ['gujarat', 'गुजरात', 'गुजराथ'],
  RJ: ['rajasthan', 'राजस्थान'],
  WB: ['west bengal', 'calcutta', 'kolkata', 'पश्चिम बंगाल'],
  OD: ['odisha', 'orissa', 'ओडिशा'],
  PY: ['puducherry', 'pondicherry', 'पुडुचेरी'],
  TS: ['telangana', 'hyderabad', 'तेलंगाना'],
  AP: ['andhra pradesh', 'आंध्र प्रदेश'],
  KL: ['kerala', 'केरल', 'केरळ'],
  PB: ['punjab', 'पंजाब'],
  HR: ['haryana', 'हरियाणा'],
  MP: ['madhya pradesh', 'मध्य प्रदेश'],
  BR: ['bihar', 'बिहार'],
  GA: ['goa', 'गोवा'],
};

export function searchIndianStates(query: string): IndianStateOption[] {
  const q = query.normalize('NFC').trim().toLowerCase();
  if (!q) return INDIAN_STATES_AND_UTS;
  return INDIAN_STATES_AND_UTS.filter((item) => {
    if (item.name.toLowerCase().includes(q) || item.code.toLowerCase() === q) {
      return true;
    }
    const aliases = STATE_ALIASES[item.code] ?? [];
    return aliases.some((a) => a.toLowerCase().includes(q));
  });
}
