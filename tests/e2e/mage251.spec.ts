import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, tap, yard, type Act } from './strips';

// BACKLOG 251: every action of the 魔法师 of no branch frame by frame in the 修炼场, by real keys but for being struck: a picture of every second
// step (`251_mage_<action>.png`), the 剑士's and the 枪手's 普攻 done the same way beside them. The pictures are for people; what the poses must
// keep to is tests/draw/mage251.test.ts.
const steps = (p: Page, n: number): Promise<void> => p.evaluate(async (k) => { const g = window.__game.game; g.stepN = k; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
const dashTap = async (p: Page): Promise<void> => { await p.keyboard.press('ArrowRight'); await p.keyboard.down('ArrowRight'); };
const CHAIN: Act = { name: 'chain', n: 80, has: ['atk1', 'atk2', 'atk3'], keys: hold('KeyX'), up: 'KeyX' };
const MOVES: Act[] = [CHAIN,
  { name: 'idle', n: 60, has: ['idle'] }, { name: 'walk', n: 40, has: ['walk'], keys: hold('ArrowRight'), up: 'ArrowRight' }, { name: 'run', n: 40, has: ['run'], keys: dashTap, up: 'ArrowRight' },
  { name: 'jump', n: 56, has: ['jump', 'idle'], keys: tap('Space') }, { name: 'back', n: 28, has: ['back'], keys: tap('KeyZ') }, { name: 'roll', n: 28, has: ['roll'], keys: tap('KeyC') },
  { name: 'hurt', n: 28, has: ['hurt', 'idle'], set: { state: 'hurt', st: 0, stun: 0.35, vx: -60 } }, { name: 'thrown', n: 120, has: ['air', 'down', 'getup', 'idle'], set: { state: 'air', st: 0, vz: 240, vx: -80, z: 1 } },
  { name: 'dash', n: 40, has: ['run', 'dash'], keys: async (p) => { await dashTap(p); await steps(p, 12); await p.keyboard.press('KeyX'); }, up: 'ArrowRight' },
  { name: 'air', n: 40, has: ['air'], keys: async (p) => { await p.keyboard.press('Space'); await steps(p, 12); await p.keyboard.press('KeyX'); } },
];
const SKILLS = ['guard', 'gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'salamander', 'iceWolf'];
const KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'ControlLeft', 'AltLeft'];

test('d: the 魔法师 frame by frame: 普攻 and what is no skill', async ({ browser }) => {
  const { page, errors } = await yard(browser, '&learn=all'); await page.evaluate(() => window.__game.cls('mage'));
  for (const a of MOVES) await strip(page, 'mage', a, 251); expect(errors).toEqual([]); await page.context().close();
});
test('d: the 魔法师 frame by frame: 格挡 and the ten skills', async ({ browser }) => {
  const { page, errors } = await yard(browser, '&learn=all'); await page.evaluate(() => window.__game.cls('mage')); const bar = (await page.evaluate(() => window.__game.bar())) as (string | null)[];
  for (const k of SKILLS) {
    const key = KEYS[bar.indexOf(k)]; expect(key, k).toBeTruthy(); await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const s in h.cds) h.cds[s] = 0; });
    if (k === 'guard') await strip(page, 'mage', { name: k, n: 24, has: ['guard'], keys: hold(key), up: key }, 251);
    else if (k === 'ray') await strip(page, 'mage', { name: k, n: 84, has: [k], keys: async (p) => { await p.keyboard.press(key); await p.keyboard.down('ArrowDown'); }, up: 'ArrowDown' }, 251);
    else await strip(page, 'mage', { name: k, n: 34, has: [k], keys: tap(key) }, 251);
  }
  expect(errors).toEqual([]); await page.context().close();
});
test("d: the 剑士's and the 枪手's 普攻 to lay beside the 魔法师's", async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); for (const c of ['swordsman', 'gunner']) { await page.evaluate((id) => window.__game.cls(id), c); await strip(page, c, CHAIN, 251); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); }
  expect(errors).toEqual([]); await page.context().close();
});
/** Freezes the moment `f` holds and takes a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'p', `return ${src}`) as (E: any, h: any, p: any) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, (k: string) => E.projs.find((q: any) => q.k === k))) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/251_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
test('d: over the enemies: 引星 down, 空间切割 split, 气浪, the figure a 闪现 leaves, a blow gone through, a 火蜥蜴 on the dark floor of 黑泥洼', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page); await page.goto('./?dev&dojo&learn=all'); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle');
  await page.evaluate(() => window.__game.cls('mage')); const bar = (await page.evaluate(() => window.__game.bar())) as (string | null)[], key = (k: string): string => KEYS[bar.indexOf(k)];
  const ready = async (): Promise<void> => { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await page.evaluate(() => { const E = window.__game, h = E.hero, e = E.ents.find((q: any) => q.kind === 'post'); h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; h.x = e.x - 90; h.y = e.y; h.face = 1; }); };
  await ready(); await page.keyboard.press(key('starcall')); await shot(page, `p('star') && p('star').down && p('star').t > p('star').T + 0.02`, 'star1'); await shot(page, `p('star') && p('star').t > p('star').T + 0.12`, 'star2');
  await ready(); await page.keyboard.press(key('slit')); await shot(page, `p('slit') && p('slit').split && p('slit').t > p('slit').L.after + 0.06`, 'slit');
  await ready(); await page.keyboard.press(key('gust')); await shot(page, `h.mkey === 'gust' && h.mt > 0.17`, 'gust');
  await ready(); await page.keyboard.press(key('blink')); await shot(page, `h.mkey === 'blink' && h.mt > 0.11`, 'blink');
  await ready(); await page.evaluate(async () => { const E = window.__game, h = E.hero; h.face = 1; }); await page.keyboard.press(key('salamander')); await page.waitForTimeout(700); await page.keyboard.press('KeyX'); await shot(page, `E.state().spirits.some((q) => q.act > 0.12 && q.act < 0.2)`, 'cheeks');
  // the post hits back: rolled through, the stardust is thrown off the staff
  await page.click('#dkToggle'); await page.locator('#dkHit').check(); await page.click('#dkToggle');
  await expect.poll(async () => {
    await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
    return page.evaluate(() => new Promise<boolean>((done) => { const E = window.__game, h = E.hero, e = E.ents.find((q: any) => q.kind === 'post'), n = E.stats().branch.grazes; h.x = e.x - 14; h.y = e.y; h.face = 1; h.backCd = 0; h.hp = h.maxHp; let pressed = 0;
      const look = (): void => { if (!pressed && e.state === 'wind' && e.st > 0.52 && h.state === 'idle') { pressed = E.game.atime; for (const t of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(t, { code: 'KeyC', key: 'c', bubbles: true })); } if (E.stats().branch.grazes > n) { const at = E.game.atime, wait = (): void => { if (E.game.atime > at + 0.07) { E.game.frozen = true; done(true); } else requestAnimationFrame(wait); }; wait(); return; } if (pressed && E.game.atime > pressed + 0.5) { done(false); return; } requestAnimationFrame(look); }; look(); }));
  }, { timeout: 30_000 }).toBe(true);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/251_d_graze.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
  // 黑泥洼's dark floor
  await page.evaluate(() => { const E = window.__game; E.goto('title'); E.save.cls = 'mage'; E.level(10); E.goto('play', 0); E.game.god = true; }); await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play'); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; }); const now = (await page.evaluate(() => window.__game.bar())) as (string | null)[]; await page.keyboard.press(KEYS[now.indexOf('salamander')]); await expect.poll(() => page.evaluate(() => window.__game.state().spirits.length)).toBeGreaterThan(0); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/251_d_mire.png` });
  expect(errors).toEqual([]); await ctx.close();
});
test('d: beside a 星塔傀儡 and 赛勒斯 in one picture; 艾米 in 落星镇', async ({ browser }) => {
  const { page, errors } = await yard(browser, '&learn=all'); await page.evaluate(() => window.__game.cls('mage'));
  const url = await page.evaluate(async () => {
    const E = window.__game, puppet = Object.keys(E.D.monsters).find((k) => E.D.monsters[k].name === '星塔傀儡')!; E.dojo.spawn(puppet, { act: false }); E.dojo.spawn('cyrus', { act: false }); await new Promise((r) => setTimeout(r, 1200)); E.game.frozen = true;
    const h = E.hero, all = E.ents.filter((e: any) => e.kind === puppet || e.kind === 'boss'); h.x = 240; h.y = 224; h.face = 1; E.ents.filter((e: any) => !all.includes(e)).forEach((e: any) => { e.x = 700; }); all.forEach((e: any, i: number) => { e.x = 290 + i * 60; e.y = 224; e.z = 0; }); await new Promise((r) => setTimeout(r, 150));
    const v = document.querySelector('canvas')!, S = v.width / 480, w = 220, tall = 110, x0 = (200 - Math.round(E.game.camX)) * S, y0 = 130 * S + v.height - 270 * S, c = document.createElement('canvas'); c.width = w * 4; c.height = tall * 8; const q = c.getContext('2d')!; q.imageSmoothingEnabled = false;
    q.drawImage(v, x0, y0, w * S, tall * S, 0, 0, w * 4, tall * 4); q.drawImage(v, x0, y0, w * S, tall * S, 0, tall * 4, w, tall); q.drawImage(v, x0, y0, w * S, tall * S, w, tall * 4, w * 2, tall * 2); return { url: c.toDataURL('image/png'), n: all.length };
  });
  expect(url.n).toBe(2); fs.writeFileSync(`${SHOTS}/251_beside.png`, Buffer.from(url.url.split(',')[1], 'base64'));
  await page.evaluate(() => { const E = window.__game; E.game.frozen = false; E.goto('title'); E.save.cls = 'mage'; E.save.cleared = 8; E.save.flags.rescued.amy = true; E.goto('town'); }); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/251_town.png` });
  expect(errors).toEqual([]); await page.context().close();
});
