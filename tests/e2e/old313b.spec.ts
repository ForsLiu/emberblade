import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 313b (docs/ART.md 旧职业的画面小处（M11）): the four classes in a row, standing, running and at the first 普攻; the 猎人 drawing, aiming, on one knee; what a 刺客 does to a boss and to small ones seen
// frame by frame; a 飞刀 far off; who is in the smoke; a poisoned boss; a boss broken off by the blow that fells him. The game is held and let go a step at a time.
type E = any;
const CLS: [string, (string | null)[]][] = [['swordsman', [null, 'blood', 'rune', 'saint']], ['gunner', [null, 'cannon', 'clock', 'pistol']], ['mage', [null, 'element', 'summon', 'chrono']], ['assassin', [null, 'raven', 'venom', 'hunter']]];
const step = (page: Page, n: number): Promise<void> => page.evaluate(async (k) => { const g = window.__game.game; g.frozen = true; g.stepN = k; while (g.stepN > 0) await new Promise((r) => requestAnimationFrame(r)); await new Promise((r) => requestAnimationFrame(r)); }, n);
/** The hero back in the middle, on his feet, everybody else gone but `foes` [kind, x]. */
const set = (page: Page, cls: string, br: string | null, foes: [string, number][] = [], x = 240): Promise<void> => page.evaluate(async ([c, b, l, at]) => {
  const G = window.__game; G.game.frozen = false; if (G.save.cls !== c) G.cls(c); G.branch(b); G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.dojo.clearFoes(); G.dojo.reset(); for (const e of G.ents as E[]) if (e.kind === 'post') e.x = 40;
  Object.assign(G.hero, { x: at, y: 224, face: 1 }); for (const [k] of l as [string, number][]) G.dojo.spawn(k, { act: false }); const m = (G.ents as E[]).filter((e) => e.foe); m.forEach((e, i) => Object.assign(e, { x: (l as [string, number][])[i][1], y: 224 + i * 2, face: -1, hp: 1e6, maxHp: 1e6 }));
  await new Promise((r) => setTimeout(r, 700));
}, [cls, br, foes, x] as const);
/** So much of the picture round (`x`, `y` − 34), no words over it, kept in the page's strip `id`. */
const cell = (page: Page, id: string, o: { x?: number; w?: number; h?: number } = {}): Promise<void> => page.evaluate(async ([k, p]) => {
  const G = window.__game, w = p.w ?? 96, h = p.h ?? 80, im = new Image(); im.src = G.picture(); await im.decode(); const all = ((window as E).__cells ??= {}), c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(im, Math.round((p.x ?? G.hero.x) - G.game.camX - w / 2), Math.round(G.hero.y - h + 12), w, h, 0, 0, w, h); (all[k] ??= []).push(c);
}, [id, o] as const);
/** The strip `id`, `cols` to a row, at 1× and at 4×. */
async function lay(page: Page, id: string, cols: number): Promise<void> {
  for (const zoom of [1, 4]) {
    const url = await page.evaluate(([k, n, z]) => { const l = (window as E).__cells[k] as HTMLCanvasElement[], w = l[0].width * z, h = l[0].height * z, c = document.createElement('canvas'); c.width = Math.min(n, l.length) * w; c.height = Math.ceil(l.length / n) * h; const q = c.getContext('2d')!; q.imageSmoothingEnabled = false; l.forEach((o, i) => q.drawImage(o, (i % n) * w, Math.floor(i / n) * h, w, h)); return c.toDataURL('image/png'); }, [id, cols, zoom] as const);
    fs.writeFileSync(`${SHOTS}/313b_${id}_${zoom}x.png`, Buffer.from(url.split(',')[1], 'base64'));
  }
}
const open = async (page: Page): Promise<string[]> => { const errors = collectErrors(page, 'd '); await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.click('#dkToggle'); return errors; };
/** Skill `k` by its own key, held for one step. */
const cast = async (page: Page, k: string, up = true): Promise<string> => { const code = await page.evaluate((s) => { const G = window.__game, b = Array(14).fill(null); b[0] = s; G.save.bar.splice(0, 14, ...b); G.hero.cds[s] = 0; return G.D.skillbar.keys[0][0] as string; }, k); await page.keyboard.down(code); await step(page, 1); if (up) await page.keyboard.up(code); return code; };

test('d: sixteen of them in a row, standing, running, at the first 普攻; the 猎人 at his bow and his traps', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop); const errors = await open(page);
  for (const [c, l] of CLS) for (const b of l) {
    await set(page, c, b); await step(page, 10); await cell(page, 'idle');
    await page.keyboard.down('ArrowRight'); await step(page, 8); expect(await page.evaluate(() => window.__game.hero.state)).toBe('walk'); await cell(page, 'walk'); await page.keyboard.up('ArrowRight'); await set(page, c, b);
    await page.keyboard.press('ArrowRight'); await page.keyboard.down('ArrowRight'); await step(page, 14); expect(await page.evaluate(() => window.__game.hero.state)).toMatch(/run|walk/); await cell(page, 'run'); await page.keyboard.up('ArrowRight');
    await set(page, c, b); await page.keyboard.down('KeyX'); await step(page, 5); await page.keyboard.up('KeyX'); expect(await page.evaluate(() => window.__game.hero.mkey)).toBe('atk1'); await cell(page, 'atk1');
  }
  for (const id of ['idle', 'walk', 'run', 'atk1']) await lay(page, id, 4);
  await set(page, 'assassin', 'hunter'); await page.keyboard.down('KeyX'); for (let i = 0; i < 90; i++) { await step(page, 1); const at = await page.evaluate(() => [window.__game.hero.mkey, window.__game.hero.mt] as const); if (at[0] === 'atk3' && at[1] > 0.17) break; } await cell(page, 'hunter'); await page.keyboard.up('KeyX');
  await set(page, 'assassin', 'hunter'); const code = await cast(page, 'fullDraw', false); await step(page, 24); await cell(page, 'hunter'); await step(page, 40); await cell(page, 'hunter'); await page.keyboard.up(code);
  for (const n of [5, 10]) { await set(page, 'assassin', 'hunter'); await cast(page, 'beartrap'); await step(page, n); await cell(page, 'hunter'); }
  await lay(page, 'hunter', 5); expect(errors).toEqual([]);
});

test('d: a boss and small ones struck by a 刺客, frame by frame; a 飞刀 far off; in the smoke; the poison on a boss; felled as he is broken off', async ({ page }) => {
  await page.setViewportSize(VIEWPORTS.desktop); const errors = await open(page), where = (): Promise<[number, number][]> => page.evaluate(() => (window.__game.ents as E[]).filter((e) => e.foe).map((e) => [e.x, e.y]));
  // 快刺, 反撩 on a boss (that the rules know nothing of it: tests/draw/old313b.test.ts)
  await set(page, 'assassin', null, [['victor', 272]]); await page.keyboard.down('KeyX'); for (let i = 0; i < 24; i++) { await step(page, 1); await cell(page, 'stab', { x: 262, w: 96, h: 90 }); } await page.keyboard.up('KeyX'); await lay(page, 'stab', 12);
  await set(page, 'assassin', null, [['skeleton', 268], ['skeleton', 274]]); await page.keyboard.down('KeyX'); for (let i = 0; i < 18; i++) { await step(page, 1); await cell(page, 'near', { x: 262 }); } await page.keyboard.up('KeyX'); await lay(page, 'near', 9);
  await set(page, 'assassin', null, [], 200); await page.keyboard.down('KeyX'); await step(page, 5); await page.keyboard.up('KeyX'); for (let i = 0; i < 6; i++) { await step(page, 3); await cell(page, 'far', { x: 310, w: 260, h: 60 }); } await lay(page, 'far', 2);
  for (const br of ['raven', 'venom']) { await set(page, 'assassin', br, [['skeleton', 270], ['bandit', 214], ['victor', 300]]); await cast(page, 'smoke'); await step(page, 60); await cell(page, 'smoke', { x: 256, w: 180, h: 100 }); } await lay(page, 'smoke', 2);
  await set(page, 'assassin', 'raven'); await cast(page, 'smoke'); await step(page, 60); await cell(page, 'alone', { w: 180, h: 100 }); await lay(page, 'alone', 1);
  for (const boss of ['victor', 'selene', 'hawk']) { await set(page, 'assassin', 'venom', [[boss, 300], ['skeleton', 360]]); for (let i = 0; i < 4; i++) { await cast(page, 'jabs'); await step(page, 75); } await page.evaluate(() => { const G = window.__game; for (const e of G.ents as E[]) if (e.foe && e.kind !== 'boss') Object.assign(e, { x: 350 }); }); await step(page, 12); await cell(page, 'coat', { x: (await where())[0][0], w: 160, h: 110 }); } await lay(page, 'coat', 3);
  expect(await where()).toHaveLength(2);
  // broken off, and felled while the words are still up: only that he is down
  await set(page, 'assassin', null, [['hawk', 290]]); await page.evaluate(() => { const G = window.__game, e = (G.ents as E[]).find((o) => o.kind === 'boss'); Object.assign(e, { state: 'wind', st: 0.1, mv: Object.keys(G.D.bosses.hawk.attacks)[0], brkCd: 0 }); const hit = (): void => G.hitTarget(G.hero, e, { mult: 1, heavy: true, knock: 60, stun: 0.3 }, G.hero.x, 'atk3', 1); hit(); (window as E).__hit = () => { e.hp = 1; hit(); }; }); await step(page, 20); await page.screenshot({ path: `${SHOTS}/313b_broken.png` }); await page.evaluate(() => (window as E).__hit());
  await step(page, 24); await page.screenshot({ path: `${SHOTS}/313b_felled.png` }); expect(errors).toEqual([]);
});
