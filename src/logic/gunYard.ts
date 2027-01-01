// 「玛格教开枪」 (BACKLOG 203, SPEC M8 4., docs/STORY.md 开场): a new 枪手, once, after the opening lines: the guild's back yard
// with 玛格, three bottles on a plank and nothing to fight. Nothing is asked and nothing locks: the door on the right leads
// to 落星镇 at any time. What the hero does (the 弹巢 empty, the bottles gone, the 枪托 on the post that then stands up) makes
// 玛格 speak, each line once. Numbers: story.json `gunYard`.
import { game, hooks, sfx, W } from './state';
import { STORY, type GunYard } from './story';
import { sayOnce } from './bubbles';
import { banner, burst, dust } from './fx';
import { fxRnd } from './util';
import { TXT } from './text';
import { ROOM } from './consts';
import { plainPost } from './dojo';
import { magEmpty } from './gunner';
import { wandInfo, type WandRun } from './wandYard';
import { knifeInfo, type KnifeRun } from './knifeYard';
import { shieldInfo, type ShieldRun } from './shieldYard';
import type { Mon } from './types';

/** `post`: the wooden post is up (all bottles gone). `wand`: it is 「温蒂的课」 instead (BACKLOG 248, logic/wandYard.ts); `knife`: 「独眼凯的活儿」 (283, logic/knifeYard.ts); the way out is the same. */
export interface YardRun { post: Mon | null; wand?: WandRun; knife?: KnifeRun; /** 「戈德温的盾」 (317, logic/shieldYard.ts) */ shield?: ShieldRun }

export const yardData = (): GunYard => STORY.gunYard;
export const bottles = (): Mon[] => W.ents.filter((e) => e.prop?.kind === 'bottle' && e.state === 'idle');
const mag = (): Mon | undefined => W.ents.find((e) => e.prop?.who === 'mag' && !e.remove);
const say = (key: string): void => { const m = mag(); if (m) sayOnce(key, m); };

type Make = (kind: 'prop' | 'post', x: number, y: number) => Mon;
/** Puts 玛格, the plank and the bottles in the yard; `make` builds a bare entity (combat.makeMon, passed in to keep imports one-way). */
export function setupYard(make: Make): void {
  const Y = yardData();
  const put = (kind: 'master' | 'plank' | 'bottle', who: string, [x, y]: readonly number[], [w, h]: readonly number[], z = 0): void => {
    const e = make('prop', x, y); Object.assign(e, { w, h, z, face: 1, state: 'idle', inv: 0 });
    e.prop = { kind, who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 }; W.ents.push(e);
  };
  put('master', 'mag', Y.mag, W.D.props.people.mag);
  put('plank', '', Y.plank, [Y.plankW, Y.up]);
  for (const x of Y.bottles) put('bottle', '', [x, Y.plank[1] + 1], Y.bottle, Y.up);
  game.yard = { post: null };
  banner(TXT.bannerTrain); say('gun.start');
}

/** A bottle was struck (logic/props.ts propHit; a bullet or a blow): it is gone in green splinters, for good. */
export function breakBottle(e: Mon): void {
  e.remove = true; e.state = 'broken'; sfx('hit');
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'dust', x: e.x + fxRnd(-2, 2), y: e.y, z: e.z + fxRnd(1, e.h), vx: fxRnd(-70, 90), vz: fxRnd(30, 130), life: 0.8, max: 0.8, size: i % 3 ? 2 : 1, col: ['#5fae6a', '#3f7f4c', '#a8dca0'][i % 3], g: 460 });
  burst(e.x, e.y, e.z + 4, 3, '#d8f0c8', 60, 0.2, 1);
}

/** One step (flow.update calls it). */
export function updateYard(make: Make): void {
  const r = game.yard, h = W.hero, Y = yardData(); if (!r || !h) return;
  if (h.x >= ROOM.w - 60 && !(r.shield && h.state === 'move') /* (walked out of, not lunged out of: BACKLOG 317) */) { endYard(); hooks.yardDone(); return; }
  if (r.wand || r.knife || r.shield) return;
  const m = mag(); if (m) m.face = h.x >= m.x ? 1 : -1;
  if (magEmpty()) say('gun.dry');
  if (!r.post && !bottles().length) {
    r.post = plainPost(make('post', ...Y.post), 1, ...Y.post); W.ents.push(r.post); dust(Y.post[0], Y.post[1], 10); say('gun.post');
  }
  // the 枪托 is the only one of the hero's moves with `stopNear`; what flashes on its strike is what it struck
  const d = h.mkey === 'atk3' && h.move?.stopNear !== undefined ? h.move : null;
  if (r.post && d?.hits && h.mt >= d.hits[0].t && r.post.flash > 0 && sayOnce('gun.butt', m ?? h)) { say('gun.go'); sayOnce('gun.reply', h); }
}

export function endYard(): void { game.yard = null; }

/** Plain snapshot for window.__game.state().yard. */
export const yardInfo = () => (game.yard ? { bottles: bottles().length, post: game.yard.post ? { x: game.yard.post.x, y: game.yard.post.y } : null, wand: wandInfo(), knife: knifeInfo(), shield: shieldInfo() } : null);
