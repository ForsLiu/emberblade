import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 305d: the three of the 刺客, by real keys: every status of theirs says what it is under the mouse; a picture of every skill and 觉醒.
type E = any;
const OWN = { raven: ['slipBehind', 'hookChain', 'imprint', 'linkChain', 'decoy', 'shadowKill', 'twinShade'], venom: ['fang', 'sand', 'acid', 'detonate', 'numbDart', 'rend', 'nest'], hunter: ['beartrap', 'arrowRain', 'brand', 'blastTrap', 'campfire', 'fullDraw', 'hunt'] } as const;
const COMMON = ['sweep', 'smoke', 'knifeFan', 'jabs'];
type Br = keyof typeof OWN;
const idle = (page: Page): Promise<void> => expect.poll(() => page.evaluate(() => window.__game.hero.state)).toBe('idle');
/** The 修炼场 as a Lv 40 刺客 of branch `br`, two skeletons that do nothing before him. */
async function yard(page: Page, br: Br): Promise<(k: string) => Promise<void>> {
  await page.goto('./?dev&dojo'); await expect(page.locator('#dojo')).toBeVisible(); await page.selectOption('#dkCls', { label: '刺客' }); await page.click('#dkToggle');
  await page.evaluate(([b, bar]) => {
    const G = window.__game; G.dojo.set({ lv: 40, hero: { learnAll: true, infMp: true } }); G.branch(b); G.save.bar.splice(0, 14, ...(bar as unknown as never[]), ...Array(14 - bar.length).fill(null)); G.game.god = true;
    for (const e of G.ents) if (e.kind === 'post') e.remove = true; for (let i = 0; i < 2; i++) G.dojo.spawn('skeleton', { act: false });
  }, [br, [...OWN[br], ...COMMON]] as const);
  await expect.poll(() => page.evaluate(() => window.__game.ents.filter((e: E) => e.kind === 'skeleton' && e.state !== 'spawn').length)).toBe(2); await place(page);
  return async (k) => {
    await idle(page); const [c, code] = await page.evaluate((q) => { const G = window.__game, h = G.hero; h.cds[q] = 0; return [h.cast as number, G.D.skillbar.keys[G.bar().indexOf(q)][0] as string] as const; }, k);
    await page.keyboard.down(code); if (k === 'fullDraw') return; /* (it counts as a cast once let go) */ await expect.poll(() => page.evaluate(() => window.__game.hero.cast)).toBeGreaterThan(c); await page.keyboard.up(code);
  };
}
const place = (page: Page): Promise<void> => page.evaluate(() => { const G = window.__game; Object.assign(G.hero, { x: 340, y: 232, face: 1 }); G.ents.filter((e: E) => e.kind === 'skeleton').forEach((e: E, i: number) => Object.assign(e, { x: 385 + i * 34, y: 230 + i * 8, face: -1, hp: 1e7, maxHp: 1e7 })); });
/** Freezes the game once `f` holds, for a picture, then lets it go on. */
async function shot(page: Page, f: string, name: string): Promise<void> {
  await page.evaluate((src) => new Promise<void>((done, no) => { const ok = new Function('G', 'h', `return ${src}`) as (g: E, h: E) => boolean, t0 = performance.now(), look = (): void => { const G = window.__game; if (ok(G, G.hero)) { G.game.frozen = true; done(); } else if (performance.now() - t0 > 6000) no(new Error('never: ' + src)); else requestAnimationFrame(look); }; look(); }), f);
  await page.waitForTimeout(60); await page.screenshot({ path: `${SHOTS}/305d_${name}.png`, clip: { x: 240, y: 330, width: 640, height: 300 } }); await page.evaluate(() => { window.__game.game.frozen = false; });
}

for (const br of Object.keys(OWN) as Br[]) test(`d: ${br}: a picture of every skill of his`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, br);
  const all = [...COMMON.filter((k) => k !== 'smoke'), ...OWN[br]]; all.splice(-1, 0, 'smoke'); // (he hides in it for a while)
  for (const k of all) {
    await place(page); if (k === 'detonate') { await key('sand'); await idle(page); await key('fang'); }
    await key(k); const code = await page.evaluate((q) => window.__game.D.skillbar.keys[window.__game.bar().indexOf(q)][0] as string, k);
    if (k === 'fullDraw') { await page.waitForFunction(() => window.__game.hero.state === 'charge'); await page.waitForTimeout(250); await shot(page, `h.state === 'charge'`, `${br}_${k}`); await page.waitForTimeout(700); await shot(page, `h.state === 'charge'`, `${br}_${k}0`); await page.keyboard.up(code); await shot(page, `h.state === 'move' && h.mt > 0.04`, `${br}_${k}1`); }
    else { const at = await page.evaluate((q) => { const S = window.__game.D.skills[q]; return (S.hits?.[0]?.t ?? S.dur * 0.3) as number; }, k); await shot(page, `h.mkey !== '${k}' || h.mt >= ${at + 0.03}`, `${br}_${k}0`); await shot(page, `h.mkey !== '${k}' || h.mt >= ${at + 0.15}`, `${br}_${k}1`); if (k === 'acid') { await page.waitForTimeout(450); await shot(page, 'true', `${br}_${k}2`); } }
    await idle(page); if (k === 'smoke') await page.waitForFunction(() => !(window.__game.statusesOn() as E[]).some((s) => s.id === 'smoke'), undefined, { timeout: 12_000 }); // (out of it before the next)
  }
  const awake = OWN[br].at(-1)!; await key(awake); if (br === 'venom') await shot(page, 'G.state().tide?.u > 0.35 && G.state().tide.t > 0', `${br}_tide`); else await shot(page, `h.mkey === '${awake}' && h.mt > 0.9`, `${br}_last0`); await shot(page, `h.mkey !== '${awake}' || h.mt > 1.5`, `${br}_last1`);
  expect(await page.evaluate(() => window.__game.state().awake?.released ?? true)).toBe(true); expect(errors).toEqual([]); await ctx.close();
});

/** How each status of theirs comes on, and words its box must have. */
const STATUS: Record<Br, { casts: string[]; want: Record<string, string[]> }> = {
  raven: { casts: ['imprint', 'decoy', 'smoke', 'twinShade'], want: { knives: ['腰上还有'], imprint: ['还剩', '跳回去'], decoy: ['影子还站', '40%'], smoke: ['小怪找不着你'], awake: ['影缚', '解放「影葬」'] } },
  venom: { casts: ['fang', 'sand', 'smoke', 'nest'], want: { knives: ['腰上还有'], venom: ['层毒', '2 种异常'], smoke: ['小怪找不着你'], awake: ['毒巢', '解放「瘟疫之潮」'] } },
  hunter: { casts: ['brand', 'beartrap', 'campfire', 'smoke', 'hunt'], want: { knives: ['箭袋里还有'], prey: ['猎物身上还没有箭'], campfire: ['还烧', '每秒回'], smoke: ['小怪找不着你'], awake: ['围猎', '解放「终猎」'] } },
};
for (const br of Object.keys(OWN) as Br[]) test(`d: ${br}: the mouse over each status of his says what it is`, async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop }), page = await ctx.newPage(), errors = collectErrors(page, 'd '), key = await yard(page, br), { casts, want } = STATUS[br]; await page.mouse.move(5, 700);
  for (const k of casts) { await place(page); await key(k); } await idle(page); await expect(page.locator('#skillTip')).toBeHidden(); await page.evaluate(() => { window.__game.game.frozen = true; });
  const on = await page.evaluate(() => { const G = window.__game, l = (q: { id: string }[]): string[] => q.map((s) => s.id).sort(); return { on: l(G.statusesOn()), drawn: l(G.hudStates) }; }); expect(on.drawn, 'every status on has its place on the HUD').toEqual(on.on); expect(on.on).toEqual(Object.keys(want).sort());
  for (const [id, words] of Object.entries(want)) {
    const m = await page.evaluate((k) => (window.__game.hudStates as E[]).find((s) => s.id === k), id); await page.mouse.move(m.x + m.w / 2, m.y + m.h / 2); await expect.poll(() => page.evaluate(() => window.__game.tip.st?.id)).toBe(id);
    const tip = page.locator('#skillTip'), text = (await tip.innerText()); console.log(`[305d] ${br} ${id}: ${text.replaceAll('\n', ' / ')}`); for (const w of words) expect(text).toContain(w); expect(text).not.toMatch(/[{}]|NaN|undefined/);
    const b = (await tip.boundingBox())!; expect(b.y + b.height, id).toBeLessThanOrEqual(720); expect(b.x, `${id}: clear of the HUD's rows`).toBeGreaterThan(m.x + m.w); expect(b.width, id).toBeLessThanOrEqual(641); await page.screenshot({ path: `${SHOTS}/305d_tip_${br}_${id}.png` });
  }
  expect(errors).toEqual([]); await ctx.close();
});
