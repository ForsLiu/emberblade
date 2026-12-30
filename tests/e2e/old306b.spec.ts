import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 306b, on the desktop: a bubble gives way downward to the card of a skill just learnt; the head of a basic skill's info while of no branch; a skill's info stays where it is as
// the boss falls; no line of a status's info ends in a word or two on a row of their own; 连锁's count goes with its number. The screenshots (`306b-*`) are for looking at.
type E = any;
async function yard(page: Page, branch: string | null): Promise<void> {
  await page.setViewportSize(VIEWPORTS.desktop); await page.goto('./?dev&dojo'); await page.waitForFunction(() => !!window.__game?.hero); await page.click('#dkToggle');
  await page.evaluate((b) => { const G = window.__game; G.cls('mage'); G.dojo.set({ lv: 45, hero: { learnAll: true, infMp: true, noCd: true } }); G.branch(b); G.game.god = true; Object.assign(G.hero, { x: 170, y: 224, face: 1 }); }, branch);
}
const key = async (page: Page, k: string): Promise<void> => { await page.waitForFunction(() => window.__game.hero.state === 'idle'); await page.keyboard.press(await page.evaluate((s) => { const G = window.__game; if (!G.bar().includes(s)) G.save.bar[0] = s; return G.D.skillbar.keys[(G.bar() as (string | null)[]).indexOf(s)][0] as string; }, k)); };
/** Puts the mouse on the key of the first skill of the bar. */
const onKey = async (page: Page): Promise<void> => { await page.evaluate(() => new Promise<void>((done) => { requestAnimationFrame(() => requestAnimationFrame(() => done())); })); /* the bar drawn as it is now: until then the key stands where it was */ await page.waitForFunction(() => { const G = window.__game; return !!(G.keyRects as Record<string, E>)[G.save.bar[0]]; }); const at = await page.evaluate(() => { const G = window.__game, r = (G.keyRects as Record<string, E>)[G.save.bar[0]]; return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }); await page.mouse.move(at.x, at.y); await expect(page.locator('#skillTip')).toBeVisible(); };

test('a bubble goes under the card of a skill just learnt', async ({ page }) => {
  const errors = collectErrors(page); await yard(page, null); await page.evaluate(() => { window.__game.goto('play', 0); });
  await page.waitForFunction(() => window.__game.game.mode === 'play' && !window.__game.game.banner && window.__game.hero);
  await page.evaluate(() => { const G = window.__game; G.game.god = true; for (const e of G.ents) if (e !== G.hero) e.remove = true; const h = G.hero; Object.assign(h, { x: 240, y: 215 }); G.game.talk.length = 0; G.game.talk.push({ key: 'x', who: 'hero', text: '先往前走，别回头。', ent: h, t: 0, dur: 30 }); });
  await expect.poll(() => page.evaluate(() => !!window.__game.state().bubble)).toBe(true); await page.waitForTimeout(100); const box = (): Promise<{ y: number; h: number }> => page.evaluate(() => window.__game.state().bubble!), free = await box();
  await page.evaluate(() => { window.__game.game.card = { key: 'fireball', t: 0.5, rt: 1 }; }); await expect.poll(() => page.evaluate(() => !!window.__game.cardRect())).toBe(true); await page.waitForTimeout(120);
  const now = await box(), card = await page.evaluate(() => window.__game.cardRect()!); await page.screenshot({ path: `${SHOTS}/306b-bubble.png` }); expect(free.y).toBeLessThan(card.y + card.h); expect(free.y + free.h).toBeGreaterThan(card.y); expect(now.y).toBeGreaterThanOrEqual(card.y + card.h); expect(errors).toEqual([]);
});

test('of no branch: whose basic skill it is; the info of a skill keeps its place as the boss falls', async ({ page }) => {
  const errors = collectErrors(page); await yard(page, null); await page.evaluate(() => { const G = window.__game; const b = G.save.bar as (string | null)[]; b.fill(null); b[0] = 'fireball'; G.dojo.spawn('victor', { act: false }); }); await onKey(page);
  await expect(page.locator('#skillTip p').first()).toHaveText('元素师的基础技能 · 元素 · 魔法'); await page.waitForTimeout(150); const top = (): Promise<number> => page.evaluate(() => document.getElementById('skillTip')!.getBoundingClientRect().top), was = await top(); await page.screenshot({ path: `${SHOTS}/306b-basic.png` });
  await page.evaluate(() => { window.__game.game.boss.remove = true; }); await expect.poll(() => page.evaluate(() => !window.__game.bossBar)).toBe(true); await page.waitForTimeout(100); expect(await top()).toBe(was);
  await page.mouse.move(5, 600); await expect(page.locator('#skillTip')).toBeHidden(); await onKey(page); expect(await top()).toBeLessThan(was); expect(errors).toEqual([]);
});

test('no line of a long info ends in less than three signs on a row of their own', async ({ page }) => {
  const errors = collectErrors(page); await yard(page, 'element'); const short: string[] = []; let seen = 0;
  for (const k of ['fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'cycle', 'ray', 'starcall']) {
    await page.evaluate((s) => { const b = window.__game.save.bar as (string | null)[]; b.fill(null); b[0] = s; }, k); await page.mouse.move(5, 600); await expect(page.locator('#skillTip')).toBeHidden(); await onKey(page); await expect(page.locator('#skillTip .end').first()).toBeAttached();
    const l = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('#skillTip p')].map((p) => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), at: number[] = []; for (let n = w.nextNode(); n; n = w.nextNode()) for (let i = 0; i < n.textContent!.length; i++) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 1); at.push(Math.round(r.getBoundingClientRect().top)); } const rows = new Set(at).size; return { t: p.textContent!, rows, last: at.filter((y) => Math.abs(y - at.at(-1)!) < 4).length }; }));
    for (const q of l) if (q.rows > 1) { seen++; if (q.last < 3) short.push(`${q.t} (${q.last})`); }
  }
  expect(short).toEqual([]); expect(seen).toBeGreaterThan(0); expect(errors).toEqual([]);
});

test('连锁 down a row by real keys; the three before and after for looking at', async ({ page }) => {
  const errors = collectErrors(page); await yard(page, 'element'); await page.evaluate(() => { const G = window.__game; for (let i = 0; i < 4; i++) G.dojo.post({ size: 'mob' }); G.ents.filter((e: E) => e.kind === 'post').forEach((e: E, i: number) => { e.post.hx = e.x = 230 + i * 34; e.post.hy = e.y = 224 + [0, 6, -6, 5, -4][i]; }); });
  await key(page, 'icicle'); await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.fx?.slow).length)).toBe(5); await page.evaluate(() => { Object.assign(window.__game.hero, { x: 170, y: 224, face: 1 }); }); await key(page, 'strike');
  await page.waitForFunction(() => { const G = window.__game; if (G.nums.filter((n: E) => n.kind === 'chain' && n.t < 0.6).length < 2) return false; G.game.frozen = true; return true; }, undefined, { polling: 'raf' }); await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/306b-chain.png` });
  await page.evaluate(() => { window.__game.game.frozen = false; }); for (const b of [null, 'element', 'summon', 'chrono']) { await page.evaluate((v) => { const G = window.__game; G.branch(v); Object.assign(G.hero, { x: 120, y: 236, face: 1 }); }, b); await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/306b-${b ?? 'none'}.png` }); } expect(errors).toEqual([]);
});
