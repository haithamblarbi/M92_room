// يولّد قيم البوابة محليًا: GATE_PASSWORD="رقمك" node scripts/gate-hash.mjs
// الرقم يُقرأ من متغير البيئة فقط ولا يُكتب في أي ملف. انسخ الناتج إلى Variables في Cloudflare Pages.
import { randomBytes } from 'node:crypto';
import { pbkdf2 } from '../functions/_lib/gate.js';
const pw = process.env.GATE_PASSWORD;
if (!pw || pw.length < 12) { console.error('ضع GATE_PASSWORD (12 حرفًا فأكثر)'); process.exit(1); }
const salt = randomBytes(16).toString('hex');
console.log(`GATE_SALT=${salt}\nGATE_HASH=${await pbkdf2(pw, salt)}\nGATE_SECRET=${randomBytes(32).toString('hex')}`);
