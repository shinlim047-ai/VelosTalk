//velostalk/lib/languages.ts
export type Lang = { code: string; name: string; native: string };

export const LANGUAGES: Lang[] = [
  { code: 'en', name: 'English', native: 'English' },
  { code: 'zh-Hans', name: 'Chinese (Simplified)', native: 'Chinese (Simplified)' },
  { code: 'zh-Hant', name: 'Chinese (Traditional)', native: 'Chinese (Traditional)' },
];