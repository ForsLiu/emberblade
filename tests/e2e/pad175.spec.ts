import { test, expect, type Page } from '@playwright/test';
import { collectErrors, newMobilePage, openGame, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 175 (SPEC M6 验收·手柄): a made-up navigator.getGamepads. With the gamepad alone: 选择角色, 出发, the first room of
// 黑泥洼 fought and walked out of, a piece put on in the equipment panel, the result, 落星镇. Then the 14 slots, a held
// guard, the 换剑 panel, the skill page, the settings' 手柄 page, the names back with a key, and pulled out it pauses.

const HERO = { gold: 0, bag: [{ id: 0, lv: 0, fails: 0 }, { id: 1, lv: 0, fails: 0 }], worn: { weapon: 0 }, cleared: 5, best: '', mute: true, forgot: [], forgotLog: [], started: true, finished: true,
  name: '甲', cls: 'swordsman', branch: 'saint', lv: 50, exp: 0, flags: { rescued: { hock: true, bruno: true, harold: true }, cage_broken: true, sat_down: false, invitation: 'cut', seen: [] } };
const A = 0, B = 1, X = 2, Y = 3, LB = 4, RB = 5, LT = 6, RT = 7, VIEW = 8, MENU = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
declare global { interface Window { __pad: any; __padBot: any } }

async function load(page: Page, on = true): Promise<void> {
  await page.addInitScript((there) => {
    const btn = () => ({ pressed: false, touched: false, value: 0 });
    window.__pad = { there, id: 'made up', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, btn), timestamp: 0 };
    navigator.getGamepads = () => (window.__pad.there ? [window.__pad] : [null]) as never;
  }, on);
  await page.goto('./');
  await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, { ...s, name: '乙' }, null, null, null, null], at: [2, 1, 0, 0, 0, 0], last: 0, mute: true })); }, HERO);
  await openGame(page);
}
const frames = (page: Page, n = 2) => page.evaluate((k) => new Promise<void>((done) => { let i = 0; const f = () => { if (++i > k) done(); else requestAnimationFrame(f); }; requestAnimationFrame(f); }), n);
const set = (page: Page, b: number, on: boolean) => page.evaluate(([i, v]) => { Object.assign(window.__pad.buttons[i as number], { pressed: v, value: v ? 1 : 0 }); }, [b, on] as const);
const stick = (page: Page, x: number, y: number) => page.evaluate(([a, b]) => { window.__pad.axes[0] = a; window.__pad.axes[1] = b; }, [x, y]);
async function tap(page: Page, b: number, hold?: number): Promise<void> {
  if (hold !== undefined) await set(page, hold, true);
  await set(page, b, true); await frames(page); await set(page, b, false); if (hold !== undefined) await set(page, hold, false); await frames(page);
}
/** Moves the focus with the cross until it is on `sel`, the way a player looks: toward it, along the longer way first. */
async function focusOn(page: Page, sel: string): Promise<void> {
  const tried = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const at = await page.evaluate((s) => {
      const f = document.querySelector('.padfocus'), t = document.querySelector(s); if (!f || !t) return null; if (f === t) return 'there' as const;
      const a = f.getBoundingClientRect(), b = t.getBoundingClientRect(); return { dx: b.x + b.width / 2 - a.x - a.width / 2, dy: b.y + b.height / 2 - a.y - a.height / 2, k: `${Math.round(a.x)},${Math.round(a.y)}` };
    }, sel);
    if (at === 'there') return;
    if (!at) { await frames(page); continue; }
    const h = at.dx > 0 ? RIGHT : LEFT, v = at.dy > 0 ? DOWN : UP, l = Math.abs(at.dy) > 8 ? [v, h] : [h, v];
    const d = l.find((x) => !tried.has(at.k + x)) ?? l[i % 2]; tried.add(at.k + d); await tap(page, d);
  }
  throw new Error(`the focus never reached ${sel}: ${await page.evaluate(() => document.querySelector('.padfocus')?.outerHTML.slice(0, 200) ?? 'no focus')}`);
}
const pressOn = async (page: Page, sel: string): Promise<void> => { await focusOn(page, sel); await tap(page, A); };
const st = (page: Page) => page.evaluate(() => window.__game.state());
const shown = (page: Page, id: string) => expect(page.locator(id)).toHaveClass(/show/);
const idle = (page: Page) => expect.poll(() => page.evaluate(() => !window.__game.inp.buf && ['idle', 'walk', 'run'].includes(window.__game.hero.state))).toBe(true);
const calm = (page: Page) => page.evaluate(() => { const G = window.__game; for (const e of G.ents) if (e.kind !== 'hero') { e.x = 900; e.cd = 999; e.hp = e.maxHp = 1e9; } G.hero.x = 300; G.hero.hp = G.hero.maxHp; });

test('d: the gamepad alone — a character, 出发, a room fought, a piece put on, the result, 落星镇', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await load(page);
  expect((await st(page)).input).toBe('key'); await expect(page.locator('.padfocus')).toHaveCount(0);
  await tap(page, DOWN); expect((await st(page)).input).toBe('pad'); await expect(page.locator('.padfocus')).toHaveCount(1);
  await page.screenshot({ path: `${SHOTS}/d_pad175_title.png` });
  await pressOn(page, '#tNew'); await shown(page, '#ovRoster');
  await tap(page, B); await shown(page, '#ovTitle'); await expect(page.locator('#tNew')).toHaveClass(/padfocus/); // back where it was
  await tap(page, A); await shown(page, '#ovRoster');
  await focusOn(page, '#rsCards [data-slot="1"]'); await page.screenshot({ path: `${SHOTS}/d_pad175_roster.png` }); await tap(page, A); await shown(page, '#ovTown');
  expect((await st(page)).name).toBe('乙');
  await page.screenshot({ path: `${SHOTS}/d_pad175_town.png` });
  await pressOn(page, '#ovTown [data-act="depart"]'); await shown(page, '#ovSelect'); await pressOn(page, '#dgList [data-dg="0"]');
  await expect.poll(async () => (await st(page)).mode).toBe('play');

  // the first room: the stick walks up to the nearest enemy, X cuts; then out of the door
  await page.evaluate(() => {
    const p = window.__pad, b = (i: number, v: boolean) => Object.assign(p.buttons[i], { pressed: v, value: v ? 1 : 0 });
    window.__padBot = setInterval(() => {
      const s = window.__game.state(), h = s.hero; if (s.mode !== 'play' || !h || s.room > 0) { p.axes[0] = p.axes[1] = 0; b(2, false); return; }
      const l = [...s.monsters].sort((m: any, n: any) => Math.abs(m.x - h.x) - Math.abs(n.x - h.x)), t = l[0], tx = t ? t.x : 2000, dx = tx - h.x, dy = t ? t.y - h.y : 0, near = !!t && Math.abs(dx) < 34 && Math.abs(dy) < 6;
      p.axes[0] = near ? (Math.sign(dx) !== window.__game.hero.face ? Math.sign(dx) * 0.5 : 0) : Math.abs(dx) > 26 ? Math.sign(dx) : 0; p.axes[1] = Math.abs(dy) > 4 ? Math.sign(dy) * 0.9 : 0; b(2, near);
    }, 16);
  });
  await expect.poll(async () => (await st(page)).room, { timeout: 60_000 }).toBe(1);
  await page.evaluate(() => { clearInterval(window.__padBot); const p = window.__pad; p.axes[0] = p.axes[1] = 0; Object.assign(p.buttons[2], { pressed: false, value: 0 }); }); await frames(page);

  // the equipment panel from the pause menu: the other weapon on
  await calm(page); await tap(page, MENU); await shown(page, '#ovPause'); await page.screenshot({ path: `${SHOTS}/d_pad175_pause.png` });
  await pressOn(page, '#pEquip'); await shown(page, '#ovEquip'); await expect(page.locator('#eqClose')).toHaveText('按 B 关上。');
  await pressOn(page, '#eqBag [data-bag="1"]'); await expect(page.locator('#eqWear')).toHaveClass(/padfocus/); await page.screenshot({ path: `${SHOTS}/d_pad175_equip.png` }); await tap(page, A);
  await expect.poll(() => page.evaluate(() => window.__game.save.worn.weapon)).toBe(1); await expect(page.locator('#eqBag [data-bag="1"]')).toHaveClass(/padfocus/);
  await tap(page, B); await shown(page, '#ovPause'); await tap(page, B); await expect.poll(async () => (await st(page)).mode).toBe('play');

  // the auto-fighter does the rest of the dungeon; the pad the result
  await page.evaluate(() => { window.__game.speed(4); window.__game.auto(true); });
  await expect(page.locator('#ovResult')).toHaveClass(/show/, { timeout: 180_000 }); await page.evaluate(() => window.__game.auto(false));
  await tap(page, DOWN); await page.screenshot({ path: `${SHOTS}/d_pad175_result.png` });
  await pressOn(page, '#rNext'); await expect.poll(async () => (await st(page)).scene).toBe('ovTown');
  expect(errors).toEqual([]); await ctx.close();
});

test('d: the 14 slots, a guard held, 换剑, the skill page, the settings page, the names, pulled out', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await load(page, false);
  // no gamepad yet: the page says so and lists the keys all the same
  await page.click('#ovTitle button[data-act="settings"]'); await expect(page.locator('#stTabs button:visible')).toHaveText(['声音', '按键', '手柄']);
  await page.click('#stTabPad'); await expect(page.locator('#pdState')).toHaveText('没有接手柄。接上以后按一下任意键。'); await expect(page.locator('#stReset')).toBeHidden();
  await expect(page.locator('#pdRows .pdRow')).toHaveCount(12); await expect(page.locator('#pdRows .pdRow').nth(6)).toHaveText('RB + X、Y、B、A技能栏第 1、2、3、4 格');
  // a browser shows it with the first button already down (B here): that press only says it is there
  await set(page, B, true); await page.evaluate(() => { window.__pad.there = true; }); await expect(page.locator('#pdState')).toHaveText('手柄接上了。'); await expect(page.locator('.padfocus')).toHaveCount(1);
  await set(page, B, false); await frames(page); await shown(page, '#ovSettings');
  await tap(page, RIGHT); await page.screenshot({ path: `${SHOTS}/d_pad175_settings.png` });
  // a volume with left and right; a key row waits, B stops it, B again goes back
  await pressOn(page, '#stTabSound'); await focusOn(page, '[data-vol="music"]'); await tap(page, RIGHT); expect((await st(page)).audio.vol.music).toBe(7); await page.screenshot({ path: `${SHOTS}/d_pad175_sound.png` });
  await pressOn(page, '#stTabKeys'); await pressOn(page, '#stKeys [data-act2="up"]'); await expect(page.locator('#stKeys em')).toHaveCount(1);
  await tap(page, B); await expect(page.locator('#stKeys em')).toHaveCount(0); await tap(page, B); await shown(page, '#ovTitle');
  await pressOn(page, '#tCont'); await pressOn(page, '#ovTown [data-act="depart"]'); await pressOn(page, '#dgList [data-dg="0"]'); await expect.poll(async () => (await st(page)).mode).toBe('play'); await calm(page);

  // the names on the bar and in the hint; each slot's buttons cast its skill
  const words = () => page.evaluate(() => window.__game.keyWords as { hint: string; slots: string[]; pick: Record<string, string> });
  await tap(page, Y); await idle(page);
  await expect.poll(async () => (await words()).slots).toEqual(['RB+X', 'RB+Y', 'RB+B', 'RB+A', 'RT+X', 'RT+Y', 'RT+B', 'RT+A', 'LB+X', 'LB+Y', 'LB+B', 'LB+A', 'LT+X', 'LT+Y']);
  expect((await words()).hint).toBe('左摇杆移动 · 推到底奔跑 · X 攻击 · A 跳 · B 前滚翻 · Y 后跳 · 视图键 技能 · 菜单键 暂停');
  await page.screenshot({ path: `${SHOTS}/d_pad175_bar.png` });
  const skill = 'rise'; let i = 0;
  for (const hold of [RB, RT, LB, LT]) for (const face of [X, Y, B, A]) {
    if (i >= 14) break;
    await page.evaluate(([k, n]) => { const G = window.__game; G.bar(Array.from({ length: 14 }, (_, j) => (j === n ? k : null))); G.hero.cds = {}; G.hero.mp = G.hero.maxMp; }, [skill, i] as const);
    const cast = await page.evaluate(() => window.__game.hero.cast as number); await tap(page, face, hold);
    await expect.poll(() => page.evaluate(() => window.__game.hero.cast as number), { message: `slot ${i}` }).toBeGreaterThan(cast); expect(await page.evaluate(() => (window.__game.hero.cds.rise ?? 0) > 0)).toBe(true);
    await idle(page); i++;
  }
  // 格挡 and 拔刀术 stay while the button does, RB let go or not
  await page.evaluate(() => { const G = window.__game; G.save.flags.awakened = true; G.bar(['guard', 'draw', 'swap', ...Array(11).fill(null)]); G.hero.cds = {}; G.hero.mp = G.hero.maxMp; });
  const state = () => page.evaluate(() => window.__game.hero.state as string);
  await set(page, RB, true); await set(page, X, true); await expect.poll(state).toBe('guard'); await set(page, RB, false); await frames(page, 12); expect(await state()).toBe('guard'); await set(page, X, false); await expect.poll(state).toBe('idle');
  await set(page, RB, true); await set(page, Y, true); await expect.poll(state).toBe('charge'); await frames(page, 12); expect(await state()).toBe('charge'); await set(page, Y, false); await set(page, RB, false); await expect.poll(state).not.toBe('charge'); await idle(page);
  // 换剑: the panel, then the stick to the left (太刀)
  await page.evaluate(() => { const G = window.__game; G.swap('great'); G.hero.cds = {}; G.D.skills.swap.panel.open = 30; });
  await tap(page, B, RB); await expect.poll(async () => (await st(page)).swapOpen).toBe(true); await expect.poll(async () => (await words()).pick).toEqual({ great: '↑', tachi: '←', dual: '↓', light: '→' });
  await page.screenshot({ path: `${SHOTS}/d_pad175_swap.png` });
  await stick(page, -1, 0); await expect(page.locator('#skillTip b')).toHaveText('太刀'); expect((await st(page)).weapon).toBe('great'); // pushed: what it does; back in the middle: picked (BACKLOG 235)
  await stick(page, 0, 0); await expect.poll(async () => (await st(page)).weapon).toBe('tachi'); await idle(page);

  // the skill page: picked up in the list, put into slot 1; from slot 1 to outside: empty; B puts it back
  await tap(page, VIEW); await shown(page, '#ovSkills'); await expect(page.locator('#skLine')).toHaveText('按 A 拿起技能，移到格子上再按 A 放下，格子之间就换位置。'); await expect(page.locator('#skBar [data-slot="0"] small')).toHaveText('RB+X');
  const bar = () => page.evaluate(() => window.__game.save.bar as (string | null)[]);
  await pressOn(page, '#skList [data-row="rise"]'); await expect(page.locator('#skGhost')).toBeVisible(); await expect(page.locator('#skBar .padfocus')).toHaveCount(1);
  await focusOn(page, '#skBar [data-slot="0"]'); await page.screenshot({ path: `${SHOTS}/d_pad175_carry.png` }); await tap(page, A); expect((await bar())[0]).toBe('rise'); await expect(page.locator('#skGhost')).toBeHidden();
  await tap(page, A); await expect(page.locator('#skGhost')).toBeVisible(); await tap(page, B); await expect(page.locator('#skGhost')).toBeHidden(); expect((await bar())[0]).toBe('rise'); await shown(page, '#ovSkills');
  await tap(page, A); await focusOn(page, '#skBar [data-slot="1"]'); await tap(page, A); expect((await bar()).slice(0, 2)).toEqual(['draw', 'rise']);
  await tap(page, A); await focusOn(page, '#skList [data-row="spin"]'); await tap(page, A); expect((await bar()).slice(0, 2)).toEqual(['draw', null]);
  // a key: the names go back at once; the pad again, and so do they
  await page.keyboard.press('ShiftLeft'); await expect(page.locator('#skBar [data-slot="0"] small')).toHaveText('A'); await expect(page.locator('.padfocus')).toHaveCount(0); expect((await st(page)).input).toBe('key');
  // the mouse right after the pad: its first drag works; the pad carrying one when the keyboard shuts the page: nothing left over
  await tap(page, DOWN); await expect(page.locator('#skBar [data-slot="0"] small')).toHaveText('RB+X');
  await page.locator('#skList [data-row="rise"] .tipName').hover(); await page.mouse.down(); const to = (await page.locator('#skBar [data-slot="5"]').boundingBox())!;
  await page.mouse.move(to.x + 9, to.y + 9, { steps: 4 }); await page.mouse.up(); expect((await bar())[5]).toBe('rise'); await expect(page.locator('#skBar [data-slot="5"] small')).toHaveText('H');
  await tap(page, DOWN); await pressOn(page, '#skList [data-row="spin"]'); await expect(page.locator('#skGhost')).toBeVisible(); await page.keyboard.press('KeyK');
  await expect.poll(async () => (await st(page)).mode).toBe('play'); await expect(page.locator('#skGhost')).toBeHidden();
  // A when the frame is not showing only brings it back
  await page.keyboard.press('KeyP'); await shown(page, '#ovPause'); await tap(page, A); await shown(page, '#ovPause'); await expect(page.locator('.padfocus')).toHaveCount(1);
  await tap(page, B); await expect.poll(async () => (await st(page)).mode).toBe('play'); await expect.poll(async () => (await words()).slots[0]).toBe('RB+X');
  await page.keyboard.press('KeyN'); await page.evaluate(() => { window.__game.game.frozen = false; }); await expect.poll(async () => (await words()).slots[0]).toBe('A');

  // pulled out in the dungeon: the pause menu; in the menus nothing
  await page.evaluate(() => { window.__pad.there = false; }); await shown(page, '#ovPause'); expect((await st(page)).mode).toBe('pause');
  await page.evaluate(() => { window.__pad.there = true; }); await frames(page); await tap(page, MENU); await expect.poll(async () => (await st(page)).mode).toBe('play');
  expect(errors).toEqual([]); await ctx.close();
});

test('d: long lists — selling and breaking keep the frame on the row and in sight, the skill page is walked to its end', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await load(page);
  await page.evaluate(() => { const G = window.__game, s = G.save; s.flags.rescued.tilly = true; s.cleared = 10; for (let i = 0; i < 40; i++) s.bag.push({ id: 0, lv: 0, fails: 0 }); });
  const there = () => page.evaluate(() => { const f = document.querySelector('.padfocus')!, r = f.getBoundingClientRect(), l = (f.closest('.bag') ?? f.closest('.panel')!).getBoundingClientRect(); return r.top >= l.top - 1 && r.bottom <= l.bottom + 1; });
  const size = () => page.evaluate(() => window.__game.save.bag.length as number);
  await tap(page, DOWN); await pressOn(page, '#tCont'); await shown(page, '#ovTown');
  for (const [open, tab, list, row] of [['#bShop', '#shTabSell', '#shList', 'sell'], ['#bForgePanel', '#fTabSmash', '#smList', 'smash']] as const) {
    await pressOn(page, open); await expect(page.locator('.tabs .padfocus')).toHaveCount(1); await pressOn(page, tab);
    // down from the filters: into the list, not past it
    for (let i = 0; i < 6 && !(await page.locator(`${list} .padfocus`).count()); i++) await tap(page, DOWN);
    await expect(page.locator(`${list} .padfocus`)).toHaveCount(1); await tap(page, DOWN); await tap(page, DOWN);
    const y = () => page.evaluate(() => Math.round(document.querySelector('.padfocus')!.getBoundingClientRect().top)), y0 = await y(), n = await size();
    for (let i = 1; i <= 3; i++) { await tap(page, A); expect(await size(), row).toBe(n - i); expect(await there()).toBe(true); expect(Math.abs((await y()) - y0)).toBeLessThan(60); }
    await page.screenshot({ path: `${SHOTS}/d_pad175_${row}.png` }); await tap(page, B); await shown(page, '#ovTown');
  }
  // a 神器 on top of the list: A asks, resting on 留着; A again keeps it and the frame is back on its row, never on 拆掉筛出来的; the same with B; 拆 leaves it in the list
  await page.evaluate(() => { const G = window.__game; G.save.bag.push({ id: G.D.equipment.findIndex((q: { set?: string }) => !!q.set), lv: 0, fails: 0 }); });
  await pressOn(page, '#bForgePanel'); await pressOn(page, '#fTabSmash'); const top = '#smList li:first-child button', n = await size();
  for (const answer of [A, B]) {
    await focusOn(page, top); await tap(page, A); await expect(page.locator('#smNo')).toHaveClass(/padfocus/); await tap(page, answer); await expect(page.locator('#smAsk')).toBeHidden();
    await expect(page.locator(top)).toHaveClass(/padfocus/); expect(await size()).toBe(n);
  }
  await tap(page, A); await focusOn(page, '#smYes'); await tap(page, A); expect(await size()).toBe(n - 1); await expect(page.locator(top)).toHaveClass(/padfocus/); await tap(page, B); await shown(page, '#ovTown');
  await tap(page, VIEW); await shown(page, '#ovSkills'); const rows = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#skList [data-drag]')].map((e) => e.dataset.row)), met: (string | undefined)[] = [];
  for (let i = 0; i < rows.length; i++) { met.push(await page.evaluate(() => document.querySelector<HTMLElement>('.padfocus')?.dataset.row)); expect(await there()).toBe(true); await tap(page, DOWN); }
  expect(met).toEqual(rows); await expect(page.locator('#ovSkills .row .padfocus')).toHaveCount(1);
  expect(errors).toEqual([]); await ctx.close();
});

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: a gamepad on a phone — the menus and the fight; a finger, and the frame is gone`, async ({ browser }) => {
    const { ctx, page } = await newMobilePage(browser, vp), errors = collectErrors(page, `${tag} `); await load(page);
    await tap(page, DOWN); await pressOn(page, '#tCont'); await shown(page, '#ovTown'); await page.screenshot({ path: `${SHOTS}/${tag}_pad175_town.png` });
    await pressOn(page, '#ovTown [data-act="depart"]'); await shown(page, '#ovSelect'); await frames(page);
    const f = (await page.locator('.padfocus').boundingBox())!, box = (await page.locator('#ovSelect .panel').boundingBox())!; expect(f.y >= box.y && f.y + f.height <= box.y + box.height).toBe(true); await page.screenshot({ path: `${SHOTS}/${tag}_pad175_select.png` });
    await pressOn(page, '#dgList [data-dg="0"]'); await expect.poll(async () => (await st(page)).mode).toBe('play'); await calm(page);
    const cast = await page.evaluate(() => window.__game.hero.cast as number); await tap(page, X); await expect.poll(() => page.evaluate(() => window.__game.hero.cast as number)).toBeGreaterThan(cast); await idle(page);
    await expect(page.locator('.b[data-p="0"] small')).toHaveText('RB+X'); await expect(page.locator('.b[data-a="jump"] small')).toHaveText('A');
    await page.screenshot({ path: `${SHOTS}/${tag}_pad175_fight.png` });
    const tip = () => page.evaluate(() => { const e = document.getElementById('skillTip')!; return e.hidden ? '' : e.querySelector('b')!.textContent; });
    await tap(page, VIEW); await shown(page, '#ovSkills'); await focusOn(page, '#skList [data-row="rise"]'); await expect.poll(tip).toBe('挑天斩'); await focusOn(page, '#skList [data-row="meteor"]'); await expect.poll(tip).toBe('坠星斩'); await page.screenshot({ path: `${SHOTS}/${tag}_pad175_skills.png` });
    await tap(page, A); await expect.poll(tip).toBe(''); await tap(page, B); await tap(page, B); await expect.poll(async () => (await st(page)).mode).toBe('play');
    await tap(page, MENU); await shown(page, '#ovPause'); await page.tap('#ovPause h2'); await expect(page.locator('.padfocus')).toHaveCount(0); expect((await st(page)).input).toBe('touch'); await expect(page.locator('.b[data-a="jump"] small')).toHaveText('空格');
    expect(errors).toEqual([]); await ctx.close();
  });
}
