// The eight screenshots (docs/ART.md 截图: real play, with the HUD). Each leaves the frozen game on the moment to be taken.
const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby'];
/** The save of somebody who has been through the first `n` dungeons; before 发条矿场 with nothing but the sword `sword` (its place in data/equipment.json). */
export const upTo = (n, lv, branch = null, sword = null) => ({ ...(sword === null ? {} : { gold: 40 * lv, bag: [{ id: sword, lv: 0, fails: 0, new: false, lock: false }], worn: { weapon: 0 } }), cleared: n, lv, branch, beat: n >= 10, finished: n >= 5, flags: { awakened: n >= 9, rescued: Object.fromEntries((n < 5 ? EIGHT.slice(0, n) : n < 8 ? EIGHT : [...EIGHT, 'amy', 'mag', 'king', ...(n > 8 ? ['selene'] : [])]).map((id) => [id, true])) } });

/** 哈罗德 winding up his beam, broken by 挑天斩. */
export async function breakHarold(s) {
  await s.open(upTo(2, 13, null, 31)); await s.enter(2, 2); await s.boss({ x: 600, mv: 'beam', dx: -52, cam: 330 });
}
/** Into a room as `branch` at Lv 41, the crowd stood in front. */
async function crowd(s, dungeon, room, wave, at) { await s.enter(dungeon, room, wave); await s.place({ x: 420, at, hp: 60, cam: 220 }); }
/** 剑圣's crowd, a step off, or it stands all over him: put back there before 万剑齐发 (they walk). */
export const SAINT = { x: 420, at: [[74, -6], [110, 14], [150, -12], [184, 10], [130, 2]], hp: 8, cam: 220 };
export const AWAKEN = {
  blood: (s) => crowd(s, 5, 1, 1, [[40, 0], [90, 12], [130, -10], [70, -14], [-60, 10], [110, 16]]),
  rune: (s) => crowd(s, 7, 1, 2, [[70, 0], [110, 14], [150, -10], [190, 8], [130, -2]]),
  saint: async (s) => { await s.enter(6, 0, 2); await s.place(SAINT); },
};
export const pickSword = async (s, w) => { await s.skill('swap'); await s.until('the panel', (G) => G.state().swapOpen); await s.page.keyboard.press(await s.run((k) => window.__game.D.branches.saint.core.weapons[k].key, w)); await s.until(`${w} in hand`, (G, k) => G.state().weapon === k, w); };
/** 雷纳德 about to fall, the first time (himself, not his 星影), a 史诗 due from him. */
export async function dueEpic(s) {
  await s.open(upTo(5, 24, 'blood')); await s.run(() => { window.__game.pity({ normal: 999 }); });
  await s.enter(5, 2); await s.boss({ x: 600, dx: -110, cam: 330 }); await s.run(() => { window.__game.game.boss.hp = 1; });
}

export const SCENES = {
  async launch(s) {
    await s.open(upTo(0, 4, null, 0)); await s.enter(0, 1, 1);
    await s.place({ x: 420, at: [[22, 0], [30, 8], [38, -6], [46, 4], [34, -2]], hp: 12, cam: 220 });
    await s.skill('rise'); await s.until('they are up', (G) => G.ents.filter((e) => e.z > 24).length >= 4); await s.dim();
  },
  async harold(s) {
    await breakHarold(s); await s.step(22); await s.skill('rise');
    await s.until('interrupted', (G) => G.game.boss.state === 'interrupted'); await s.dim();
  },
  async baul(s) {
    await s.open(upTo(4, 19, null, 100)); await s.enter(4, 2);
    await s.run(() => { const G = window.__game, b = G.game.boss; G.hitTarget(G.hero, b, { mult: 0.1 }, G.hero.x); }); await s.until('he is up', (G) => ['idle', 'walk', 'wind'].includes(G.game.boss.state));
    await s.run(() => { const b = window.__game.game.boss; b.phase = 2; b.hp = b.maxHp * 0.45; }); await s.boss({ x: 560, mv: 'barrage', dx: -150, cam: 240 }); await s.step(50); await s.quiet(); await s.step(1);
  },
  async blood(s) {
    await s.open(upTo(10, 41, 'blood')); await AWAKEN.blood(s);
    await s.skill('bloodStar'); await s.until('the star is up', (G) => G.state().awake?.id === 'bloodStar'); await s.free();
    await s.run(() => { const G = window.__game; G.awakeSet({ store: G.hero.maxHp * 0.5 * 4 + 1 }); }); await s.step(20);
    await s.place({ x: 420, at: [[62, -4], [92, 12], [124, -10], [150, 4], [-70, -8], [112, 0]], hp: 1, cam: 220 }); await s.skill('cleave'); await s.until('a 血光', (G) => G.stats().awake.lights > 0); await s.dim();
  },
  async rune(s) {
    await s.open(upTo(10, 41, 'rune')); await AWAKEN.rune(s);
    await s.skill('commander'); await s.until('he rises', (G) => G.state().awake?.id === 'commander'); await s.free(); await s.step(10);
    for (const [k, x] of [['fireCircle', 420], ['iceCircle', 500]]) { await s.run((to) => { const h = window.__game.hero; h.mp = h.maxMp; h.face = 1; h.x = to; }, x); await s.skill(k); await s.step(4); await s.free(); }
    await s.run(() => { window.__game.hero.x = 420; }); await s.until('they stand again', (G) => G.ents.every((e) => e.kind === 'prop' || ['idle', 'walk', 'wind'].includes(e.state))); await s.step(6);
    const n = await s.run(() => window.__game.stats().awake.echoes); await s.skill('rise'); await s.until('his swing', (G, k) => G.stats().awake.echoes > k, n); await s.dim();
  },
  async saint(s) {
    await s.open(upTo(10, 41, 'saint')); await AWAKEN.saint(s);
    await s.skill('swordField'); await s.until('the ring', (G) => G.state().awake?.id === 'swordField'); await s.free();
    await s.place({ ...SAINT, hp: 8 }); await pickSword(s, 'light'); await s.step(9); await s.dim();
  },
  async epic(s) {
    await dueEpic(s); await s.skill('arc');
    await s.until('the 史诗 stands', (G) => G.items.some((i) => i.shown && G.D.equipment[i.v].tier === 4), null, 1500); await s.step(26);
  },
  async town(s) { await s.open(); await s.town(); },
};
