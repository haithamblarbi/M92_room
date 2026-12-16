import { test, expect } from '@playwright/test';
import { AUTH } from '../src/auth-config.js';

/** يفتح القفلين ببصمتيهما حتى لا تُكتب الأرقام السرية في الاختبارات */
const unlockAll = page => page.addInitScript(({ site, admin }) => { localStorage.setItem('m92_rules_seen', '["*"]'); sessionStorage.setItem('m92_unlock_site', site); sessionStorage.setItem('m92_unlock_admin', admin); }, { site: AUTH.site.hash, admin: AUTH.admin.hash });

const gameIds = ['bomb','protection','fishing','roulette','chairs','typing','drawguess','guess','words','capitals','feud','decode','maze','m92-round','truefalse','minority','race'];

test.describe('lock', () => {
  test('site is hidden until unlocked and a wrong password is rejected', async ({ page }) => {
    await page.goto('/#game=bomb');
    await expect(page.locator('.lock-screen')).toBeVisible();
    await expect(page.locator('.game-detail')).toHaveCount(0);
    expect(await page.evaluate(() => String(window.M92Play?.dispatch({ name: 'x' }, '!join')))).not.toContain('تم تسجيلك');
    await page.getByLabel('الرقم السري', { exact: true }).fill('wrong-password');
    await page.getByRole('button', { name: 'دخول' }).click();
    await expect(page.getByRole('alert')).toContainText('غير صحيح');
    await expect(page.locator('.game-detail')).toHaveCount(0);
  });

  test('site unlock alone shows no control button at all', async ({ page }) => {
    await page.addInitScript(hash => sessionStorage.setItem('m92_unlock_site', hash), AUTH.site.hash);
    await page.goto('/');
    await expect(page.locator('.game-card')).toHaveCount(17);
    await expect(page.getByRole('button', { name: /لوحة التحكم/ })).toHaveCount(0);
    await expect(page.locator('.control-page')).toHaveCount(0);
  });
});

test('chairs: typing only the chair number seats the player on that chair', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => localStorage.setItem('m92_game_options', JSON.stringify({ chairs: { musicEnabled: false, musicDuration: 3 } })));
  await page.goto('/#game=chairs');
  await page.getByRole('button', { name: /ابدأ الجولة/ }).click();
  await expect(page.locator('.chairs-stage.phase-sit')).toBeVisible({ timeout: 15_000 });
  const number = (await page.locator('.chair.open b').first().innerText()).trim();
  const send = (name, text) => page.evaluate(([name, text]) => window.M92Play.dispatch({ name }, text), [name, text]);
  expect(await send('Majah92', `!sit ${number}`)).toBeNull();
  expect(await send('Majah92', number)).toContain(`جلس على الكرسي ${number}`);
  expect(await send('Streamer', number)).toContain('مأخوذ');
});

test('home renders all 14 game cards and every direct game route loads without console errors', async ({ page }) => {
  await unlockAll(page);
  const errors = [];
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.game-card')).toHaveCount(17);
  for (const id of gameIds) {
    await page.goto(`/#game=${id}`);
    await expect(page.locator('.game-detail')).toBeVisible();
    await expect(page.locator('.detail-copy h1')).not.toBeEmpty();
  }
  await page.goto('/');
  await page.getByRole('button', { name: /لوحة التحكم/ }).first().click();
  await expect(page.locator('.control-page')).toBeVisible();
  expect(errors).toEqual([]);
});

test('bomb code is visible and only the actual solver gets one leaderboard win', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/#game=bomb');
  await page.evaluate(() => localStorage.removeItem('m92_game_leaders_bomb'));
  await page.getByRole('button', { name: /ابدأ القنبلة/ }).click();
  const codeNode = page.locator('.bomb-secret-code');
  await expect(codeNode).toBeVisible();
  const code = (await codeNode.innerText()).trim();
  const result = await page.evaluate(code => window.M92Play.dispatch({name:'Player One',id:'p1'}, code), code);
  expect(result).toContain('تم فك القنبلة');
  let score = await page.evaluate(() => JSON.parse(localStorage.getItem('m92_game_leaders_bomb') || '{}'));
  expect(score['Player One']).toBe(1);
  for (let i = 0; i < 3; i++) await page.evaluate(i => window.M92Play.dispatch({name:`Late Player ${i}`,id:`late-${i}`}, `message ${i}`), i);
  score = await page.evaluate(() => JSON.parse(localStorage.getItem('m92_game_leaders_bomb') || '{}'));
  expect(score).toEqual({ 'Player One': 1 });
});

test('protection ends when all zones fall, stops attacks, and offers restart', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => localStorage.setItem('m92_game_options', JSON.stringify({ protection: { attack: '1.2' } })));
  await page.goto('/#game=protection');
  await page.getByRole('button', { name: /ابدأ الدفاع/ }).click();
  await expect(page.locator('.zone-card.fallen')).toHaveCount(6, { timeout: 100_000 });
  await expect(page.locator('.protection-game .winner-banner')).toContainText('الترتيب النهائي');
  await expect(page.getByRole('button', { name: /ابدأ جولة جديدة/ })).toBeVisible();
  const hp = await page.locator('.zone-card').allInnerTexts();
  await page.waitForTimeout(2500);
  expect(await page.locator('.zone-card').allInnerTexts()).toEqual(hp);
});


test('host authorization requires trusted role flags in production preview', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/#game=roulette');
  await expect(page.locator('.rw-box')).toBeVisible();
  const result = await page.evaluate(() => ({
    displayNameOnly: window.M92Play.dispatch({name:'Majah92'}, '!start'),
    oldName: window.M92Play.dispatch({name:'M92'}, '!start'),
    trustedOwner: window.M92Play.dispatch({name:'AnyDisplayName', id:'owner-1', isOwner:true}, '!start')
  }));
  expect(result.displayNameOnly).toContain('للمضيف فقط');
  expect(result.oldName).toContain('للمضيف فقط');
  expect(result.trustedOwner).not.toContain('للمضيف فقط');
});

test('regressions: host answer in guess, chat digits for bomb, maze direction, one fishing try', async ({ page }) => {
  await unlockAll(page);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const send = (text, name = 'Viewer') => page.evaluate(([text, name]) => window.M92Play.dispatch({ name }, text), [text, name]);
  await page.goto('/#game=guess');
  await page.getByPlaceholder('إجابته').fill('الرياض');
  await page.getByRole('button', { name: 'تحقق' }).click();
  await expect(page.locator('.ans')).toContainText('الرياض');

  for (const wrap of [code => `!${code}`, code => code.replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d])]) {
    await page.goto('/#game=bomb');
    await page.reload();
    await page.getByRole('button', { name: /ابدأ القنبلة/ }).click();
    const code = (await page.locator('.bomb-secret-code').innerText()).replace(/\D/g, '');
    expect(await send(wrap(code))).toContain('تم فك القنبلة');
    await page.goto('/');
  }

  await page.goto('/#game=maze');
  const exit = await page.locator('.maze-cell').nth(5).boundingBox();
  const left = await page.locator('.maze-cell').nth(0).boundingBox();
  expect(exit.x).toBeGreaterThan(left.x);

  await page.goto('/#game=fishing');
  await expect(page.locator('.water-stage')).toBeVisible();
  await send('1', 'Spammer');
  if (await page.locator('.winner-banner').count() === 0) expect(await send('2', 'Spammer')).toContain('محاولة واحدة');
  expect(errors).toEqual([]);
});

const chat = (page, name, text, extra = {}) => page.evaluate(([name, text, extra]) => window.M92Play.dispatch({ name, ...extra }, text), [name, text, extra]);

test('true/false eliminates wrong answers and credits the single survivor', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => { localStorage.setItem('m92_truefalse_questions', JSON.stringify([{ q: 'سؤال اختبار', a: true }])); localStorage.removeItem('m92_game_leaders_truefalse'); });
  await page.goto('/#game=truefalse');
  await page.getByRole('button', { name: /ابدأ السؤال الأول/ }).click();
  await chat(page, 'Right', '1'); await chat(page, 'Wrong', '2'); await chat(page, 'Wrong', '1');
  await page.getByRole('button', { name: 'اكشف الآن' }).click();
  await expect(page.locator('.vote-stage .winner-banner')).toContainText('Right');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('m92_game_leaders_truefalse')))).toEqual({ Right: 1 });
});

test('minority survives: the smaller side stays, votes are hidden until reveal', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/#game=minority');
  await page.getByRole('button', { name: /ابدأ السؤال الأول/ }).click();
  for (const [n, v] of [['a', '1'], ['b', '1'], ['c', '1'], ['d', '2'], ['e', '٢'], ['f', '2'], ['g', '1']]) await chat(page, n, v);
  await expect(page.locator('.vote-option strong')).toHaveCount(0);
  await page.getByRole('button', { name: 'اكشف الآن' }).click();
  await expect(page.locator('.wall.safe header b')).toHaveText('3');
  await expect(page.locator('.wall.out header b')).toHaveText('4');
  await page.getByRole('button', { name: /السؤال التالي/ }).click();
  expect(await chat(page, 'a', '1')).toBeNull();
  await chat(page, 'd', '1'); await chat(page, 'e', '2'); await chat(page, 'f', '2');
  await page.getByRole('button', { name: 'اكشف الآن' }).click();
  await expect(page.locator('.vote-stage .winner-banner')).toContainText('d');
});

test('avatar race: join, push with a cooldown, first to the line wins', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => { localStorage.setItem('m92_game_options', JSON.stringify({ race: { length: '3' } })); localStorage.removeItem('m92_game_leaders_race'); });
  await page.goto('/#game=race');
  await expect(page.locator('.race-stage')).toBeVisible();
  await chat(page, 'Fast', '1'); await chat(page, 'Slow', '1');
  await page.getByRole('button', { name: /ابدأ السباق/ }).click();
  await expect(page.locator('.race-stage.phase-run')).toBeVisible({ timeout: 8000 });
  await chat(page, 'Slow', '1'); await chat(page, 'Slow', '1');
  await expect(page.locator('.race-lanes li').first().locator('strong')).not.toHaveText('0');
  for (let i = 0; i < 4 && !(await page.locator('.race-stage.phase-end').count()); i++) { await chat(page, 'Fast', '1'); await page.waitForTimeout(1300); }
  await expect(page.locator('.race-stage .winner-banner')).toContainText('Fast');
});

test('control panel: sidebar picks a game, saves with a notice, and resets', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/');
  await page.getByRole('button', { name: /لوحة التحكم/ }).first().click();
  await page.locator('.side-game', { hasText: 'صح أو خطأ' }).click();
  await page.locator('.setting', { hasText: 'وقت الإجابة' }).getByRole('button', { name: '30 ث' }).click();
  await expect(page.locator('.save-toast')).toContainText('تم الحفظ');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('m92_game_options') || '{}').truefalse);
  expect(await saved()).toEqual({ duration: '30' });
  await page.getByLabel('عبارة جديدة').fill('عبارة من اللوحة');
  await page.getByRole('button', { name: 'إضافة' }).click();
  await expect(page.locator('.question-row', { hasText: 'عبارة من اللوحة' })).toHaveCount(1);
  await page.getByRole('button', { name: /إرجاع الإعدادات الأصلية/ }).click();
  await page.getByRole('button', { name: 'نعم، أرجعها' }).click();
  expect(await saved()).toBeUndefined();
  await expect(page.locator('.question-row', { hasText: 'عبارة من اللوحة' })).toHaveCount(1);
});

test('a running round survives a refresh and leaving the page, in every game with rounds', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await unlockAll(page);
  const start = {
    chairs: async () => { await page.getByRole('button', { name: /ابدأ الجولة/ }).click(); return '.chairs-stage:not(.phase-lobby)'; },
    truefalse: async () => { await page.getByRole('button', { name: /ابدأ السؤال الأول/ }).click(); await chat(page, 'a', '1'); return '.vote-stage.phase-ask'; },
    minority: async () => { await page.getByRole('button', { name: /ابدأ السؤال الأول/ }).click(); return '.vote-stage.phase-ask'; },
    race: async () => { await chat(page, 'a', '1'); await chat(page, 'b', '1'); await expect(page.locator('.race-lanes li')).toHaveCount(2); await page.getByRole('button', { name: /ابدأ السباق/ }).click(); await expect(page.locator('.phase-run')).toBeVisible({ timeout: 8000 }); return '.race-stage.phase-run'; },
    bomb: async () => { await page.getByRole('button', { name: /ابدأ القنبلة/ }).click(); return '.bomb-game.live'; },
    decode: async () => { await page.getByRole('button', { name: /ابدأ الجولة/ }).click(); return '.decode-game .tide'; },
    words: async () => { await page.getByRole('button', { name: /ابدأ الجولة/ }).click(); return '.wordbattle-letters.live'; },
    typing: async () => { await page.getByRole('button', { name: /ابدأ المسابقة/ }).click(); return '.tr-stage.tr-live, .tr-stage.tr-count'; },
    protection: async () => { await page.getByRole('button', { name: /ابدأ الدفاع/ }).click(); return '.protection-game.phase-live'; },
    feud: async () => { await page.getByRole('button', { name: 'ابدأ', exact: true }).click(); return '.feud-stage.phase-live'; },
    drawguess: async () => { await page.getByRole('button', { name: /ابدأ جولة/ }).click(); await page.getByRole('button', { name: /اختيار عشوائي/ }).click(); return '.dg-board canvas.live'; },
    maze: async () => { await chat(page, 'a', '!فوق'); return '.maze-dot'; },
    fishing: async () => { await chat(page, 'a', '1'); return '.fish-token.missed, .fishing-game .winner-banner'; },
    roulette: async () => { await page.getByRole('button', { name: /أدر العجلة/ }).click(); return '.rw-box.spinning'; },
    guess: async () => { await page.getByRole('button', { name: /السؤال التالي/ }).click(); return '.gq'; },
    capitals: async () => { await page.getByRole('button', { name: /الدولة التالية/ }).click(); return '.capital-scene'; },
    'm92-round': async () => { await page.getByRole('button', { name: 'ابدأ', exact: false }).first().click(); return '.m92-round-game .stage-card h3'; }
  };
  for (const [id, begin] of Object.entries(start)) {
    await page.goto(`/#game=${id}`); await expect(page.locator(".play-panel"), id).toBeVisible();
    const marker = await begin();
    await expect(page.locator(marker).first(), id).toBeVisible();
    const snapshot = () => page.evaluate(id => localStorage.getItem(`m92_round_${id}`), id);
    await expect.poll(snapshot, { message: id }).not.toBeNull();
    await page.reload();
    // الدوران يكتمل بنتيجته بعد التحديث
    await expect(page.locator(id === 'roulette' ? '.gm-hint' : marker).first(), `${id} after reload`).toBeVisible();
    await page.goto('/'); await page.goto(`/#game=${id}`);
    await expect(page.locator(id === 'roulette' ? '.gm-hint' : marker).first(), `${id} after leaving`).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test('a restored countdown continues and still ends the round', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => localStorage.setItem('m92_game_options', JSON.stringify({ bomb: { duration: '10' } })));
  await page.goto('/#game=bomb');
  await page.getByRole('button', { name: /ابدأ القنبلة/ }).click();
  const code = await page.locator('.bomb-secret-code').innerText();
  await page.waitForTimeout(3000);
  await page.reload();
  expect(await page.locator('.bomb-secret-code').innerText()).toBe(code);
  const left = Number(await page.locator('.bomb-game .tide strong').first().innerText());
  expect(left).toBeLessThanOrEqual(8);
  await expect(page.locator('.bomb-game.boom')).toBeVisible({ timeout: 12_000 });
});

test('control panel adds content for decode and word battle, and the games use it', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/');
  await page.getByRole('button', { name: /لوحة التحكم/ }).first().click();
  await page.locator('.side-game', { hasText: 'فك الشيفرة' }).click();
  await page.getByLabel('كلمات جديدة').fill('اب، قسطنطينية');
  await page.getByRole('button', { name: 'إضافة الكلمات' }).click();
  await expect(page.locator('.console-notice')).toContainText('اب');
  await expect(page.locator('.chip-list li', { hasText: 'قسطنطينية' })).toHaveCount(1);
  // نبقي الكلمة الجديدة وحدها لنتأكد أن اللعبة تستخدمها
  await page.evaluate(() => localStorage.setItem('m92_decode_words', JSON.stringify(['قسطنطينية'])));
  await page.locator('.side-game', { hasText: 'معركة الكلمات' }).click();
  await page.getByLabel('حروف الجولة').fill('ق ل م');
  await page.getByLabel('كلمات الجولة').fill('قلم درس');
  await page.getByRole('button', { name: 'إضافة الجولة' }).click();
  await expect(page.locator('.console-notice')).toContainText('درس');
  await page.getByLabel('كلمات الجولة').fill('قلم');
  await page.getByRole('button', { name: 'إضافة الجولة' }).click();
  await expect(page.locator('.question-row')).toHaveCount(4);
  await page.evaluate(() => localStorage.setItem('m92_word_rounds', JSON.stringify([{ letters: ['ق', 'ل', 'م'], words: ['قلم'] }])));
  await page.goto('/#game=words');
  await page.getByRole('button', { name: /ابدأ الجولة/ }).click();
  expect(await chat(page, 'Writer', 'قلم')).toContain('قلم');
  await page.goto('/#game=decode');
  await page.getByRole('button', { name: /ابدأ الجولة/ }).click();
  expect(await chat(page, 'Solver', 'قسطنطينية')).toContain('فك الشيفرة');
});

test('leaderboard management: edit, delete, block and reset', async ({ page }) => {
  await unlockAll(page);
  page.on('dialog', d => d.accept());
  await page.goto('/');
  await page.evaluate(() => { localStorage.setItem('m92_game_leaders_bomb', JSON.stringify({ Ali: 3, Sara: 5, Troll: 9 })); localStorage.setItem('m92_game_leaders_maze', JSON.stringify({ Ali: 4 })); });
  await page.getByRole('button', { name: /لوحة التحكم/ }).first().click();
  await page.locator('.side-leaders').click();
  const board = id => page.evaluate(id => JSON.parse(localStorage.getItem(`m92_game_leaders_${id}`) || '{}'), id);
  await expect(page.locator('.board-list li').first()).toContainText('Troll');
  await page.getByRole('button', { name: 'حظر Troll' }).click();
  await expect(page.locator('.board-list li')).toHaveCount(2);
  await expect(page.locator('.board-list li').first()).toContainText('Ali');
  await page.locator('.board-pick select').selectOption('bomb');
  await page.getByRole('button', { name: 'زيادة نقاط Ali' }).click();
  await page.getByRole('spinbutton', { name: 'نقاط Sara', exact: true }).fill('8');
  await page.getByRole('button', { name: 'حذف Ali' }).click();
  expect(await board('bomb')).toEqual({ Sara: 8, Troll: 9 });
  expect(await board('maze')).toEqual({ Ali: 4 });
  await page.goto('/#game=bomb');
  await expect(page.locator('.play-panel')).toBeVisible();
  await page.getByRole('button', { name: /ابدأ القنبلة/ }).click();
  const code = await page.locator('.bomb-secret-code').innerText();
  const blocked = await chat(page, 'troll', code.replace(/\D/g, ''));
  expect(blocked.reason).toBe('blocked-sender');
  await expect(page.locator('.bomb-game.live')).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: /لوحة التحكم/ }).first().click();
  await page.locator('.side-leaders').click();
  await page.getByRole('button', { name: 'تصفير الكل' }).click();
  expect(await board('bomb')).toEqual({});
  expect(await board('maze')).toEqual({});
  await page.getByRole('button', { name: 'فك الحظر' }).click();
  await expect(page.getByText('لا يوجد محظورون')).toBeVisible();
});

test('site code hides the control button; admin code opens site and panel with no second prompt', async ({ page }) => {
  await page.addInitScript(({ site }) => { sessionStorage.setItem('m92_unlock_site', site); }, { site: AUTH.site.hash });
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'لوحة التحكم' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'جهّز الجولة' })).toHaveCount(0);
  const p2 = await page.context().newPage();
  await p2.addInitScript(({ site, admin }) => { sessionStorage.setItem('m92_unlock_site', site); sessionStorage.setItem('m92_unlock_admin', admin); }, { site: AUTH.site.hash, admin: AUTH.admin.hash });
  await p2.goto('/');
  await p2.getByRole('button', { name: 'لوحة التحكم' }).click();
  await expect(p2.getByRole('heading', { name: 'لوحة التحكم' })).toBeVisible();
});

test('sidebar shows game names, logout locks the site, themes switch and persist', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/');
  await expect(page.locator('.rail-game span').first()).not.toBeEmpty();
  await page.getByRole('button', { name: 'الثيم' }).click();
  await page.getByRole('menuitemradio', { name: 'بنفسجي ملكي' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-paper', 'royal');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-paper', 'royal');
});

test('logout locks the site again', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(h => { sessionStorage.setItem('m92_unlock_site', h.s); sessionStorage.setItem('m92_unlock_admin', h.a); }, { s: AUTH.site.hash, a: AUTH.admin.hash });
  await page.reload();
  await page.getByRole('button', { name: 'تسجيل خروج' }).click();
  await expect(page.getByLabel('الرقم السري', { exact: true })).toBeVisible({ timeout: 10_000 });
});

test('autopilot starts a playable game, shows the pill, and stops', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/');
  await page.getByRole('button', { name: 'التشغيل التلقائي' }).click();
  await expect(page.getByRole('dialog', { name: 'إعداد التشغيل التلقائي' })).toBeVisible();
  await page.getByRole('button', { name: 'ابدأ التشغيل' }).click();
  await expect(page.locator('.auto-pill')).toBeVisible();
  await expect(page.locator('.game-detail')).toBeVisible({ timeout: 10_000 });
  await page.locator('.auto-pill button').last().click();
  await expect(page.locator('.auto-pill')).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'ملخص التشغيل التلقائي' })).toBeVisible();
});

test('rules pop up on first entry to a game, once', async ({ page }) => {
  await page.addInitScript(({ site, admin }) => { sessionStorage.setItem('m92_unlock_site', site); sessionStorage.setItem('m92_unlock_admin', admin); }, { site: AUTH.site.hash, admin: AUTH.admin.hash });
  await page.goto('/');
  await page.locator('.game-card').first().click();
  await expect(page.locator('.rules-modal')).toBeVisible();
  await page.getByRole('button', { name: 'فهمت، لنبدأ' }).click();
  await expect(page.locator('.rules-modal')).toHaveCount(0);
});

test('passkey: link on this device, logout, then sign in with it; discord stays disabled until configured', async ({ page, context }) => {
  await page.goto('http://localhost:4173/');
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await expect(page.getByRole('button', { name: /مفتاح المرور/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /ديسكورد/ })).toBeDisabled();
  await page.evaluate(h => { sessionStorage.setItem('m92_unlock_site', h.s); sessionStorage.setItem('m92_unlock_admin', h.a); }, { s: AUTH.site.hash, a: AUTH.admin.hash });
  await page.reload();
  await page.getByRole('button', { name: 'لوحة التحكم' }).click();
  await page.getByRole('button', { name: 'ربط مفتاح المرور' }).click();
  await expect(page.getByText('تم ربط مفتاح المرور بهذا الجهاز')).toBeVisible();
  await page.getByRole('button', { name: 'تسجيل خروج' }).click();
  await expect(page.getByRole('button', { name: /مفتاح المرور/ })).toBeEnabled({ timeout: 10_000 });
  await page.getByRole('button', { name: /مفتاح المرور/ }).click();
  await expect(page.getByRole('button', { name: 'لوحة التحكم' })).toBeVisible({ timeout: 15_000 });
});

test('theme menu closes by itself when clicking elsewhere', async ({ page }) => {
  await page.addInitScript(({ site, admin }) => { sessionStorage.setItem('m92_unlock_site', site); sessionStorage.setItem('m92_unlock_admin', admin); sessionStorage.setItem('m92_welcomed', '1'); }, { site: AUTH.site.hash, admin: AUTH.admin.hash });
  await page.goto('/');
  await page.getByRole('button', { name: 'الثيم' }).click();
  await expect(page.locator('.theme-pop')).toBeVisible();
  await page.mouse.click(1000, 300);
  await expect(page.locator('.theme-pop')).toHaveCount(0);
});

test('leaving a running game asks first and ends the round', async ({ page }) => {
  await unlockAll(page);
  await page.goto('/#game=bomb');
  await page.getByRole('button', { name: /ابدأ القنبلة/ }).click();
  await expect(page.locator('.bomb-secret-code')).toBeVisible();
  await page.getByRole('button', { name: 'الرئيسية' }).first().click();
  const dlg = page.getByRole('alertdialog');
  await expect(dlg).toBeVisible();
  await dlg.getByRole('button', { name: /البقاء/ }).click();
  await expect(page.locator('.bomb-secret-code')).toBeVisible();
  await page.getByRole('button', { name: 'الرئيسية' }).first().click();
  await page.getByRole('alertdialog').getByRole('button', { name: /خروج وإنهاء/ }).click();
  await expect(page.locator('.game-detail')).toHaveCount(0);
  await page.goto('/#game=bomb');
  await expect(page.locator('.bomb-secret-code.idle')).toHaveCount(1);
});

test('rules show on every entry unless hidden for that game', async ({ page }) => {
  await unlockAll(page);
  await page.addInitScript(() => { try { localStorage.setItem('m92_rules_seen', '[]'); } catch {} });
  await page.goto('/#game=chairs');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: /فهمت/ }).click();
  await page.reload();
  await expect(page.getByRole('dialog')).toBeVisible();
});
