import { LanguageCode } from '@/types/profile';
import { en } from './en';
import { hi } from './hi';
import { mr } from './mr';
import type { Translations } from './types';

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en,
  hi,
  mr,
};

export const SUPPORTED_LANGUAGES: { code: LanguageCode; nativeLabel: string }[] = [
  { code: 'en', nativeLabel: 'English' },
  { code: 'hi', nativeLabel: 'हिन्दी' },
  { code: 'mr', nativeLabel: 'मराठी' },
];

export function formatMessage(
  template: string,
  params: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in params ? String(params[key]) : `{${key}}`
  );
}
