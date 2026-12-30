import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';
import { collectErrors, openGame, SHOTS } from './helpers';

// BACKLOG 306, by real keys at the 修炼场 before 赛琳娜: what a 飞弹, a 精灵 and a 旧我 deal is seen on her; she shows under the 精灵, under the three of himself; the hero in his own 旧我 is one.
type E = any;
async function yard(page: Page, cls: string, br: string): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero);
  await page.evaluate(([c, b]) => { const G = window.__game; G.cls(c); G.dojo.set({ lv: 45, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); G.game.god = true; for (const e of G.ents) if (e.kind === 'post') e.remove = true; G.dojo.spawn('selene', { act: false }); }, [cls, br] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.some((e: E) => e.kind === 'boss' && e.state !== 'spawn')), { timeout: 10_000 }).toBe(true); await put(page);
  return async (k) => { await page.waitForFunction(() => window.__game.hero.state === 'idle'); const [c, code] = await page.evaluate((q) => { const G = window.__game; if (!G.bar().includes(q)) G.save.bar[0] = q; return [G.hero.cast as number, G.D.skillbar.keys[G.bar().indexOf(q)][0] as string] as const; }, k); await page.keyboard.press(code); await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); };
}
const put = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game, b = G.ents.find((e: E) => e.kind === 'boss'); Object.assign(G.hero, { x: 400, y: 236, face: 1 }); Object.assign(b, { x: 460, y: 226, face: -1, state: 'idle', cd: 99, hp: 1e8, maxHp: 1e8 }); });
/** Freezes on the frame after a number of the hero's comes up on her (`merged`: one of those with a source of its own). */
async function struck(page: Page, name: string, merged: boolean): Promise<void> {
  await page.evaluate((m) => new Promise<void>((done, no) => { const G = window.__game, had = new Map<E, number>(G.nums.map((n: E) => [n, n.n ?? 1])), t0 = performance.now(), look = (): void => { if (G.nums.some((n: E) => n.ref?.kind === 'boss' && (n.kind === 'dmg' || n.kind === 'crit') && !!(n.src || n.col === '#efe3c8') === m && (n.n ?? 1) > (had.get(n) ?? 0))) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 10_000) no(new Error('nobody struck her')); else requestAnimationFrame(look); }; look(); }), merged);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/306_d_${name}.png`, clip: { x: 300, y: 250, width: 640, height: 380 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const still = async (page: Page, name: string): Promise<void> => { await page.evaluate(() => { window.__game.game.frozen = true; }); await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/306_d_${name}.png`, clip: { x: 300, y: 250, width: 640, height: 380 } }); await page.evaluate(() => { window.__game.game.frozen = false; }); };

test('d: 召唤师: 飞弹 and 精灵 on her, a heap of them before her, awake', async ({ page }) => {
  const errors = collectErrors(page), key = await yard(page, 'mage', 'summon'); await page.keyboard.press('KeyX'); await struck(page, 'bolt', false); for (const k of ['salamander', 'iceWolf', 'thunderbird', 'stoneGolem', 'iceWolf']) { await key(k); await put(page); } await page.keyboard.down('KeyX'); await struck(page, 'spirit', true); await page.keyboard.up('KeyX'); await put(page); await page.waitForTimeout(500); await still(page, 'heap');
  await key('resonate'); await page.waitForTimeout(600); await still(page, 'awake'); await key('resonate'); await page.waitForTimeout(1200); await still(page, 'stag'); expect(errors).toEqual([]);
});
test('d: 奇术师: a 旧我 strikes her, the hero in his own is one, a step aside there are two; 时空回廊 before her', async ({ page }) => {
  const errors = collectErrors(page), key = await yard(page, 'mage', 'chrono'); await key('gust'); await page.waitForTimeout(700); await still(page, 'past_in'); await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(350); await page.keyboard.up('ArrowLeft'); await still(page, 'past_out'); await put(page); await struck(page, 'past', true);
  await key('corridor'); await page.waitForTimeout(700); await page.evaluate(() => { window.__game.hero.x = 485; window.__game.hero.face = 1; }); await page.waitForTimeout(250); await still(page, 'corridor'); expect(errors).toEqual([]);
});

test('d: 立约人 5 件 in a room of 黑泥洼: the small enemies show through a big one', async ({ page }) => {
  // the save of BACKLOG 188 as a 召唤师's: every skill learned
  const errors = collectErrors(page), base = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')), wand = JSON.parse(fs.readFileSync('data/classes.json', 'utf8')).find((c: { id: string }) => c.id === 'mage').weapon as number;
  await page.goto('./'); await page.evaluate((s) => { localStorage.clear(); localStorage.setItem('ember-trial-roster', JSON.stringify({ slots: [s, null, null, null, null, null], at: [1, 0, 0, 0, 0, 0], last: 0, mute: true })); }, { ...base, cls: 'mage', branch: 'summon', bag: base.bag.map((b: object, i: number) => (i === base.worn.weapon ? { ...b, id: wand } : b)) });
  await openGame(page, '?seed=306'); await page.evaluate(() => { const G = window.__game, S = G.save; S.lv = 45; (G.D.equipment as E[]).forEach((q, id) => { if (q.set === 'covenant') { S.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); S.worn[q.slot] = S.bag.length - 1; } }); G.goto('play', 0); G.game.god = true; });
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.state !== 'spawn' && !e.dead && e.kind !== 'prop').length), { timeout: 15_000 }).toBeGreaterThan(1);
  const code = await page.evaluate(() => { const G = window.__game; if (!G.bar().includes('iceWolf')) G.save.bar[0] = 'iceWolf'; return G.D.skillbar.keys[G.bar().indexOf('iceWolf')][0] as string; });
  for (let i = 0; i < 12 && !(await page.evaluate(() => window.__game.state().summonGear.big > 0)); i++) { await page.evaluate(() => { const G = window.__game, h = G.hero; h.mp = h.maxMp; h.cds.iceWolf = 0; for (const e of G.ents) if (e.kind !== 'prop') { e.maxHp = 1e7; e.hp = 1e7; } }); await page.keyboard.press(code); await page.waitForTimeout(450); }
  expect(await page.evaluate(() => window.__game.state().summonGear.big)).toBeGreaterThan(0); await page.waitForTimeout(700); await page.waitForFunction(() => window.__game.state().spirits.every((q: E) => q.act === null), undefined, { polling: 'raf' });
  await page.evaluate(() => { const G = window.__game; G.game.frozen = true; const q = G.state().spirits[0]; G.ents.filter((e: E) => !e.dead && e.kind !== 'prop').forEach((e: E, i: number) => { e.x = q.x + i * 14 - 8; e.y = q.y - 3; e.z = 0; }); }); await page.waitForTimeout(80);
  await page.screenshot({ path: `${SHOTS}/306_d_covenant.png` }); expect(errors).toEqual([]);
});
