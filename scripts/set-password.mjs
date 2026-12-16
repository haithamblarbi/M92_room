// توليد بصمات الأرقام السرية. الأرقام نفسها لا تُحفظ في أي ملف.
//   node scripts/set-password.mjs                         ← يولّد رقمين عشوائيين ويطبعهما مرة واحدة
//   node scripts/set-password.mjs "رقم-الموقع" "رقم-التحكم"  ← يستخدم رقمين تختارهما (8 خانات على الأقل)
import { pbkdf2Sync, randomBytes, randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { normalizePassword } from '../src/auth-normalize.js';

const ITERATIONS = 600000, ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
const group = () => Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('');
const [site = `m92-${group()}-${group()}-${group()}`, admin = `ctl-${group()}-${group()}-${group()}`] = process.argv.slice(2);
const a = normalizePassword(site), b = normalizePassword(admin);
if (a.length < 8 || b.length < 8) throw new Error('كل رقم سري يجب أن يكون 8 خانات على الأقل');
if (a === b) throw new Error('يجب أن يختلف الرقمان');
const entry = password => { const salt = randomBytes(16); return { salt: salt.toString('hex'), hash: pbkdf2Sync(password, salt, ITERATIONS, 32, 'sha256').toString('hex') }; };
const config = { iterations: ITERATIONS, site: entry(a), admin: entry(b) };
writeFileSync(new URL('../src/auth-config.js', import.meta.url), `// ملف مُولَّد بواسطة scripts/set-password.mjs — بصمات فقط، بلا أرقام سرية\nexport const AUTH = ${JSON.stringify(config, null, 2)};\n`);
console.log(`رقم الموقع:       ${site}\nرقم لوحة التحكم:  ${admin}`);
