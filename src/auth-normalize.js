import { westernDigits } from './text.js';

/** توحيد ما يكتبه المستخدم: بلا مسافات طرفية، أرقام لاتينية، حروف صغيرة */
export const normalizePassword = value => westernDigits(String(value ?? '')).trim().toLowerCase();
