import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';
import { strip, tap, yard } from './strips';

// BACKLOG 331: a 惩戒骑士's three of chapter two by real keys: 威压 and the small ones shaking; the pillars of 焚罪, higher the more there is; all five locks shut over one, 处刑 held with its notches lit, and down;
// one felled and the box; a boss; the 夜罚者 doing the three; the boxes; each of the three frame by frame (`331_judge_<action>.png`, `331_night_<action>.png`).
const code = (p: Page, k: string): Promise<string> => p.evaluate((s) => window.__game.D.skillbar.keys[(window.__game.bar() as (string | null)[]).indexOf(s)][0] as string, k);
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** A key, the move it brings, and its end. */
const use = async (page: Page, k: string): Promise<void> => { await page.keyboard.press(k); await expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('move'); await idle(page); };
/** The game held still the moment `f` is true, for a picture. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done) => { const ok = new Function('E', 'h', 'q', `return ${src}`) as (...a: any[]) => boolean, look = (): void => { const E = window.__game; if (ok(E, E.hero, E.state())) { E.game.frozen = true; done(); } else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/331_d_${name}.png`, clip: { x: 0, y: 0, width: 1280, height: 700 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}
const row = (page: Page, dx: number[], kind = 'skeleton', sins: string[][] = []): Promise<void> => page.evaluate(([at, k, ss]) => { const G = window.__game; G.dojo.clearFoes(); Object.assign(G.hero, { x: 300, face: 1, hp: G.hero.maxHp, mp: G.hero.maxMp }); for (const q of Object.keys(G.hero.cds)) G.hero.cds[q] = 0;
  at.forEach((d, i) => { G.dojo.spawn(k, { act: false }); const m = G.ents.at(-1); Object.assign(m, { x: 300 + d, y: G.hero.y + (d % 3) * 4, hp: 1e6, maxHp: 1e6, inv: 0, state: 'idle', face: -1 }); const live = G.ents.filter((e: any) => !e.dead && e.kind !== 'hero'); for (const s of ss[i] ?? []) G.status(live.indexOf(m), s, 30); }); }, [dx, kind, sins] as const);
const sinsOn = (page: Page): Promise<string[]> => page.evaluate(() => { const m = window.__game.ents.find((e: any) => !e.dead && (e.kind === 'golem' || e.kind === 'boss')); return ['feeble', 'break', 'bind', 'burn', 'fear'].filter((k) => m.fx[k] || m.noted?.[k]); });

test('d: 焚罪, 威压, 处刑 of a 惩戒骑士', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage(), errors = collectErrors(page, 'd ');
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible();
  await page.selectOption('#dkCls', { label: '骑士' }); await page.selectOption('#dkBranch', { label: '惩戒骑士' }); await page.locator('#dkBranch').blur(); await page.click('#dkToggle');
  await page.evaluate(() => { const G = window.__game; G.dojo.set({ lv: 30, hero: { learnAll: true } }); for (const e of G.ents) if (e.kind === 'post') e.remove = true; });
  const [bash, sunder, chains, burn, dread, verdict, avatar] = await Promise.all(['bash', 'sunder', 'chains', 'burnSin', 'dread', 'verdict', 'avatar'].map((k) => code(page, k)));
  await row(page, [50, 80, -60, 110]); await page.keyboard.press(dread); await shot(page, `h.mkey === 'dread' && h.mt > 0.26`, 'dread'); await idle(page); await shot(page, `h.state === 'idle'`, 'shaking'); expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.fx?.fear).length)).toBe(4);
  await row(page, [50, 90, 130, -60, 170], 'skeleton', [['feeble'], ['feeble', 'break'], ['feeble', 'break', 'bind'], ['feeble', 'break', 'bind', 'fear'], []]); await page.keyboard.press(burn); await shot(page, `h.mkey === 'burnSin' && h.mt > 0.34`, 'pillars'); await idle(page); expect(await page.evaluate(() => window.__game.ents.filter((e: any) => e.fx?.burn).length)).toBe(4);
  // all five by his own hand, then 处刑
  await row(page, [40], 'golem'); for (const k of [bash, sunder, chains, dread, burn]) { await page.evaluate(() => { const G = window.__game, m = G.ents.find((e: any) => e.kind === 'golem'); m.x = G.hero.x + 40; m.y = G.hero.y; }); await use(page, k); } expect(await sinsOn(page)).toEqual(['feeble', 'break', 'bind', 'burn', 'fear']);
  await page.keyboard.press(verdict); await shot(page, `h.mkey === 'verdict' && h.mt > 0.46`, 'verdict_up'); await shot(page, `h.mkey === 'verdict' && h.mt > 0.52`, 'verdict_down'); await idle(page); expect(await page.evaluate(() => window.__game.dojo.stats().moves.verdict.hits)).toBe(1);
  await row(page, [40]); await page.evaluate(() => { const G = window.__game; G.ents.at(-1).hp = 1; G.box(20); }); const was = 20; await use(page, verdict); expect(await page.evaluate(() => window.__game.state().box.v)).toBeGreaterThanOrEqual(Math.min(100, was + 15));
  await row(page, [70], 'hawk'); await use(page, dread); await page.keyboard.press(burn); await shot(page, `h.mkey === 'burnSin' && h.mt > 0.34`, 'boss'); await idle(page); expect(await sinsOn(page)).toEqual(['burn', 'fear']);
  await page.evaluate(() => window.__game.box(100)); await row(page, [60, 100, 150], 'skeleton', [['feeble', 'break'], ['feeble'], ['feeble', 'break', 'bind', 'fear']]); await page.keyboard.press(avatar); await expect.poll(() => page.evaluate(() => !!window.__game.state().night?.on)).toBe(true); await idle(page); await page.evaluate(() => window.__game.box(100)); await page.keyboard.press(burn); await shot(page, `h.mkey === 'burnSin' && h.mt > 0.34`, 'night_pillars'); await idle(page);
  await page.keyboard.press(verdict); await shot(page, `h.mkey === 'verdict' && h.mt > 0.52`, 'night_verdict'); await idle(page);
  await page.keyboard.press('KeyK'); await expect(page.locator('#ovSkills')).toContainText('处刑'); await page.waitForTimeout(150); await page.screenshot({ path: `${SHOTS}/331_d_skills.png` });
  expect(errors).toEqual([]); await ctx.close();
});

test('d: the three frame by frame, as himself and as the 夜罚者', async ({ browser }) => {
  const { page, errors } = await yard(browser, ''); await page.evaluate(() => { const G = window.__game; G.cls('knight'); G.branch('judge'); G.dojo.set({ lv: 30 }); G.dojo.set({ hero: { learnAll: true } }); });
  const clear = (): Promise<void> => page.evaluate(() => { const h = window.__game.hero; h.mp = h.maxMp; for (const q of Object.keys(h.cds)) h.cds[q] = 0; });
  for (const who of ['judge', 'night']) {
    if (who === 'night') { await idle(page); await clear(); await page.evaluate(() => window.__game.box(100)); await page.keyboard.press(await code(page, 'avatar')); await expect.poll(() => page.evaluate(() => !!window.__game.state().night?.on)).toBe(true); }
    for (const [k, n] of [['burnSin', 36], ['dread', 32], ['verdict', 60]] as const) { await idle(page); await clear(); if (who === 'night') await page.evaluate(() => window.__game.box(100)); await strip(page, who, { name: k, n, has: [k], keys: tap(await code(page, k)) }, 331); }
  }
  expect(errors).toEqual([]); await page.context().close();
});
