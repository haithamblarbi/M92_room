/* لوحة المتصدرين: قراءة وترتيب ودمج، وقائمة المحظورين */
import { readValidatedStorage } from './storage.js';
import { clean } from './text.js';

export const boardKey = id => `m92_game_leaders_${id}`;
export const BANNED_KEY = 'm92_banned';
export const nameKey = name => clean(name).toLowerCase();

export const readBoard = id => readValidatedStorage(boardKey(id), {}, 'leaderboard');
export const readBanned = () => readValidatedStorage(BANNED_KEY, [], 'string-array');
export const isBanned = (name, banned = readBanned()) => { const key = nameKey(name); return banned.some(b => nameKey(b) === key); };

/** ترتيب تنازلي دون المحظورين: [[name, score], …] */
export const rankBoard = (board, banned = []) => {
  const blocked = new Set(banned.map(nameKey));
  return Object.entries(board).filter(([name]) => !blocked.has(nameKey(name))).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
};
export const mergeBoards = boards => boards.reduce((total, board) => { for (const [name, score] of Object.entries(board)) total[name] = (total[name] || 0) + Number(score); return total; }, Object.create(null));
export const validScore = value => Math.max(0, Math.min(1_000_000, Math.round(Number(value) || 0)));
