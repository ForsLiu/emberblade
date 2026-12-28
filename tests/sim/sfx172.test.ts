// BACKLOG 172 (SPEC M6 12., 验收“声音”, docs/ART.md 声音): the 21 old sounds moved into data/sfx.json number for number; the
// four volumes and the limiter; the new sounds at the moment written, once each; 国王's 祷词 only while the others hold still.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA, SFX_NAMES } from '../../src/logic/data';
import { game, hooks, W, save, newSave, type SfxName, type SfxOpts } from '../../src/logic/state';
import { limit, loudness, masterGain, notesOf, volGain, withVolumes } from '../../src/logic/mix';
import { TownPlayer } from '../../src/logic/townSound';
import { chestNow } from '../../src/logic/abyss';
import { heldNow } from '../../src/logic/choice';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { resetRun, skipToRoom, skipToWave, startWell, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { inp, keys, press } from '../../src/logic/input';
import { propHit } from '../../src/logic/props';
import { fixSeed } from '../../src/logic/rng';
import { rooms } from '../../src/logic/rooms';
import { setBot } from '../../src/logic/bot';
import { fixBar } from '../../src/logic/skillbar';
import type { Mon } from '../../src/logic/types';

const D = DEFAULT_DATA.sfx, M = D.mix;

/** Made louder on purpose since (BACKLOG 196, SPEC M7 10.): dB on top of what `before` says. */
const LOUDER: Record<string, number> = { swing: 4.5, heavy: 4, jump: 2, land: 6.5 };
/** What src/audio.ts played before BACKLOG 172, word for word: every call it made, in order. */
type Call = ['noise', number, number, number, number, string, number] | ['tone', number, number, number, number, string, number];
function before(n: string): Call[] {
  const out: Call[] = [];
  const noise = (dur: number, f0: number, f1: number, vol: number, type?: string, q?: number): void => { out.push(['noise', dur, f0, f1, vol, type || 'bandpass', q || 1.2]); };
  const tone = (f0: number, f1: number, dur: number, vol: number, type?: string, delay?: number): void => { out.push(['tone', f0, f1, dur, vol, type || 'square', delay || 0]); };
  switch (n) {
    case 'lvup': [523, 784, 1046, 1568].forEach((f, i) => tone(f, f * 1.005, 0.32, 0.11, 'triangle', i * 0.06)); tone(2093, 2093, 0.5, 0.05, 'sine', 0.24); break;
    case 'swing': noise(0.13, 2400, 700, 0.22); break;
    case 'heavy': noise(0.22, 1600, 300, 0.32); break;
    case 'brk': noise(0.12, 3600, 900, 0.34); tone(880, 1320, 0.22, 0.2, 'triangle'); tone(1320, 1760, 0.18, 0.12, 'triangle', 0.06); break;
    case 'hit': noise(0.07, 1200, 400, 0.38, 'bandpass', 0.8); tone(160, 60, 0.09, 0.22); break;
    case 'crit': noise(0.1, 3000, 800, 0.38); tone(320, 90, 0.14, 0.22, 'sawtooth'); break;
    case 'hurt': tone(220, 90, 0.18, 0.25, 'sawtooth'); break;
    case 'jump': tone(300, 600, 0.1, 0.1, 'triangle'); break;
    case 'land': noise(0.08, 500, 120, 0.22, 'lowpass'); break;
    case 'skill': tone(400, 900, 0.18, 0.13, 'triangle'); noise(0.2, 3000, 1200, 0.1); break;
    case 'boom': noise(0.6, 1400, 60, 0.55, 'lowpass', 0.7); tone(90, 30, 0.4, 0.3, 'sine'); break;
    case 'slam': noise(0.45, 900, 50, 0.55, 'lowpass', 0.7); tone(70, 30, 0.35, 0.35, 'sine'); break;
    case 'coin': tone(1300, 1300, 0.05, 0.1); tone(1750, 1750, 0.08, 0.1, 'square', 0.05); break;
    case 'pick': tone(660, 990, 0.12, 0.13, 'triangle'); break;
    case 'equip': [523, 659, 784, 1046].forEach((f, i) => tone(f, f, 0.12, 0.1, 'triangle', i * 0.07)); break;
    case 'clear': [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, f * 1.01, 0.18, 0.12, 'square', i * 0.09)); break;
    case 'fail': tone(300, 120, 0.4, 0.18, 'sawtooth'); break;
    case 'ding': tone(2093, 2093, 0.35, 0.14, 'sine'); tone(3136, 3136, 0.22, 0.06, 'sine', 0.01); break;
    case 'star': tone(1320, 1320, 1.2, 0.12, 'sine'); tone(1980, 1980, 1.2, 0.08, 'sine', 0.02); [0, 0.12, 0.27].forEach((d) => tone(3960, 3960, 0.1, 0.025, 'sine', d)); noise(0.5, 7000, 5000, 0.04, 'highpass'); break;
    case 'bell': tone(1568, 1568, 0.6, 0.07, 'sine'); tone(2352, 2352, 0.35, 0.03, 'sine', 0.01); break;
    case 'roar': noise(0.7, 400, 90, 0.45, 'lowpass', 2); tone(110, 70, 0.6, 0.22, 'sawtooth'); break;
  }
  return out;
}

describe('data/sfx.json', () => {
  it('the 21 old sounds play exactly the sweeps they played from the code, four of them louder (BACKLOG 196)', () => {
    const old = SFX_NAMES.slice(0, 21); expect(old).toContain('bell');
    for (const n of old) {
      const was = before(n), now = notesOf(D, n); expect(now.length, n).toBe(was.length);
      now.forEach((p, i) => {
        const w = was[i], up = LOUDER[n]; if (up) { expect(20 * Math.log10(p.v0 / (w[4] as number)), n).toBeCloseTo(up, 1); w[4] = p.v0; } expect(p.k, n).toBe(w[0]); expect(p.v1).toBe(0.001);
        const got = p.k === 'tone' ? [p.f0, p.f1, p.dur, p.v0, p.wave, p.at] : [p.dur, p.f0, p.f1, p.v0, p.filter, p.q];
        w.slice(1).forEach((x, j) => (typeof x === 'number' ? expect(got[j] as number, `${n} ${i} ${j}`).toBeCloseTo(x, 9) : expect(got[j], n).toBe(x)));
        if (p.k === 'noise') expect(p.at).toBe(0);
      });
      expect(D.sounds[n].gap ?? D.gap, n).toBe(n === 'hit' ? 0.035 : 0.05);
      expect(D.sounds[n].rev, n).toBeUndefined();
    }
  });
  it('a sound left out, a name nobody plays or a missing number is a data error', () => {
    const a = clone(DEFAULT_DATA); delete (a.sfx.sounds as Partial<typeof a.sfx.sounds>).tideIn; expect(dataIssues(a).join()).toContain('sfx.sounds');
    const b = clone(DEFAULT_DATA); (b.sfx.sounds as Record<string, unknown>).moo = b.sfx.sounds.hit; expect(dataIssues(b).join()).toContain('sfx');
    const c = clone(DEFAULT_DATA); (c.sfx.mix.vol as { sfx: number }).sfx = 11; expect(dataIssues(c).join()).toContain('sfx.mix.vol.sfx');
  });
  it('played by 你的影子: an octave down and backwards, just as long', () => {
    const a = notesOf(D, 'skill'), b = notesOf(D, 'skill', { copy: true }), T = Math.max(...a.map((p) => p.at + p.dur));
    b.forEach((p, i) => { expect([p.f0, p.f1, p.v0, p.v1]).toEqual([a[i].f1 / 2, a[i].f0 / 2, a[i].v1, a[i].v0]); expect(p.at).toBeCloseTo(T - a[i].at - a[i].dur, 9); });
  });
  it('举灯 goes up one note a person, twelve of them; 夜潮 drawn in swells', () => {
    const f = Array.from({ length: 12 }, (_, i) => notesOf(D, 'lamp', { step: i })[0].f0); for (let i = 1; i < 12; i++) expect(f[i]).toBeGreaterThan(f[i - 1]);
    expect(notesOf(D, 'lamp', { step: 40 })[0].f0).toBe(f[11]);
    for (const p of notesOf(D, 'tideIn')) expect(p.v1).toBeGreaterThan(p.v0);
  });
});

describe('the four volumes', () => {
  it('start at 8, 6, 8, 7; the sound effects come out as loud as before; 0 is silence, 10 the loudest', () => {
    expect(M.vol).toEqual({ master: 8, music: 6, sfx: 8, ambient: 7 });
    expect(masterGain(8, M) * volGain(8, M)).toBeCloseTo(0.45, 3); // the one gain there was
    expect(volGain(0, M)).toBe(0); expect(masterGain(0, M)).toBe(0); expect(volGain(10, M)).toBe(1);
    for (let v = 1; v <= 10; v++) expect(volGain(v, M)).toBeGreaterThan(volGain(v - 1, M));
  });
  it('setting: whole, 0 to 10, the others left alone', () => {
    expect(withVolumes(M.vol, { sfx: 0, music: 14.2, ambient: NaN })).toEqual({ master: 8, music: 10, sfx: 0, ambient: 7 });
  });
  it('the limiter leaves what is not loud alone and never lets −1 dBFS through', () => {
    for (const x of [-0.6, -0.2, 0, 0.45, 0.6]) expect(limit(x, M)).toBe(x);
    let last = 0; for (let x = 0; x <= 8; x += 0.01) { const y = limit(x, M); expect(y).toBeGreaterThanOrEqual(last); expect(y).toBeLessThanOrEqual(10 ** (-1 / 20)); expect(limit(-x, M)).toBeCloseTo(-y, 12); last = y; }
  });
  it('loudness: a sine of half height reads −9 dBFS, however long the silence round it; silence reads nothing', () => {
    const rate = 8000, d = new Float32Array(rate * 10); for (let i = rate; i < rate * 3; i++) d[i] = 0.5 * Math.sin(i * 0.3);
    expect(loudness(d, rate)).toBeGreaterThan(-9.8); expect(loudness(d, rate)).toBeLessThan(-8.9); expect(loudness(new Float32Array(rate), rate)).toBe(-Infinity);
  });
});

describe('落星镇: 国王的祷词 only while the others hold still', () => {
  const S = DEFAULT_DATA.town.sounds, ALL = Object.keys(S).map(Number);
  const play = (layers: number[]): [number, number][] => { const out: [number, number][] = [], p = new TownPlayer({ begin() {}, end() {}, note: (l, t) => { out.push([l, t]); } }); for (let t = 0; t < 120; t += STEP) p.tick(t, true, layers); return out; };
  it('no note of the other eleven sounds during it; every one of them is still heard', () => {
    const notes = play(ALL), pray = notes.filter(([l]) => l === 11).map(([, t]) => t), len = (l: number): number => S[String(l)].len;
    expect(S['11'].solo).toBe(true); expect(pray.length).toBeGreaterThanOrEqual(14);
    for (let i = 0; i + 1 < pray.length; i += 2) for (const [l, t] of notes) if (l !== 11) expect(t + len(l) <= pray[i] + 1e-9 || t >= pray[i + 1] + len(11) - 1e-9, `layer ${l} at ${t}, 祷词 at ${pray[i]}`).toBe(true);
    for (const l of ALL) expect(notes.filter(([k]) => k === l).length, String(l)).toBeGreaterThan(10);
  });
  it('without the king nobody holds still', () => {
    const rest = ALL.filter((l) => l !== 11), a = play(rest); for (const l of rest) expect(a.filter(([k]) => k === l)).toEqual(play([l]));
  });
});

/** Every sound asked for, with the game time. */
let heard: { n: SfxName; o?: SfxOpts; t: number }[] = [];
const times = (n: SfxName): number[] => heard.filter((h) => h.n === n).map((h) => h.t);
const once = (n: SfxName, k = 1): void => { expect(times(n), n).toHaveLength(k); };
const run = (sec: number, until?: () => boolean): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { if (until?.()) return; tick(STEP); } };

beforeEach(() => {
  fixSeed(172); W.D = clone(DEFAULT_DATA); Object.assign(W.D.growth.dodge, { min: 1, max: 1 });
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' }); save.flags.awakened = true; save.well.open = true; fixSave(); fixBar();
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, choice: null, dungeon: 0, diff: 'normal' });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; setBot(false);
  heard = []; hooks.sfx = (n, o) => { heard.push({ n, o, t: game.atime }); };
});
afterEach(() => { fixSeed(null); hooks.sfx = () => {}; game.well = null; game.choice = null; game.freeSkills = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('百星井', () => {
  it('夜雾: once at 30 s, then each of the last ten seconds, then 被吞没', () => {
    startWell('dig', 3, 1, true); const r = game.well!; r.fog = 33; heard = []; const t0 = game.atime;
    run(60, () => { W.hero!.hp = W.hero!.maxHp; return r.engulf > 0; });
    once('fogLow'); expect(times('fogLow')[0] - t0).toBeCloseTo(3, 1);
    once('fogTick', 10); times('fogTick').forEach((t, i) => expect(t - t0).toBeCloseTo(23 + i, 1));
    once('engulf'); expect(times('engulf')[0] - t0).toBeCloseTo(33, 1);
    run(1); once('engulf'); once('fogTick', 10);
  });
  it('no 夜雾, no sound of it: 巡井', () => { startWell('rogue', 5, 1, false); heard = []; run(3); for (const n of ['fogLow', 'fogTick', 'engulf'] as const) once(n, 0); });
  it('吊笼: once as it begins to sink', () => {
    startWell('abyss', 3, 1, true); game.room = rooms().length - 1; game.wave = -1; skipToWave(99); heard = [];
    Object.assign(W.hero!, { x: W.D.well.gear.shaftX, z: 0, vx: 0, state: 'idle' }); tick(STEP); expect(game.well!.sink).toBeGreaterThan(0); once('cage'); run(2); once('cage');
  });
  it('旧矿灯的铁箱: on the knock that opens it, not before, and no 清场 on top', () => {
    startWell('abyss', 3, 5, true); game.room = rooms().length - 1; game.wave = -1; skipToWave(99); heard = [];
    propHit(chestNow()!, 1); propHit(chestNow()!, 2); once('chest', 0); propHit(chestNow()!, 3); once('chest'); once('clear', 0);
  });
});

it('影子孩子: a little bell for each skill it learns', () => {
  resetRun(); game.dungeon = 1; const S = W.D.props.shade, k = (['meteor', 'rise', 'arc'] as const); skipToRoom(W.D.dungeons[1].shade!.room); skipToWave(99); game.freeSkills = true; save.lv = 42; const h = W.hero!; heard = [];
  k.forEach((q, i) => { Object.assign(h, { x: S.at[0] + 100, face: -1, state: 'idle', move: null, mkey: null, z: 0, vz: 0, vx: 0 }); press(q); run(S.delay + S.act + 0.2); once('kid', i + 1); });
  once('ding', 0);
});

describe('天洞', () => {
  const shadow = (): Mon => {
    resetRun(); game.dungeon = 10; game.wave = 99; const b = makeMon('boss', 520, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', st: 1, inv: 0, cd: 1e9, face: -1 }); Object.assign(h, { x: 300, y: 222 }); h.hp = h.maxHp = 1e6; W.ents.push(b); game.boss = b; heard = []; return b;
  };
  it('夜潮: drawn in when its wind-up begins, let out when the ring goes; the lamps one note higher each', () => {
    save.flags.rescued = { hock: true, bruno: true }; const b = shadow(), A = W.D.bosses.shadow.attacks.tide;
    for (let i = 0; i < 2; i++) {
      b.tide!.t = 0; heard = []; run(1, () => b.state === 'wind'); once('tideIn'); once('tideOut', 0);
      run(3, () => times('tideOut').length > 0); once('tideOut'); expect(W.projs.some((p) => p.k === 'ring')).toBe(true); expect(times('tideOut')[0] - times('tideIn')[0]).toBeCloseTo(A.wind, 1); once('slam', 0);
      run(3, () => b.state === 'bent'); once('lamp'); expect(heard.find((h) => h.n === 'lamp')!.o).toEqual({ step: i }); once('bell', 0); once('tideIn');
      run(6, () => b.state === 'idle');
    }
  });
  it('drawn in and interrupted: never let out', () => {
    const b = shadow(); b.tide!.t = 0; run(1, () => b.state === 'wind'); run(0.3); hitTarget(W.hero!, b, { mult: 0.0001, heavy: true }, 300); expect(b.state).not.toBe('wind'); run(2); once('tideIn'); once('tideOut', 0);
  });
  it('影子学招: the hero\'s own sound as 你的影子 does it, once a skill', () => {
    const b = shadow(); b.copies = ['cleave']; b.tide!.t = 99; Object.assign(W.hero!, { x: 480 }); b.cd = 0;
    for (let i = 0; i < 600 && !heard.some((h) => h.o?.copy); i++) { W.hero!.hp = 1e6; Object.assign(W.hero!, { x: b.x - 40, y: b.y }); if (b.state === 'idle') b.cd = 0; tick(STEP); }
    expect(b.mv).toBe('cleave'); expect(heard.filter((h) => h.o?.copy).map((h) => h.n)).toEqual(['skill']); go(b, 'idle');
  });
  it('三处亮起来: one long note from the moment they light until one is struck, and nothing at once with it; not while paused', () => {
    resetRun(); game.dungeon = 10; skipToRoom(2); const b = game.boss!, h = W.hero!; run(5, () => b.state !== 'spawn');
    Object.assign(b, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, z: 0, face: 1, state: 'idle' }); hitTarget(h, b, { mult: 1 }, h.x);
    expect(heldNow()).toBeNull(); run(5, () => { if (game.choice?.phase !== 'lit') { expect(heldNow()).toBeNull(); heard = []; } return game.choice?.phase === 'lit'; });
    expect(heldNow()).toBe('lit'); expect(heard).toEqual([]); run(2); expect(heldNow()).toBe('lit');
    game.mode = 'pause'; expect(heldNow()).toBeNull(); game.mode = 'play';
    game.choice!.phase = 'show'; expect(heldNow()).toBeNull();
  });
});

