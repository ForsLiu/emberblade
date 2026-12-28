import { test, expect, type Page } from '@playwright/test';
import { collectErrors, pressSkill, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 267: 召唤师's own gear in the 修炼场 by real keys, pictures to look at (docs/ART.md 套装和史诗的特效·魔法师的): three of each kind that become one, a big one at work, whoever a line
// drags along, lines that cross and go off, the light on his shoulder; and a dozen posts with all of it worn.
type E = any;
/** Freezes the game the moment `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', 's', `return ${src}`) as (g: E, h: E, s: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero, G.state().summonGear)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 9000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/267_d_${name}.png` }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const KIN = ['绿袍', '草编裤', '枝角冠', '苔底鞋', '缠藤手套'].map((n) => `立约人的${n}`), FORK = ['银环', '叉坠', '嗡鸣戒'].map((n) => `音叉的${n}`);
/** Pieces `names` on, skeletons standing at [dx, dy] from the hero. */
async function setUp(page: Page, names: string[], at: [number, number][]): Promise<void> {
  await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
  await page.evaluate(([ns, c]) => { const G = window.__game, gear: E = {}; for (const n of ns as string[]) { const i = G.D.equipment.findIndex((q: E) => q.name === n); gear[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear }); G.dojo.clearFoes(); for (let i = 0; i < (c as number); i++) G.dojo.spawn('skeleton', { act: false }); }, [names, at.length] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((m: E) => m.foe && !m.remove).map((m: E) => m.state !== 'spawn'))).toEqual(at.map(() => true));
  await page.evaluate((xs) => { const G = window.__game, h = G.hero; Object.assign(h, { x: 380, y: 214, face: 1, vx: 0 }); G.ents.filter((m: E) => m.kind === 'post').forEach((m: E) => { m.post.hx = m.x = 960; }); G.ents.filter((m: E) => m.foe && !m.remove).forEach((m: E, i: number) => Object.assign(m, { x: h.x + xs[i][0], y: h.y + xs[i][1], hp: 1e6, maxHp: 1e6 })); }, at);
}
const COUNT = (): void => { const P = CanvasRenderingContext2D.prototype as unknown as Record<string, unknown>, C = ((window as any).__calls = { n: 0, frames: [] as number[] }); for (const k of Object.getOwnPropertyNames(P)) { const f = Object.getOwnPropertyDescriptor(P, k)!.value as unknown; if (typeof f !== 'function' || k === 'constructor' || k === 'getTransform') continue; P[k] = function (this: unknown, ...a: unknown[]) { C.n++; return (f as (...x: unknown[]) => unknown).apply(this, a); }; } const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => raf((t) => { const n = C.n; f(t); if (C.n > n) C.frames.push(C.n - n); }); };
const skill = async (page: Page, k: string): Promise<void> => { await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle'); await pressSkill(page, k, false); await page.waitForFunction((id) => window.__game.hero.mkey === id, k, { polling: 'raf' }); };

test('d: 立约人, 音叉, 共鸣宝珠, 引路灯', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), heads = (): Promise<number> => page.evaluate(() => window.__game.state().summonGear.big);
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(() => { const G = window.__game; G.cls('mage'); G.branch('summon'); G.D.epics.guideLamp.every = 3; /* (the count itself: mage267.test.ts) */ G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  // three of each kind, one after another
  await setUp(page, [...KIN, ...FORK, '共鸣宝珠'], [[90, -8], [120, 8]]); await skill(page, 'salamander'); await skill(page, 'salamander'); await shot(page, `h.state === 'idle'`, 'two'); await skill(page, 'salamander');
  await shot(page, `s.met > 0.1 && s.met < 0.3`, 'meet'); await expect.poll(heads).toBe(1); await page.keyboard.press('KeyX'); await shot(page, `G.state().spirits.some((q) => q.act > 0.24)`, 'big_salamander');
  for (let i = 0; i < 3; i++) await skill(page, 'iceWolf'); await expect.poll(heads).toBe(2); await page.keyboard.press('KeyX'); await shot(page, `s.met > 0.6 && h.state === 'idle'`, 'big_wolf');
  // up and down past them: whoever is swept goes along
  await page.keyboard.press('KeyX'); await page.keyboard.down('ArrowDown'); await shot(page, `s.dragged > 0`, 'drag'); await page.keyboard.up('ArrowDown'); await page.keyboard.down('ArrowUp'); await page.waitForTimeout(250); await page.keyboard.up('ArrowUp'); expect(errors).toEqual([]);
  // the other two kinds
  await page.evaluate(() => window.__game.branch('summon')); await setUp(page, [...KIN, '引路灯'], [[90, -8], [120, 8]]); for (let i = 0; i < 3; i++) await skill(page, 'stoneGolem'); await expect.poll(heads).toBe(1); await shot(page, `s.met > 0.5 && h.state === 'idle'`, 'big_golem'); await page.keyboard.press('KeyX'); await shot(page, `G.state().spirits.some((q) => q.act > 0.32)`, 'big_golem_slam');
  await page.evaluate(() => window.__game.branch('summon')); await setUp(page, [...KIN, '引路灯'], [[90, -8], [120, 8]]); for (let i = 0; i < 3; i++) await skill(page, 'thunderbird'); await expect.poll(heads).toBe(1); await page.keyboard.press('KeyX'); await shot(page, `s.met > 0.8 && h.state === 'idle'`, 'big_bird'); await page.keyboard.down('KeyX'); await shot(page, `G.state().spirits.some((q) => q.act > 0.16)`, 'big_bird_dive'); await page.keyboard.up('KeyX');
  // the light on his shoulder: a sweep, and what it gives
  for (let i = 0; i < 40 && (await page.evaluate(() => window.__game.stats().gear['引路灯']?.n ?? 0)) === 0; i++) { await page.keyboard.press('KeyX'); await page.keyboard.down(i % 2 ? 'ArrowUp' : 'ArrowDown'); await page.waitForTimeout(260); await page.keyboard.up(i % 2 ? 'ArrowUp' : 'ArrowDown'); if (i === 1) await shot(page, `h.state === 'idle'`, 'lamp'); }
  expect(await page.evaluate(() => window.__game.stats().gear['引路灯']?.n ?? 0)).toBeGreaterThan(0); expect(errors).toEqual([]); await ctx.close();
});

test('d: four lines crossed and a skill out: 共鸣宝珠 goes off at the crossings', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo); await page.evaluate(() => { const G = window.__game; G.cls('mage'); G.branch('summon'); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true, noCd: true } }); }); await page.click('#dkToggle');
  await setUp(page, [...FORK, '共鸣宝珠'], [[70, -8], [100, 8], [130, -4], [150, 6]]); for (const k of ['salamander', 'iceWolf', 'salamander', 'iceWolf']) await skill(page, k);
  // the picture is waited for while he goes up and down: they are crossed for a moment only, and may have parted once he has let go
  let crossed = false; const cross = shot(page, `s.crossings > 0`, 'cross').then(() => { crossed = true; }); await page.keyboard.down('KeyX'); for (let i = 0; i < 60 && !crossed; i++) { await page.keyboard.down(i % 2 ? 'ArrowUp' : 'ArrowDown'); await page.waitForTimeout(150); await page.keyboard.up(i % 2 ? 'ArrowUp' : 'ArrowDown'); } await page.keyboard.up('KeyX'); await cross; let n = 0; for (let i = 0; i < 20 && !n; i++) { await skill(page, 'gust'); n = await page.evaluate(() => window.__game.stats().gear['共鸣宝珠']?.n ?? 0); if (await page.evaluate(() => window.__game.state().summonGear.burst < 0.2)) await shot(page, `true`, 'pluck'); }
  expect(n).toBeGreaterThan(0); await skill(page, 'resonate'); for (const k of ['salamander', 'iceWolf', 'thunderbird']) await skill(page, k); await skill(page, 'gust'); await shot(page, `s.burst > 0.04 && s.burst < 0.2`, 'net_pluck'); expect(errors).toEqual([]); await ctx.close();
});

for (const [tag, gear] of [['none', false], ['all', true]] as const) test(`d: a dozen posts, 共鸣核心 and a crowd of 精灵, ${tag === 'all' ? 'all of it worn: at most 1500 canvas calls a frame' : 'none of it worn (to compare)'}`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '); await page.addInitScript(COUNT);
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate(([on, names]) => { const G = window.__game, g: E = {}; G.cls('mage'); G.branch('summon'); if (on) for (const n of names) { const i = G.D.equipment.findIndex((q: E) => q.name === n); g[G.D.equipment[i].slot] = i; } G.dojo.set({ lv: 40, gear: g, hero: { learnAll: true, infMp: true, noCd: true } }); for (let i = 0; i < 11; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((e: E) => e.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 420 + (i % 6) * 34; e.post.hy = e.y = 205 + Math.floor(i / 6) * 22; }); Object.assign(G.hero, { x: 380, y: 214, face: 1 }); }, [gear, [...KIN, ...FORK, '共鸣宝珠']] as [boolean, string[]]);
  await page.click('#dkToggle'); await skill(page, 'resonate'); await page.evaluate(() => { (window as any).__calls.frames = []; });
  for (const k of ['salamander', 'iceWolf', 'thunderbird', 'salamander', 'iceWolf', 'thunderbird', 'salamander', 'stoneGolem', 'iceWolf', 'gust', 'chord', 'trade', 'gust']) await skill(page, k);
  await page.waitForTimeout(500); const r = await page.evaluate(() => { const f = [...(window as any).__calls.frames].sort((a: number, b: number) => a - b); return { n: f.length, p95: f[Math.floor(f.length * 0.95)], max: f.at(-1) }; }); console.log(`[267] ${tag} canvas calls a frame`, JSON.stringify(r)); await page.screenshot({ path: `${SHOTS}/267_d_dozen_${tag}.png` });
  expect(r.n).toBeGreaterThan(30); expect(r.p95).toBeLessThanOrEqual(1500); expect(errors).toEqual([]); await ctx.close();
});
