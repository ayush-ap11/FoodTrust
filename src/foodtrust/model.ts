export const demoPhone = '9000000000';
export const demoCode = '123456';
export const fields = ['owner','shop','food','city','pin'] as const;
export type Field = typeof fields[number];
export type Profile = Record<Field,string>;
export const blank:Profile = {owner:'',shop:'',food:'',city:'',pin:''};
export function valid(key:Field, raw:string) {
  const v = raw.trim();
  if (key === 'pin') return /^[1-9][0-9]{5}$/.test(v);
  return v.length > 0 && v.length <= 64 && /\p{L}/u.test(v);
}
export function isProfile(value:unknown): value is Profile {
  if (!value || typeof value !== 'object') return false;
  const p = value as Profile;
  return fields.every(k => typeof p[k] === 'string' && valid(k,p[k]));
}
