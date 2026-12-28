import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, openGame, press, pressSkill, SHOTS, VIEWPORTS } from './helpers';
import { hold, strip, yard, type Act } from './strips';

// BACKLOG 273, on the desktop: what is left over of how the 剑士 and the 枪手 look, 你的影子's 火焰喷射器, and what 272 left. The pictures (`273_*`) are for looking at; checked here: no
// console error, the short cooldown's frame only on a key that is ready, a crowd struck again and again is not all white, a frame's canvas calls.
type E = any;
const cast = (k: string, n: number, more: Partial<Act> = {}): Act => ({ name: k, n, has: [k], keys: (p) => pressSkill(p, k, false), ...more });
const frames = (p: Page, n: number): Promise<void> => p.evaluate(async (n) => { const g = window.__game.game; g.stepN = n; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }, n);
async function ready(page: Page, cls: string, branch: string, bar: string[], sets: string[] = []): Promise<void> {
  await page.evaluate(({ cls, branch, bar, sets }) => {
    const G = window.__game; if (G.cls() !== cls) G.cls(cls); G.branch(branch); G.dojo.set({ lv: 45, hero: { learnAll: true, noCd: true, infMp: true } }); G.awaken(); G.bar([...bar, ...Array(14 - bar.length).fill(null)]);
    const gear: Record<string, number> = {}; G.D.equipment.forEach((q: E, i: number) => { if (q.set && sets.includes(q.set)) gear[q.slot] = i; }); if (sets.length) G.dojo.set({ gear });
  }, { cls, branch, bar, sets });
}
const picture = async (page: Page, name: string): Promise<void> => { await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/273_${name}.png` }); };

const GUN = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'gunner').weapon as number;
test('你的影子: 火焰喷射器 from the first moment to the last, the hand of its 影手 moves', async ({ browser }) => {
  const FIX = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')), ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page);
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ v: 2, slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...FIX, cls: 'gunner', bag: FIX.bag.map((b: object, i: number) => (i === FIX.worn.weapon ? { ...b, id: GUN } : b)), branch: 'cannon', uses: { kick: 1 } });
  await openGame(page); await press(page, '#tCont', false); await press(page, '#ovTown button[data-act="depart"]', false); await page.locator('#dgList button[data-dg="10"]').scrollIntoViewIfNeeded(); await press(page, '#dgList button[data-dg="10"]', false);
  await expect.poll(() => page.evaluate(() => window.__game.game.mode)).toBe('play'); await page.evaluate(() => { const G = window.__game; G.seed(273); G.game.god = true; G.room(2); });
  await expect.poll(() => page.evaluate(() => { const b = window.__game.game.boss; return !!b && b.bid === 'shadow' && b.state !== 'spawn'; }), { timeout: 10_000 }).toBe(true);
  const play = (mv: string, state: string, st: number, dx = 76): Promise<void> => page.evaluate(async ([m, s, t, d]) => {
    const G = window.__game, h = G.hero, e = G.game.boss, B = G.D.bosses.shadow; G.game.frozen = true; G.game.talk = []; G.projs.length = 0; G.nums.length = 0; for (const k of ['sweep', 'whip']) B.attacks[k].reach = 0;
    Object.assign(h, { x: 560 - (d as number), y: 222, z: 0, vx: 0, vy: 0, face: 1, state: 'idle', move: null, mkey: null, inv: 0, hp: h.maxHp }); Object.assign(e, { x: 560, y: 222, z: 0, kb: 0, vx: 0, vy: 0, face: -1, state: 'idle', st: 0, cd: 0, phase: 1, copies: [m], echo: undefined, dive: undefined });
    for (let i = 0; i < 400 && !(e.mv === m && e.state === s && e.st > (t as number)); i++) { G.game.stepN = 1; while (G.game.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); }
  }, [mv, state, st, dx] as const);
  for (const [i, [s, t]] of ([['wind', 0.5], ['act', 0.01], ['act', 0.04], ['act', 0.3], ['act', 0.5], ['act', 0.7]] as const).entries()) { await play('flamer', s, t, i > 3 ? 180 : 76); await picture(page, `flamer_${i}`); expect(await page.evaluate(() => window.__game.game.boss.mv)).toBe('flamer'); }
  await play('flamer', 'act', 0.3, 88); await page.evaluate(() => { window.__game.hero.y = 214; }); await picture(page, 'flamer_behind');
  for (const k of ['thunderbird', 'stoneGolem', 'gravity', 'salamander']) { await play(k, 'wind', 0.45); await picture(page, `hand_${k}`); }
  await play('stoneGolem', 'act', 0.55); await picture(page, 'fist'); expect(errors).toEqual([]); await ctx.close();
});

test('剑圣, frame by frame', async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'swordsman', 'saint', ['wheel', 'draw', 'flurry']); await page.evaluate(() => window.__game.swap('tachi')); const c = await page.evaluate(() => window.__game.D.skillbar.keys[1][0] as string);
  await strip(page, 'tachi', { name: 'charge', n: 10, has: ['charge'], keys: hold(c), up: c }, 273); await strip(page, 'tachi', { name: 'atk', n: 40, has: ['atk1'], keys: hold('KeyX'), up: 'KeyX' }, 273); await strip(page, 'saint', cast('wheel', 60), 273);
  await page.evaluate(() => window.__game.swap('dual')); await strip(page, 'dual', { name: 'atk', n: 40, has: ['atk1'], keys: hold('KeyX'), up: 'KeyX' }, 273);
  expect(errors).toEqual([]); await page.context().close();
});
test('灵阵师, the moves the sets add, 双枪客 in the air, frame by frame', async ({ browser }) => {
  test.setTimeout(60_000); const { page, errors } = await yard(browser, '');
  await ready(page, 'swordsman', 'rune', ['plagueCircle', 'spin', 'slash']); await strip(page, 'rune', cast('plagueCircle', 28), 273); await strip(page, 'rune', cast('spin', 40), 273); await strip(page, 'rune', cast('slash', 30), 273);
  await ready(page, 'swordsman', 'blood', ['meteor'], ['nightwatch']); await strip(page, 'set', cast('meteor', 80, { name: 'stomp', keys: async (p) => { await pressSkill(p, 'meteor', false); await frames(p, 46); await pressSkill(p, 'meteor', false); await frames(p, 16); await pressSkill(p, 'meteor', false); } }), 273);
  await ready(page, 'swordsman', 'blood', ['spin'], ['ash']); await strip(page, 'set', cast('spin', 40, { name: 'ash', keys: async (p) => { await pressSkill(p, 'spin', false); await frames(p, 72); } }), 273);
  await ready(page, 'gunner', 'pistol', ['fanfire', 'hover'], ['ash']); await strip(page, 'pistol', cast('hover', 60), 273); await strip(page, 'pistol', cast('fanfire', 60, { name: 'ash' }), 273);
  expect(errors).toEqual([]); await page.context().close();
});

test('a crowd under 流光连斩: the first blow all white, those right after it hardly', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await ready(page, 'swordsman', 'saint', ['flurry', 'wheel']);
  await page.evaluate(() => { const G = window.__game; for (const e of G.ents as E[]) if (e.kind === 'post') e.x = 900; for (let i = 0; i < 6; i++) G.dojo.spawn('skeleton', { act: false }); });
  await expect.poll(() => page.evaluate(() => (window.__game.ents as E[]).filter((e) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(6);
  const white = await page.evaluate(async () => { // the share of pure white over the pack, at each step of the move
    const G = window.__game, g = G.game, h = G.hero, wait = () => new Promise((r) => requestAnimationFrame(r)); Object.assign(h, { x: 200, y: 224, face: 1, state: 'idle' }); (G.ents as E[]).filter((e) => e.kind === 'skeleton').forEach((e, i) => Object.assign(e, { x: 226 + (i % 3) * 13, y: 216 + i * 3, hp: 1e9, maxHp: 1e9 })); g.frozen = true; await wait(); return true;
  }); expect(white).toBe(true);
  await pressSkill(page, 'flurry', false);
  const got = await page.evaluate(async () => {
    const G = window.__game, g = G.game, h = G.hero, cv = document.querySelector('canvas') as HTMLCanvasElement, S = cv.width / 480, top = cv.height - 270 * S, wait = () => new Promise((r) => requestAnimationFrame(r)), out: number[] = [];
    const c = document.createElement('canvas'); c.width = 80; c.height = 70; const q = c.getContext('2d', { willReadFrequently: true })!; q.imageSmoothingEnabled = false;
    for (let i = 0; i < 60; i++) { g.stepN = 1; while (g.stepN > 0) await wait(); await wait(); q.drawImage(cv, (h.x - Math.round(g.camX) + 10) * S, (h.y - 60) * S + top, 80 * S, 70 * S, 0, 0, 80, 70); const d = q.getImageData(0, 0, 80, 70).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 250 && d[k + 1] > 250 && d[k + 2] > 250) n++; out.push(n); } return out;
  });
  const most = Math.max(...got), first = got.findIndex((n) => n > most * 0.6); expect(most).toBeGreaterThan(150); expect(got.slice(first + 8, first + 40).filter((n) => n > most * 0.6), got.join(' ')).toEqual([]);
  await picture(page, 'crowd_flurry'); expect(errors).toEqual([]); await page.context().close();
});

test('双弹舱: the frame and its arrow on the keys that are ready, none on one still cooling', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await ready(page, 'gunner', 'pistol', ['twinChamber', 'ammo', 'scatter', 'deadeye', 'spinKick', 'gunDance']);
  await pressSkill(page, 'twinChamber', false); await page.waitForTimeout(1200); await pressSkill(page, 'ammo', false); await page.waitForTimeout(150); await page.keyboard.press('KeyS'); await page.waitForTimeout(300);
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ hero: { learnAll: true, noCd: false, infMp: true } }); G.game.frozen = true; G.hero.cds.scatter = 2; });
  await picture(page, 'cells'); const lit = (k: string): Promise<number> => page.evaluate((s) => { // ivory along the cell's upper edge
    const cv = document.querySelector('canvas') as HTMLCanvasElement, r = window.__game.keyRects[s], b = cv.getBoundingClientRect(), f = cv.width / b.width, q = document.createElement('canvas'); q.width = 20; q.height = 3; const x = q.getContext('2d')!; x.drawImage(cv, (r.x - b.left + 6) * f, (r.y - b.top) * f - 1, 20, 3, 0, 0, 20, 3);
    const d = x.getImageData(0, 0, 20, 3).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 2] > 180) n++; return n; }, k);
  expect(await lit('deadeye')).toBeGreaterThan(10); expect(await lit('scatter')).toBe(0); expect(errors).toEqual([]); await page.context().close();
});

test('魔法师: a pack in front of the hero, the numbers clear of the icons, 元素天灾, a big 火蜥蜴', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page); await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle');
  const pack = (): Promise<void> => page.evaluate(() => { const G = window.__game; (G.ents as E[]).filter((e) => ['skeleton', 'imp', 'slime'].includes(e.kind)).forEach((e, i) => Object.assign(e, { x: G.hero.x - 14 + (i % 5) * 7, y: G.hero.y + 3 + i, hp: 1e9, maxHp: 1e9 })); });
  await ready(page, 'mage', 'summon', ['iceWolf', 'salamander', 'thunderbird', 'stoneGolem', 'resonate']); await page.evaluate(() => { const G = window.__game; Object.assign(G.hero, { x: 240, y: 212 }); for (let i = 0; i < 7; i++) G.dojo.spawn(['skeleton', 'imp', 'slime'][i % 3], { act: false }); }); await page.waitForTimeout(900);
  for (let i = 0; i < 12; i++) { await page.waitForFunction(() => window.__game.hero.state === 'idle'); await pressSkill(page, ['iceWolf', 'salamander', 'thunderbird'][i % 3], false); } await page.waitForTimeout(500); await pack(); await page.evaluate(() => { window.__game.game.frozen = true; }); await picture(page, 'pack'); await page.evaluate(() => { window.__game.game.frozen = false; });
  await ready(page, 'mage', 'element', ['cycle', 'strike', 'fireball', 'iceWall', 'fireRain']); for (const k of ['cycle', 'strike', 'strike', 'strike', 'cycle']) { await page.waitForFunction(() => window.__game.hero.state === 'idle'); await pressSkill(page, k, false); await page.waitForTimeout(120); }
  for (const [n, t] of [['hail', 0.25], ['hail2', 0.45]] as const) { await page.waitForFunction((t) => (window.__game.state() as E).orbs.storm?.t > t, t); await page.evaluate(() => { window.__game.game.frozen = true; }); await picture(page, n); await page.evaluate(() => { window.__game.game.frozen = false; }); }
  expect(errors).toEqual([]); await ctx.close();
});
