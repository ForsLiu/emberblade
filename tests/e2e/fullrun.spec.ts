import { test, expect, type Page } from '@playwright/test';
import { collectErrors, cutInvitation, departTo, fastFights, keepInvitation, leaveTrain, newMobilePage, openGame, pickMaster, pressSkill, SHOTS, wearFromBag, tryMasters, VIEWPORTS, walkTo } from './helpers';

// BACKLOG 100 — the M3.6 gate (SPEC “M3.6 验收·自动”, first item): in 黄铜大厅, once 剑气斩's star core is absorbed, the
// real key (touch button) of its slot casts it at the training post; before 拜师 all six basic skills (裂骨斩, 冰魂阵,
// 拔刀术, 夺血, 炎魂阵, 剑气斩) were used; after 拜师 (and after the credits) the real buttons play 黄铜大厅 once more: the
// master's skill (暴走 / 降灵 / 换剑) used at least twice, the other branches' four basic skills neither on the bar nor used.
// BACKLOG 89 — 拜师 moved to the end of chapter 1 (SPEC M3.6 5.): after 灰烬林 the 训练场 is for trying only (real keys walk
// up to the three masters and cast the skill each lends; the board by the door is up; the door leads back to 落星镇, no
// 拜师 panel); 发条矿场 opens with no branch; 黄铜大厅's first clear at Lv 20 leads to the 训练场 (乌尔夫: m36.ready), the
// door opens 拜师, after picking the door leads to the gate scene. Below Lv 20 there the gate comes first, then one replay
// of 黄铜大厅 with the real buttons and 拜师 from 落星镇's 训练场 button. Before 拜师 the three skills the levels teach (裂骨斩,
// 冰魂阵, 拔刀术) were each used; 拜师 at Lv 20–21. The 训练场 leg is read before its door and has the change of outfit in maxLock.
// BACKLOG 74 — the M3.5 gate (SPEC “M3.5 验收·自动”, first item) on top of the M3 run below: below a dungeon's entry
// level the real buttons replay the highest open one, at most once per dungeon; back in 落星镇 after every trip the real
// equipment panel puts on the best piece per slot (highest 档位, then grade, then enhance; at least one slot other than
// weapon and top gets worn); 旧矿坑 → lock a piece; after 灰烬林 蒂莉's stall sells one piece and buys it back (bag, gold
// as before), the forge's 分解 tab breaks pieces until the 材料 button can pay and it pays one enhance; then a reload
// keeps level, EXP, the nine slots, the bag (locks, enhance, fails), materials and 回购. At the end: Lv 19–21, all eight
// lit, every leg's maxLock ≤ 3 s and the legs' lvUps add up to the level − 1.
// BACKLOG 59 — the M3 gate (SPEC “M3 验收·自动”, first item; built on the M2 gate of BACKLOG 39) as one continuous run per
// screen: 选择角色 → 新建角色 → 起名 (a name that is not 诺瓦) → 选职业 (a 后续版本 card does nothing; 剑士) → opening lines →
// 黑泥洼 → wear a dropped piece → 旧矿坑 (布鲁诺 lit) → forge once → reload, 继续 keeps everything → 灰烬林: fall once, 再来
// starts from room 1 → clear it → 训练场 (real keys walk up to all three masters and hit the post with the skill each lends, the door opens
// 拜师; desktop picks 血刃, landscape 灵阵师, portrait 剑圣) → 发条矿场 (again if 芬恩 or 莉拉 is still in a cart) → 黄铜大厅
// (desktop: walk into the seat first, read 《招牌》, go back, then fight) → 镇门「请帖」 (desktop cut, landscape keep, portrait
// cut) → 第一章结尾 → credits → title; 0 console errors. At the end: the save's branch is this run's, all eight people lit
// in the save, the per-dungeon `stats().lit` add up to 8, every `stats().maxLock` ≤ 3 s (训练场 and both star cores
// included), each of the four common skills was used at least once over the five dungeons, and the three basic skills
// the levels teach were each used at least once before 拜师 (BACKLOG 100 rewrites this run for the M3.6 flow).
// Every fight is played by the auto-fighter with the shipped numbers (guard on: HP stays at 50% or more); naming, the
// class, the master, every scene change, equip, forge, retry, the seat, the letter and the ending go through real buttons
// or real keys / taps.

const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
const SKILLS = ['rise', 'arc', 'meteor', 'spin']; // 挑天斩, 弧光斩, 坠星斩, 旋刃 (data/skills.json; by id since BACKLOG 83)
const MAX_LOCK = 3;
/** The 训练场 leg after 拜师 has the 0.8 s change of outfit in its maxLock (`train.lock`; BACKLOG 102). */
const PICK_LOCK = 0.7;
/** The six basic branch skills (the levels' three, BACKLOG 85; the star cores' three, BACKLOG 86): each used before 拜师 (SPEC M3.6 验收). */
const BASIC_SKILLS = ['cleave', 'iceCircle', 'draw', 'drain', 'fireCircle', 'slash'];
/** Per branch: its two basic skills and the skill its master gives (data/skills.json `school`, `from.master`). */
const OWN = { blood: { basic: ['cleave', 'drain'], sign: 'frenzy' }, rune: { basic: ['iceCircle', 'fireCircle'], sign: 'possess' }, saint: { basic: ['draw', 'slash'], sign: 'swap' } } as const;
/** After 拜师, the one trip through 黄铜大厅 uses the master's skill at least this often (SPEC M3.6 验收). */
const SIGN_USES = 2;
const MAX_REPLAYS = 1; // per dungeon, for the level (SPEC M3.5 验收)
/** The level at 拜师 (SPEC M3.6 验收: 20 to 21) and at the end. */
const LV_PICK = [20, 21];

const st = (page: Page) => page.evaluate(() => window.__game.state());
const snap = (page: Page) => page.evaluate(() => {
  const G = window.__game, s = G.state();
  return {
    cleared: G.save.cleared, gold: s.gold, name: s.name, lv: s.lv, exp: s.exp, worn: s.worn, mats: s.mats, buyback: s.buyback,
    // the whole bag entries: id, enhance level, fails, lock
    bag: JSON.parse(JSON.stringify(G.save.bag)).map((b: Record<string, unknown>) => ({ id: b.id, lv: b.lv, fails: b.fails, lock: !!b.lock })),
  };
});

/** `learned` (BACKLOG 85): each skill learned on this leg, `id@room` (1-based) or `id@结算`. */
interface Leg { where: string; lit: number; litWho: string[]; maxLock: number; lvUps: number; uses: Record<string, number>; learned: string[] }

/** Reads this run's stats at the result panel (or the gate): who was lit, the longest lock, the skill uses. */
async function leg(page: Page, where: string, minLock = 0): Promise<Leg> {
  const s = await page.evaluate(() => window.__game.stats());
  // the 训练场 leg: the change of outfit (`train.lock` 0.8 s) is in it (BACKLOG 102)
  if (minLock) expect(s.maxLock, `${where}: maxLock ${s.maxLock} has the change of outfit`).toBeGreaterThanOrEqual(minLock);
  const uses: Record<string, number> = {};
  for (const [k, m] of Object.entries(s.moves as Record<string, { uses: number }>)) uses[k] = m.uses;
  expect(s.maxLock, `${where}: maxLock ${s.maxLock}`).toBeLessThanOrEqual(MAX_LOCK);
  const learned = (s.learned as { k: string; room: number; result: boolean }[]).map((l) => `${l.k}@${l.result ? '结算' : l.room + 1}`);
  return { where, lit: s.lit, litWho: s.litWho, maxLock: s.maxLock, lvUps: s.lvUps ?? 0, uses, learned };
}

/**
 * In 落星镇: the real equipment panel puts on, per slot, the best piece the level allows (highest 档位, then grade, then
 * enhance level), if it beats the worn one. Returns the slots changed.
 */
async function wearBest(page: Page, tap: boolean): Promise<string[]> {
  const picks: [string, number][] = await page.evaluate(() => {
    const G = window.__game, s = G.save, D = G.D, lv = G.state().lv;
    const key = (i: number) => { const b = s.bag[i], q = D.equipment[b.id]; return q.lv * 1000 + q.tier * 100 + b.lv; };
    const out: [string, number][] = [];
    for (const slot of Object.keys(s.worn)) {
      let best = s.worn[slot] as number, bk = best >= 0 ? key(best) : -1;
      s.bag.forEach((b: { id: number }, i: number) => { const q = D.equipment[b.id]; if (q.slot === slot && q.lv <= lv && key(i) > bk) { best = i; bk = key(i); } });
      if (best !== s.worn[slot]) out.push([slot, best]);
    }
    return out;
  });
  if (!picks.length) return [];
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  await (tap ? page.tap('#ovTown button[data-act="equip"]') : page.click('#ovTown button[data-act="equip"]'));
  await expect(page.locator('#ovEquip')).toHaveClass(/show/);
  for (const [, i] of picks) await wearFromBag(page, i, tap);
  const worn = (await st(page)).worn;
  for (const [slot, i] of picks) expect(worn[slot], `${slot} worn`).toBe(i);
  await (tap ? page.tap('#ovEquip button[data-act="panelBack"]') : page.click('#ovEquip button[data-act="panelBack"]'));
  await expect(page.locator('#ovTown')).toHaveClass(/show/);
  return picks.map(([slot]) => slot);
}

/** A bag index that may be sold or broken: not worn, not locked, not 史诗 (none: -1). */
const spare = (page: Page, tier = -1) => page.evaluate((t) => {
  const s = window.__game.save, D = window.__game.D, worn = Object.values(s.worn);
  return s.bag.findIndex((b: { id: number; lock?: boolean }, i: number) => !worn.includes(i) && !b.lock && D.equipment[b.id].tier < 4 && (t < 0 || D.equipment[b.id].tier === t));
}, tier);
/**
 * The tier with the most spare pieces (ties: the higher): the 材料 button pays with one grade only, so breaking pieces of
 * mixed tiers can leave too few of every grade (the portrait run once broke all seven spares that way, BACKLOG 85).
 */
const spareTier = (page: Page) => page.evaluate(() => {
  const s = window.__game.save, D = window.__game.D, worn = Object.values(s.worn), n = [0, 0, 0, 0];
  s.bag.forEach((b: { id: number; lock?: boolean }, i: number) => { const t = D.equipment[b.id].tier; if (!worn.includes(i) && !b.lock && t < 4) n[t]++; });
  return n.lastIndexOf(Math.max(...n));
});

/**
 * Lets the auto-fighter play the current dungeon to the result panel (all rooms, boss included). `walk`: the walking bot
 * (real inputs, BACKLOG 23), which interrupts 大工头's 冲压 far more often than the fast one (16 of 20 seeds free both
 * captives in one visit, against 6 of 20).
 */
async function autoClear(page: Page, limit = 300_000, style: 'fast' | 'walk' = 'fast'): Promise<void> {
  await page.evaluate((s) => window.__game.auto(true, { style: s }), style);
  await expect.poll(async () => (await st(page)).mode, { timeout: limit, intervals: [500] }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
}

/**
 * 黄铜大厅 with the seat (SPEC: at least one of the three runs sits first): the auto-fighter clears the rooms before the
 * boss room and is switched off the moment the door opens; real arrow keys walk through the door and into the empty seat;
 * 《招牌》 shows, its real button goes back to before sitting; then the auto-fighter wakes 鲍尔 and fights.
 */
async function sitThenFight(page: Page, tag: string, tap: boolean): Promise<void> {
  const boss = (await st(page)).rooms - 1;
  await page.evaluate((last) => new Promise<void>((done) => {
    const G = window.__game;
    G.auto(true, { style: 'fast' });
    const check = () => { if (G.game.room === last - 1 && G.game.doorOpen) { G.auto(false); done(); } else requestAnimationFrame(check); };
    check();
  }), boss);
  // real keys: through the door
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.__game.game.room), { timeout: 20_000 }).toBe(boss);
  await page.keyboard.up('ArrowRight');
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 10_000 }).toBe('seated');
  const seat = await page.evaluate(() => { const s = window.__game.ents.find((e: any) => e.prop?.kind === 'seat'); return { x: s.x, y: s.y }; });
  await walkTo(page, seat.x, seat.y);
  await expect(page.locator('#ovSign')).toHaveClass(/show/, { timeout: 4000 });
  await expect(page.locator('#sgTitle')).toHaveText('《招牌》');
  await page.screenshot({ path: `${SHOTS}/${tag}_full_sign.png` });
  expect(await page.evaluate(() => window.__game.save.flags.sat_down)).toBe(true);
  await page.click('#sgBack');
  await expect(page.locator('#ovSign')).not.toHaveClass(/show/);
  await expect.poll(() => page.evaluate(() => window.__game.game.boss?.state ?? null), { timeout: 10_000 }).toBe('seated');
  await coreThenSlash(page, tap);
}

/**
 * 黄铜大厅's boss fight (SPEC M3.6 验收): the auto-fighter beats 鲍尔 and is switched off the moment 剑气斩's star core is
 * absorbed and the training post stands; real arrow keys walk up to the post, the real key (touch button) of 剑气斩's
 * slot casts it once (once the MP allows); then the auto-fighter walks out to the result panel.
 */
async function coreThenSlash(page: Page, tap: boolean, limit = 480_000): Promise<void> {
  const last = (await st(page)).rooms - 1;
  await page.evaluate((r) => new Promise<void>((done) => {
    const G = window.__game;
    G.auto(true, { style: 'fast' });
    const check = () => {
      const g = G.game, post = G.ents.find((e: any) => e.kind === 'dummy' && !e.dead);
      if (g.room === r && post && !g.absorb && G.state().skills.includes('slash')) { G.auto(false); done(); } else requestAnimationFrame(check);
    };
    check();
  }), last);
  const post = (await st(page)).dummy;
  const before: number = await page.evaluate(() => window.__game.stats().moves.slash?.uses ?? 0);
  await walkTo(page, post.x - 120, post.y);
  await page.evaluate(() => { window.__game.hero.face = 1; });
  const cost: number = await page.evaluate(() => window.__game.D.skills.slash.mp);
  await expect.poll(() => page.evaluate(() => window.__game.hero.mp), { timeout: 30_000 }).toBeGreaterThanOrEqual(cost);
  await pressSkill(page, 'slash', tap);
  await expect.poll(() => page.evaluate(() => window.__game.stats().moves.slash?.uses ?? 0), { timeout: 5_000 }).toBe(before + 1);
  await page.evaluate(() => window.__game.auto(true, { style: 'fast' }));
  await expect.poll(async () => (await st(page)).mode, { timeout: limit, intervals: [500] }).toBe('result');
  await page.evaluate(() => window.__game.auto(false));
  await expect(page.locator('#ovResult')).toHaveClass(/show/);
}

/**
 * BACKLOG 61 / 74: below dungeon `i`'s entry level, the real 出发 button and the highlighted (highest open) dungeon replay it
 * (at most MAX_REPLAYS times, then the level must be reached); the locked one shows 需要 Lv. Returns the dungeons replayed, by name.
 */
async function levelFor(page: Page, i: number, tap: boolean, legs: Leg[], shot: string): Promise<string[]> {
  const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
  const need: number = await page.evaluate((d) => window.__game.D.dungeons[d].lv, i), done: string[] = [];
  for (let n = 0; n < MAX_REPLAYS && (await st(page)).lv < need; n++) {
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await press('#ovTown button[data-act="depart"]');
    await expect(page.locator('#ovSelect')).toHaveClass(/show/);
    const locked = page.locator(`#dgList button[data-dg="${i}"]`);
    await expect(locked).toBeDisabled();
    await expect(locked).toHaveAttribute('data-lock', `需要 Lv ${need}`);
    if (!n && shot) await page.screenshot({ path: `${SHOTS}/${shot}_need_lv${i}.png` });
    const at = Number(await page.locator('#dgList button.pri').getAttribute('data-dg'));
    expect(at).toBeLessThan(i);
    await press('#dgList button.pri');
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    await autoClear(page);
    const where = (await page.evaluate((d) => window.__game.D.dungeons[d].name, at)) as string;
    legs.push(await leg(page, `${where}（为等级重打）`)); done.push(where);
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await wearBest(page, tap);
  }
  expect((await st(page)).lv, `Lv ${need} for dungeon ${i} after at most ${MAX_REPLAYS} replay`).toBeGreaterThanOrEqual(need);
  return done;
}

const RUNS = [
  { tag: 'd', vp: VIEWPORTS.desktop, tap: false, seed: 101, name: '阿星', sit: true, letter: 'cut', branch: 'blood' },
  { tag: 'm_land', vp: VIEWPORTS.landscape, tap: true, seed: 202, name: '小灯', sit: false, letter: 'kept', branch: 'rune' },
  { tag: 'm_port', vp: VIEWPORTS.portrait, tap: true, seed: 303, name: '星火', sit: false, letter: 'cut', branch: 'saint' },
] as const;

for (const { tag, vp, tap, seed, name, sit, letter, branch } of RUNS) {
  test(`${tag}: M3.6 gate (${branch}) — name → five dungeons${sit ? ' (seat first)' : ''} → gate (${letter}) → chapter end → credits → title`, async ({ browser }) => {
    test.setTimeout(1_800_000);
    const { ctx, page } = tap ? await newMobilePage(browser, vp) : await (async () => { const c = await browser.newContext({ viewport: vp }); return { ctx: c, page: await c.newPage() }; })();
    const errors = collectErrors(page, `${tag} `);
    const press = (sel: string) => (tap ? page.tap(sel) : page.click(sel));
    const legs: Leg[] = [];
    await openGame(page);
    await fastFights(page);
    await page.evaluate((n) => window.__game.seed(n), seed);

    // 新游戏 → 起名 (typed into the real input) → three opening lines → 落星镇
    await expect(page.locator('#tCont')).toBeHidden();
    await press('#ovTitle button[data-act="new"]');
    await press('#rsCards [data-new]');
    await expect(page.locator('#ovName')).toHaveClass(/show/);
    await page.locator('#nmInput').fill(name);
    await press('#ovName button[data-act="nameOk"]');
    // 选职业: a 后续版本 card does nothing (aria-disabled, so the real click needs force); 剑士 stays picked and is confirmed
    await expect(page.locator('#ovClass')).toHaveClass(/show/);
    const shut = page.locator('#clsCards [data-cls="gunner"]');
    await expect(shut).toHaveAttribute('aria-disabled', 'true');
    if (tap) await shut.tap({ force: true }); else await shut.click({ force: true });
    await expect(page.locator('#ovClass')).toHaveClass(/show/);
    await expect(page.locator('#clsCards .on')).toHaveAttribute('data-cls', 'swordsman');
    await press('#ovClass button[data-act="classOk"]');
    for (let n = 0; n < 3; n++) { await expect(page.locator('#ovStory')).toHaveClass(/show/); await press('#ovStory'); }
    await expect(page.locator('#townName')).toHaveText('落星镇');
    expect((await st(page)).name).toBe(name);

    // 1) 黑泥洼: every room fought; the result lists what was picked up, and it is all in the bag; the recap opens with the name
    await departTo(page, 0, tap);
    await autoClear(page);
    legs.push(await leg(page, '黑泥洼'));
    const loot1: number[] = (await st(page)).loot;
    expect(loot1.length, 'the boss always drops something').toBeGreaterThan(0);
    await expect(page.locator('#rLine')).toContainText('黑泥洼');
    await expect(page.locator('#rLine')).toContainText(name);
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    expect((await st(page)).bag.length).toBe(1 + loot1.length);

    // wear a dropped piece (bag 0 is the worn 守灯人的旧剑; a second copy of it can drop, so pick another piece)
    const s0 = await st(page);
    // one the hero's level allows (BACKLOG 63: the boss's Lv5 pieces need Lv5)
    const need = await page.evaluate(() => window.__game.D.equipment.map((e: { lv: number }) => e.lv));
    const pick = s0.bag.findIndex((id: number, i: number) => i > 0 && id !== 0 && need[id] <= s0.lv);
    expect(pick, 'a dropped piece other than 守灯人的旧剑 that fits the level').toBeGreaterThan(0);
    await press('#ovTown button[data-act="equip"]');
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await wearFromBag(page, pick, tap);
    const s1 = await st(page);
    expect(Object.values(s1.worn), 'the dropped piece is worn').toContain(pick);
    // all the stats: a Lv1 ring (BACKLOG 65 drops them in 黑泥洼) gives only cooldown reduction, not attack, HP or crit
    expect(s1.stats).not.toEqual(s0.stats);
    await page.screenshot({ path: `${SHOTS}/${tag}_full_equip.png` });
    await press('#ovEquip button[data-act="panelBack"]');
    await wearBest(page, tap);

    // the forge is not open yet: 布鲁诺 is still a grey statue in 旧矿坑 (BACKLOG 26)
    await expect(page.locator('#bForgePanel')).toBeDisabled();
    await expect(page.locator('#townNote')).toHaveText('铁匠铺还没开张。');

    // 2) 旧矿坑 opened by the first clear (and the level, BACKLOG 61); the auto-fighter lights 布鲁诺 in room 2
    const grind: string[] = [];
    grind.push(...await levelFor(page, 1, tap, legs, tag));
    await departTo(page, 1, tap);
    await autoClear(page);
    legs.push(await leg(page, '旧矿坑'));
    await expect(page.locator('#rLine')).toContainText('旧矿坑');
    expect((await st(page)).flags.rescued.bruno, '布鲁诺 lit in room 2').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await wearBest(page, tap);

    // the forge is open now: forge the worn weapon once (gold from the debug hook if the runs did not bring enough)
    await expect(page.locator('#townNote')).toHaveText('');
    await page.evaluate(() => window.__game.addGold(500));
    await press('#ovTown button[data-act="forgePanel"]');
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    await press('#bForge');
    await expect(page.locator('#fMsg')).toHaveText(/强化成功/);
    expect((await st(page)).wlv).toBe(1);
    await press('#ovForge button[data-act="town"]');

    // lock a spare piece with the real 上锁 button (it stays locked through the reload below; nothing sells or breaks it)
    const lockAt = await spare(page);
    expect(lockAt, 'a spare piece to lock').toBeGreaterThanOrEqual(0);
    await press('#ovTown button[data-act="equip"]');
    await expect(page.locator('#ovEquip')).toHaveClass(/show/);
    await press(`#eqBag button[data-bag="${lockAt}"]`);
    await press('#eqLock');
    await expect.poll(() => page.evaluate((k) => !!window.__game.save.bag[k].lock, lockAt)).toBe(true);
    await press('#ovEquip button[data-act="panelBack"]');

    // 3) 灰烬林: fall in room 1 → 陨落 → 再来 starts again from room 1 with full HP
    await page.evaluate((n) => window.__game.seed(n), seed + 1);
    grind.push(...await levelFor(page, 2, tap, legs, tag));
    await departTo(page, 2, tap);
    await page.evaluate(() => {
      const E = window.__game;
      E.hitTarget({ team: 1, atk: 999999, hit: 999999 }, E.hero, { mult: 1, knock: 100, lift: 200, stun: 1 }, E.hero.x - 10);
    });
    await expect(page.locator('#ovOver')).toHaveClass(/show/, { timeout: 6_000 });
    await expect(page.locator('#oTitle')).toHaveText('你陨落了。');
    await press('#ovOver button[data-act="again"]');
    await expect.poll(async () => (await st(page)).mode).toBe('play');
    const again = await st(page);
    expect([again.dungeon, again.room, again.hero.hp]).toEqual([2, 0, again.hero.maxHp]);
    await autoClear(page);
    legs.push(await leg(page, '灰烬林'));
    await expect(page.locator('#rLine')).toContainText('灰烬林');
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    // 训练场 (BACKLOG 89): not the menu but the yard, for trying only: 凯瑟琳 says 拜师 waits, the board says so, the door leads home
    await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen), { timeout: 10_000 }).toContain('m36.wait');
    await tryMasters(page, tap);
    await leaveTrain(page, `${tag}_full`);
    legs.push(await leg(page, '训练场（试招）'));
    await expect(page.locator('#bTrain')).toBeVisible(); // until 拜师 (SPEC M3.6 5.)
    await wearBest(page, tap);

    // 蒂莉's stall (lit in 灰烬林): sell a spare piece, buy it back — gold and bag exactly as before
    const sell = await spare(page);
    expect(sell, 'a spare piece to sell').toBeGreaterThanOrEqual(0);
    const pre = await snap(page);
    await press('#bShop');
    await expect(page.locator('#ovShop')).toHaveClass(/show/);
    // the 品级 filter starts on 普通 (BACKLOG 99): show 全部, the spare piece may be better than 普通
    await page.locator('#shTools select[data-f="tier"]').selectOption('-1');
    await press(`#shList button[data-sell="${sell}"]`);
    expect((await st(page)).bag.length).toBe(pre.bag.length - 1);
    await press('#shTabBack');
    await press('#shBuy button[data-buy="0"]');
    const post = await snap(page);
    expect([post.gold, post.bag, post.worn]).toEqual([pre.gold, pre.bag, pre.worn]);
    await page.screenshot({ path: `${SHOTS}/${tag}_full_shop.png` });
    await press('#ovShop button[data-act="town"]');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);

    // the forge: break spare pieces on 分解 until the 材料 button can pay, then pay one enhance in materials (gold untouched)
    await press('#bForgePanel');
    await expect(page.locator('#ovForge')).toHaveClass(/show/);
    let broke = 0;
    const tier = await spareTier(page);
    for (; broke < 20 && await page.locator('#bForgeMat').isDisabled(); broke++) {
      const k = await spare(page, tier);
      expect(k, 'a spare piece to break').toBeGreaterThanOrEqual(0);
      await press('#fTabSmash');
      await press(`#smList button[data-smash="${k}"]`);
      await press('#fTabForge');
    }
    expect(broke, 'at least one piece broken').toBeGreaterThan(0);
    const m0 = await st(page);
    expect(m0.buyback.length).toBe(broke);
    await press('#bForgeMat');
    await expect(page.locator('#fMsg')).toHaveText(/强化成功|这一锤不算/);
    const m1 = await st(page);
    expect(m1.gold, 'paid in materials, not gold').toBe(m0.gold);
    expect(m1.mats.reduce((a: number, b: number) => a + b, 0)).toBeLessThan(m0.mats.reduce((a: number, b: number) => a + b, 0));
    await page.screenshot({ path: `${SHOTS}/${tag}_full_forge.png` });
    await press('#ovForge button[data-act="town"]');

    // reload mid-game: 继续 brings back the name, unlocks, gold, level, EXP, the nine slots, the bag (locks, enhance, fails),
    // materials and 回购
    const before = await snap(page);
    expect(before.cleared).toBe(3);
    expect([before.bag.some((b: { lock: boolean }) => b.lock), before.buyback.length > 0], 'a lock and 回购 to keep').toEqual([true, true]);
    const townText = await page.locator('#townMeta').textContent();
    await page.reload();
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await fastFights(page);
    await expect(page.locator('#tCont')).toBeVisible();
    await press('#tCont');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await expect(page.locator('#townMeta')).toHaveText(townText!);
    expect(await snap(page)).toEqual(before);

    // 4) 发条矿场, opened by 灰烬林 with no master (BACKLOG 89): Lv 13 usually means one more 灰烬林 first (BACKLOG 61); cleared, 格林 lit
    expect(await page.evaluate(() => window.__game.save.branch)).toBeNull();
    grind.push(...await levelFor(page, 3, tap, legs, tag));
    await departTo(page, 3, tap);
    await autoClear(page, 420_000, 'walk');
    legs.push(await leg(page, '发条矿场'));
    await expect(page.locator('#rLine')).toContainText('发条矿场');
    expect((await st(page)).flags.rescued.grin, '格林 lit').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    await wearBest(page, tap);
    // 芬恩 and 莉拉 are let go only when 大工头's 冲压 is interrupted; the auto-fighter lands that by chance, and whoever is
    // still in a cart waits for the next visit (BACKLOG 33) — so go back in, like a player would, until both are out
    for (let n = 0; n < 3; n++) {
      const r = (await st(page)).flags.rescued;
      if (r.finn && r.lyra) break;
      await departTo(page, 3, tap);
      await autoClear(page, 420_000, 'walk');
      legs.push(await leg(page, '发条矿场（再去）'));
      await press('#rNext');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await wearBest(page, tap);
    }

    // 5) 黄铜大厅, opened by 发条矿场: (desktop: the seat and 《招牌》 first) 鲍尔 struck awake and beaten, 托比 stays
    grind.push(...await levelFor(page, 4, tap, legs, tag));
    await departTo(page, 4, tap);
    // up to 8 min: this hero still wears the starting sword and one drop, and 鲍尔 has his own Lv20 numbers since BACKLOG 64
    // (headless, the fast bot at Lv18 in that gear takes 310–380 s here, 120–140 s in the best +0 gear; BACKLOG 74 adds real gear changes)
    if (sit) await sitThenFight(page, tag, tap); else await coreThenSlash(page, tap);
    legs.push(await leg(page, '黄铜大厅'));
    await expect(page.locator('#rLine')).toContainText('黄铜大厅');
    expect((await st(page)).flags.rescued.toby, '托比 rescued').toBe(true);
    await expect(page.locator('#rNext')).toHaveText('回落星镇');
    const lvAt5 = (await st(page)).lv;
    await expect(page.locator('#rNext')).toHaveAttribute('data-act', lvAt5 >= 20 ? 'trainGate' : 'gate');
    await press('#rNext');

    // all eight lit, one dungeon at a time: the per-dungeon lit counts add up to 8, every skill used at least once
    const rescued = (await st(page)).flags.rescued;
    for (const who of EIGHT) expect(rescued[who], `${who} lit`).toBe(true);
    expect(legs.reduce((n, l) => n + l.lit, 0), JSON.stringify(legs.map((l) => [l.where, l.litWho]))).toBe(8);
    for (const k of SKILLS) expect(legs.reduce((n, l) => n + (l.uses[k] || 0), 0), `skill ${k} used`).toBeGreaterThanOrEqual(1);
    // before 拜师 the basic skills the levels teach were used, whatever the branch to come (SPEC M3.6 4.)
    for (const k of BASIC_SKILLS) expect(legs.reduce((a, l) => a + (l.uses[k] || 0), 0), `${k} used before 拜师`).toBeGreaterThanOrEqual(1);

    // 黄铜大厅's first clear at Lv 20: straight into the 训练场 (乌尔夫: m36.ready), 拜师, then the door leads to the gate
    let lvPick = lvAt5;
    if (lvAt5 >= 20) {
      await expect.poll(() => page.evaluate(() => window.__game.save.flags.seen), { timeout: 10_000 }).toContain('m36.ready');
      // read before the door: the gate starts a new run's stats (M3.6 this read the gate's and saw maxLock 0, BACKLOG 102)
      await pickMaster(page, branch, tap, `${tag}_full`, 'gate', async () => { legs.push(await leg(page, '训练场（拜师）', PICK_LOCK)); });
    }

    // 镇门「请帖」: real keys walk up; real attacks cut the letter down, or a real jump under it keeps it
    if (letter === 'cut') await cutInvitation(page); else await keepInvitation(page, tap);
    await page.screenshot({ path: `${SHOTS}/${tag}_full_gate.png` });
    for (let i = 0; i < 2; i++) {
      await expect(page.locator('#ovStory')).toHaveClass(/show/, { timeout: 40_000 });
      if (i === 0) await expect(page.locator('#sLine')).toHaveText('那一夜，落星镇亮起了8盏灯。');
      if (i === 1) await expect(page.locator('#sLine')).toHaveText('第一章《落星边境》· 完');
      await press('#ovStory');
    }
    legs.push(await leg(page, '镇门'));
    await expect(page.locator('#crTitle')).toHaveText('制作人员名单');
    await page.screenshot({ path: `${SHOTS}/${tag}_full_credits.png` });
    await press('#ovCredits button[data-act="title"]');
    await expect(page.locator('#ovTitle')).toHaveClass(/show/);
    await expect(page.locator('#tLogo')).toHaveText('坠星');
    // below Lv 20 at 黄铜大厅: the gate came first; 继续 → one more 黄铜大厅 with the real buttons → 落星镇's 训练场 → 拜师 → 落星镇
    if (lvAt5 < 20) {
      await press('#tCont');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      await expect(page.locator('#bTrain')).toBeVisible();
      await departTo(page, 4, tap);
      await autoClear(page, 480_000);
      legs.push(await leg(page, '黄铜大厅（为拜师重打）'));
      await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
      await press('#rNext');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
      lvPick = (await st(page)).lv;
      await press('#bTrain');
      await pickMaster(page, branch, tap, `${tag}_full`, 'town', async () => { legs.push(await leg(page, '训练场（拜师）', PICK_LOCK)); });
      await expect(page.locator('#bTrain')).toBeHidden();
    }
    expect(lvPick, 'Lv at 拜师').toBeGreaterThanOrEqual(LV_PICK[0]);
    expect(lvPick, 'Lv at 拜师').toBeLessThanOrEqual(LV_PICK[1]);

    // after 拜师: one more 黄铜大厅 with the real buttons (继续 first when the credits ended the run at the title); the
    // master's skill used at least twice, the other branches' four basic skills not at all (not on the bar after 拜师)
    if (lvAt5 >= 20) {
      await press('#tCont');
      await expect(page.locator('#ovTown')).toHaveClass(/show/);
    }
    const others = BASIC_SKILLS.filter((k) => !(OWN[branch].basic as readonly string[]).includes(k));
    const bar: (string | null)[] = await page.evaluate(() => window.__game.bar());
    for (const k of others) expect(bar, `${k} not on the bar after 拜师`).not.toContain(k);
    expect(bar).toContain(OWN[branch].sign);
    await departTo(page, 4, tap);
    await autoClear(page, 480_000);
    const after = await leg(page, '黄铜大厅（拜师以后）');
    legs.push(after);
    expect(after.uses[OWN[branch].sign] || 0, `${OWN[branch].sign} after 拜师`).toBeGreaterThanOrEqual(SIGN_USES);
    for (const k of others) expect(after.uses[k] || 0, `${k} (another branch's) after 拜师`).toBe(0);
    await expect(page.locator('#rNext')).toHaveAttribute('data-act', 'town');
    await press('#rNext');
    await expect(page.locator('#ovTown')).toHaveClass(/show/);
    const save = await page.evaluate(() => window.__game.save);
    expect([save.finished, save.flags.invitation, save.branch, save.cls]).toEqual([true, letter, branch, 'swordsman']);
    for (const who of EIGHT) expect(save.flags.rescued[who], `${who} lit in the save`).toBe(true);
    // the level at the end, every level-up counted in exactly one leg
    const lvEnd = (await st(page)).lv;
    expect(legs.reduce((n, l) => n + l.lvUps, 0), JSON.stringify(legs.map((l) => [l.where, l.lvUps]))).toBe(lvEnd - 1);
    const worn = (await st(page)).worn as Record<string, number>;
    expect(Object.entries(worn).filter(([k, v]) => k !== 'weapon' && k !== 'top' && v >= 0).length, 'a slot other than weapon and top').toBeGreaterThan(0);
    console.log(`${tag} replays for levels: ${JSON.stringify(grind)}; Lv ${(await st(page)).lv}; Lv at 黄铜大厅 ${lvAt5}; Lv at 拜师 ${lvPick}`);
    console.log(`${tag} legs: ${JSON.stringify(legs.map((l) => ({ at: l.where, lit: l.litWho, lock: +l.maxLock.toFixed(2), lvUps: l.lvUps, learned: l.learned, uses: l.uses })))}`);
    expect(errors).toEqual([]);
    await ctx.close();
  });
}
