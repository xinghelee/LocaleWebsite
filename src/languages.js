export const LANGUAGES = [
  'zh-CN', 'zh-TW', 'zh-HK',
  'en-US', 'en-GB',
  'ja', 'ko',
  'fr', 'de', 'es', 'es-419', 'pt-BR', 'pt-PT', 'it', 'nl',
  'ru', 'uk', 'pl', 'cs', 'hu', 'ro', 'el', 'tr',
  'sv', 'da', 'nb', 'fi',
  'ar', 'he', 'hi', 'th', 'vi', 'id', 'ms',
];

export function acceptLanguage(tag) {
  const base = tag.split('-')[0];
  return base === tag ? tag : `${tag},${base};q=0.9`;
}

export function navigatorLanguages(tag) {
  const base = tag.split('-')[0];
  return base === tag ? [tag] : [tag, base];
}
