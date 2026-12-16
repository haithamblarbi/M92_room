import { readValidatedStorage } from './storage.js';
import { DECODE_WORDS, WB_ROUNDS } from './content.js';
import { checkDecodeWord, checkWordRound } from './content-rules.js';

export const DECODE_KEY = 'm92_decode_words', WORDS_KEY = 'm92_word_rounds';
const list = key => readValidatedStorage(key, null, 'array') || [];

export function loadDecodeWords() {
  const saved = list(DECODE_KEY).filter(w => typeof w === 'string' && !checkDecodeWord(w).error);
  return saved.length ? saved : [...DECODE_WORDS];
}
export function loadWordRounds() {
  const saved = list(WORDS_KEY).filter(r => Array.isArray(r?.letters) && Array.isArray(r.words) && !checkWordRound(r.letters.join(' '), r.words.join('،')).error);
  return saved.length ? saved : WB_ROUNDS.map(r => ({ letters: [...r.letters], words: [...r.words] }));
}
