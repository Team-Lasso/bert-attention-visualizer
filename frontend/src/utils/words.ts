export const MAX_WORDS = 30;

export const countWords = (text: string): number => text.trim().split(/\s+/).filter(Boolean).length;

/** Keeps the first MAX_WORDS words, leaving shorter text untouched */
export const limitWords = (text: string): string =>
  countWords(text) <= MAX_WORDS
    ? text
    : text.match(new RegExp(`^\\s*(?:\\S+\\s+){${MAX_WORDS - 1}}\\S+`))?.[0] ?? text;
