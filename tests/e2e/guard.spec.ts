import { test, expect, type Page } from '@playwright/test';
import { collectErrors, SHOTS, VIEWPORTS } from './helpers';

// BACKLOG 112: 格挡 pressed for real (its key on the desktop, a finger on its touch key on the phones) while a 修炼场 post
// hits back (`?dev&dojo`, Lv35, 学会全部技能): once just before the post's arm comes down (a 完美格挡: "格挡！", the
// slow-down with the edges darkened, guard.perfect), once held from the start of its wind-up (a held block: the arc in
// front, a short slide, guard.held). The game is frozen and stepped one frame at a time (the N key's stepper), so the
// timing does not depend on the machine. The rules are in tests/unit/guard.test.ts; the screenshots are for looking at.

/** Key code of skill `k`'s slot on the bar. */
const codeOf = (page: Page, k: string) => page.evaluate((id) => { const G = window.__game, i = G.bar().indexOf(id); return G.D.skillbar.keys[i]?.[0] as string | undefined; }, k);
/** The centre of the touch key for skill `k` (turning to its page first). */
async function touchKey(page: Page, k: string): Promise<{ x: number; y: number }> {
  // wait for the pad to show the bar (learnAll lands on the next drawn frame), or the count below can be 0 on the page the
  // key is on and the flip takes it away; after a flip, wait for the key itself (the boxes are only right once it is drawn)
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForFunction(() => !!document.querySelector('.b[data-p][data-k]'));
  if (!(await page.locator(`.b[data-k="${k}"]`).count())) {
    const old = await page.evaluate(() => document.querySelector<HTMLElement>('.b[data-p][data-k]')!.dataset.k);
    await page.locator('#bFlip').tap();
    await page.waitForFunction((o) => document.querySelector<HTMLElement>('.b[data-p][data-k]')?.dataset.k !== o, old);
  }
  const b = (await page.locator(`.b[data-k="${k}"]`).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
/** Puts the hero 30 px left of the 还手 post, facing it, and lets the post swing as soon as it can. */
const toPost = (page: Page) => page.evaluate(() => {
  const G = window.__game, p = G.ents.find((e: { kind: string }) => e.kind === 'post') as { x: number; y: number; cd: number }, h = G.hero;
  h.x = p.x - 30; h.y = p.y; h.face = 1; h.vx = 0; p.cd = 0;
});
const postNow = (page: Page) => page.evaluate(() => { const p = window.__game.ents.find((e: { kind: string }) => e.kind === 'post') as { state: string; st: number }; return { state: p.state, st: p.st }; });

for (const [tag, vp] of [['d', VIEWPORTS.desktop], ['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 格挡 — a 完美格挡 and a held block against the post's 还手`, async ({ browser }) => {
    const mobile = tag !== 'd';
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: mobile, isMobile: mobile }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await page.goto('./?dev&dojo');
    await page.waitForFunction(() => !!window.__game?.game.dojo);
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ lv: 35, sel: E.state().dojo.posts[0].id, post: { hitBack: true }, hero: { learnAll: true, infMp: true } }); });
    expect(await codeOf(page, 'guard'), '格挡 on the bar').toBeTruthy();
    const wind: number = await page.evaluate(() => window.__game.D.dojo.hitBack.mob.wind);
    const cdp = mobile ? await page.context().newCDPSession(page) : null;
    const key = mobile ? { ...(await touchKey(page, 'guard')), id: 0 } : null, code = (await codeOf(page, 'guard'))!;
    const down = async (): Promise<void> => { if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [key!] }); else await page.keyboard.down(code); };
    const up = async (): Promise<void> => { if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await page.keyboard.up(code); };
    const step = async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
    };
    const stepUntil = async (what: string, fn: () => boolean | Promise<boolean>): Promise<void> => {
      for (let n = 0; n < 600; n++) { if (await fn()) return; await step(); }
      throw new Error(`${what}: not within 600 frames`);
    };
    const guard = () => page.evaluate(() => window.__game.state().guard as { on: boolean; perfect: boolean; stun: number; slow: number });
    const counts = () => page.evaluate(() => window.__game.stats().guard as { perfect: number; held: number });

    // 完美格挡: pressed 0.1 s before the arm comes down
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await toPost(page);
    await stepUntil('the post winds up', async () => { const p = await postNow(page); return p.state === 'wind' && p.st >= wind - 0.1; });
    await down(); await step();
    expect((await guard()).perfect, 'in the 完美格挡 window').toBe(true);
    await stepUntil('the 完美格挡', async () => (await counts()).perfect >= 1);
    await up();
    expect(await page.evaluate(() => window.__game.hero.state)).not.toBe('guard'); // free at once
    expect((await guard()).slow).toBeGreaterThan(0);
    await step(4); // "格挡！" rises a little, the shards spread
    expect(await page.evaluate(() => window.__game.nums.some((n: { v: string }) => n.v === '格挡！'))).toBe(true);
    await page.screenshot({ path: `${SHOTS}/${tag}_112_perfect.png` });
    expect((await counts()).held).toBe(0);

    // the cooldown runs out, then held from the start of the next wind-up: a block from in front
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await page.waitForFunction(() => window.__game.hero.cds.guard <= 0 && window.__game.hero.state === 'idle');
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await stepUntil('the post is back at rest', async () => (await postNow(page)).state === 'idle');
    await toPost(page);
    await stepUntil('the next wind-up', async () => (await postNow(page)).state === 'wind');
    await down(); await step();
    await stepUntil('past the window', async () => { const g = await guard(); return g.on && !g.perfect; });
    const hp0: number = await page.evaluate(() => window.__game.hero.hp);
    await stepUntil('the block', async () => (await counts()).held >= 1);
    expect(await page.evaluate(() => window.__game.hero.state)).toBe('guard'); // not knocked down, still holding
    expect((await counts()).perfect).toBe(1);
    await step(2);
    const hp1: number = await page.evaluate(() => window.__game.hero.hp);
    expect(hp1).toBeLessThanOrEqual(hp0);
    await page.screenshot({ path: `${SHOTS}/${tag}_112_held.png` });
    await up(); await step(20);
    expect(await page.evaluate(() => window.__game.hero.state)).not.toBe('guard');
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await cdp?.detach();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

// BACKLOG 122 (SPEC M5 1a): on the phones, one finger holds 格挡 and another taps 翻滚: the roll comes out on that frame
// and the guard is over. On the desktop, a 完美格挡 in each branch's 觉醒 (screenshots: "格挡！" in the branch's colour,
// the bigger reaction) and the whole-screen star-white flash.
/** Steps the frozen game `n` frames (the N key's stepper). */
async function stepN(page: Page, n = 1): Promise<void> {
  for (let i = 0; i < n; i++) { await page.evaluate(() => { window.__game.game.stepN = 1; }); await page.waitForFunction(() => window.__game.game.stepN === 0); }
}
async function dojoAt(page: Page, lv: number): Promise<void> {
  await page.goto('./?dev&dojo');
  await page.waitForFunction(() => !!window.__game?.game.dojo);
  await page.evaluate((l) => { const E = window.__game; E.dojo.set({ lv: l, sel: E.state().dojo.posts[0].id, post: { hitBack: true }, hero: { learnAll: true, infMp: true } }); }, lv);
}

for (const [tag, vp] of [['l', VIEWPORTS.landscape], ['p', VIEWPORTS.portrait]] as const) {
  test(`${tag}: 122 one finger holds 格挡, another taps 翻滚: the roll comes out`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 2, hasTouch: true, isMobile: true }), page = await ctx.newPage();
    const errors = collectErrors(page, tag + ' ');
    await dojoAt(page, 35);
    const cdp = await page.context().newCDPSession(page);
    const g = { ...(await touchKey(page, 'guard')), id: 0 };
    const rb = (await page.locator('.b[data-a="roll"]').boundingBox())!, r = { x: rb.x + rb.width / 2, y: rb.y + rb.height / 2, id: 1 };
    await page.evaluate(() => { const h = window.__game.hero; h.backCd = 0; window.__game.game.frozen = true; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [g] });
    await stepN(page, 18); // 0.3 s: past the 完美格挡 window, held
    expect(await page.evaluate(() => window.__game.state().guard.on)).toBe(true);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [g, r] });
    await stepN(page);
    const s = await page.evaluate(() => { const h = window.__game.hero; return { state: h.state, mkey: h.mkey, on: window.__game.state().guard.on as boolean, cd: h.cds.guard as number }; });
    expect(s).toMatchObject({ state: 'move', mkey: 'roll', on: false });
    expect(s.cd).toBeGreaterThan(0.7);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.screenshot({ path: `${SHOTS}/${tag}_122_guard_roll.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
    await cdp.detach();
    expect(errors).toEqual([]);
    await ctx.close();
  });
}

test('d: 122 a 完美格挡 in each branch\'s 觉醒: "格挡！" in the branch\'s colour, the flash, the bigger reaction', async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: VIEWPORTS.desktop, deviceScaleFactor: 2 }), page = await ctx.newPage();
  const errors = collectErrors(page, 'd ');
  await dojoAt(page, 40);
  const AW = { blood: 'bloodStar', rune: 'commander', saint: 'swordField' } as const;
  const wind: number = await page.evaluate(() => window.__game.D.dojo.hitBack.mob.wind);
  for (const [b, k] of Object.entries(AW)) {
    await page.selectOption('#dkBranch', b);
    await page.evaluate(() => { const E = window.__game; E.dojo.set({ lv: 40, sel: E.state().dojo.posts[0].id, post: { hitBack: true }, hero: { learnAll: true, infMp: true } }); });
    const col: string = await page.evaluate((x) => window.__game.D.branches[x].col, b);
    // open the 觉醒技 for real, let the open move finish
    await page.keyboard.press((await codeOf(page, k))!);
    await page.waitForFunction(() => !!window.__game.state().awake && window.__game.hero.state === 'idle' && window.__game.hero.cds.guard <= 0);
    await page.evaluate(() => { window.__game.game.frozen = true; });
    await toPost(page);
    for (let n = 0; n < 600; n++) { const p = await postNow(page); if (p.state === 'wind' && p.st >= wind - 0.1) break; await stepN(page); }
    const code = (await codeOf(page, 'guard'))!;
    const p0: number = await page.evaluate(() => window.__game.stats().guard.perfect);
    await page.keyboard.down(code); await stepN(page);
    for (let n = 0; n < 60 && (await page.evaluate(() => window.__game.stats().guard.perfect)) <= p0; n++) await stepN(page);
    await page.keyboard.up(code);
    expect(await page.evaluate(() => window.__game.stats().guard.perfect), b).toBe(p0 + 1);
    expect(await page.evaluate(() => window.__game.state().guard.flash), `${b}: the flash`).toBeGreaterThan(0);
    await page.screenshot({ path: `${SHOTS}/d_122_perfect_flash_${b}.png` });
    await stepN(page, 4);
    const num = await page.evaluate(() => (window.__game.nums as { v: string; col?: string }[]).find((n) => n.v === '格挡！'));
    expect(num?.col, `${b}: "格挡！" in the branch's colour`).toBe(col);
    await page.screenshot({ path: `${SHOTS}/d_122_perfect_${b}.png` });
    await page.evaluate(() => { window.__game.game.frozen = false; });
  }
  expect(errors).toEqual([]);
  await ctx.close();
});
