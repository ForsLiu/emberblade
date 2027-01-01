// 镇门「请帖」 (BACKLOG 37, SPEC M2 剧情事件, docs/STORY.md 章末「请帖」): after the first clear of the last dungeon the
// hero steps out of 落星镇's gate into a room with no monsters. Inside the gate stand 玛格, 皮普 and the people lit so far,
// holding lamps; outside, 雷纳德 and four paladins; between them a banner pole with the archbishop's letter nailed on it.
// Walking up to the pole, the letter speaks; with enough people lit the town speaks up for the hero (otherwise half of
// them turn their backs, silent); then 皮普 owns up. The choice is an action, never a menu: three hits on the pole bring
// the letter down (cut), touching the letter in a jump takes it (kept); only the first one counts, and doing neither
// just waits. Then 雷纳德 says goodbye, the paladins walk off to the right, and the chapter ends (hooks.gateDone).
import { game, W, save, hooks, writeSave } from './state';
import { moreLines, STORY, type Gate } from './story';
import { say, sayAt, sayMore } from './bubbles';
import { townView } from './town';
import { lampCount } from './text';
import { burst } from './fx';
import { VW } from './consts';
import type { Hero, Mon } from './types';

/** The gate scene in progress: the letter has spoken (and the town after it), the choice made, the paladins walking off, the chapter over. */
export interface GateRun { talked: boolean; choice: 'cut' | 'kept' | null; leaving: boolean; done: boolean }

/** Always at the gate (they speak): 玛格 and 皮普. */
const RESIDENTS = ['mag', 'pip'];

export const gateData = (): Gate => STORY.gate;

/** People lit so far (docs/STORY.md: decides who stands up for the hero, and the chapter end's {人数}). */
export const litCount = (): number => townView(save).lit;

/**
 * Who stands inside the gate, in gate.folk order: 玛格, 皮普 and everyone lit, facing out (+1). With fewer than `many`
 * lit, half of them have turned their backs (-1): every second one counting from 玛格, leaving out 皮普, who owns up.
 */
export function gateFolk(): { who: string; x: number; y: number; face: number }[] {
  const G = gateData(), away = litCount() < G.many;
  let i = 0;
  return Object.entries(G.folk).filter(([who]) => RESIDENTS.includes(who) || save.flags.rescued[who])
    .map(([who, [x, y]]) => ({ who, x, y, face: away && who !== 'pip' && i++ % 2 === 0 ? -1 : 1 }));
}

/** Puts the cast in the world; `make` builds a bare 'prop' entity (combat.makeMon, passed in to keep imports one-way). */
export function setupGate(make: (x: number, y: number) => Mon): GateRun {
  const G = gateData(), P = W.D.props.people;
  const put = (kind: 'folk' | 'pole' | 'letter', who: string, x: number, y: number, face: number, [w, h]: number[]): Mon => {
    const e = make(x, y);
    Object.assign(e, { w, h, face, state: 'idle', inv: 0 });
    e.prop = { kind, who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 };
    W.ents.push(e);
    return e;
  };
  for (const f of gateFolk()) put('folk', f.who, f.x, f.y, f.face, P[f.who]);
  const rey = put('folk', 'reynard', G.reynard.x, G.reynard.y, -1, P.reynard);
  for (const [x, y] of G.paladins) put('folk', 'paladin', x, y, -1, P.paladin);
  put('pole', 'pole', G.pole.x, G.pole.y, 1, [G.pole.w, G.pole.h]);
  put('letter', 'letter', G.pole.x, G.pole.y, 1, [G.letter.w, G.letter.h]).z = G.letter.z;
  const run: GateRun = { talked: false, choice: null, leaving: false, done: false };
  game.gate = run;
  say('gate.reynard', rey); // on stepping out
  return run;
}

const findWho = (who: string): Mon | undefined => W.ents.find((e) => e.prop?.who === who && !e.remove);
const knights = (): Mon[] => W.ents.filter((e) => e.prop?.kind === 'folk' && (e.prop.who === 'reynard' || e.prop.who === 'paladin') && !e.remove);

/** The letter speaks; with `many` people lit 玛格 (and 布鲁诺, if lit) speak up; then 皮普 owns up. */
function talk(r: GateRun): void {
  r.talked = true;
  const G = gateData(), letter = findWho('letter');
  if (letter) { say('gate.letter', letter); sayMore('gate.letter', letter); } // 雷纳德 to one he taught (BACKLOG 326)
  if (litCount() >= G.many) {
    const mag = findWho('mag'), bruno = findWho('bruno');
    if (mag) say('gate.mag', mag);
    if (bruno && save.flags.rescued.bruno) say('gate.bruno', bruno);
  }
  const pip = findWho('pip'); if (pip) say('gate.pip', pip);
}

/**
 * How far the nailed letter swings sideways right now (px): while the hero stands within `near` of the pole and nothing is
 * chosen, it gives a short shake once every `wobble.every` s (BACKLOG 54: a hint that it can be taken); otherwise 0.
 */
export function letterWobble(): number {
  const r = game.gate, h = W.hero, l = findWho('letter'); if (!r || !h || !l || r.choice || l.state !== 'idle') return 0;
  const G = gateData(), { every, dur, px } = G.letter.wobble;
  if (Math.abs(h.x - G.pole.x) >= G.near) return 0;
  const p = game.atime % every;
  return p < dur ? Math.sin((p / dur) * Math.PI * 3) * px : 0;
}

/** The hero is off the ground and its body touches the letter's box. */
export function touchesLetter(h: Hero, l: Mon): boolean {
  const G = gateData();
  return h.z > 0 && Math.abs(h.x - l.x) < (h.w + l.w) / 2 && Math.abs(h.y - l.y) <= G.letter.depth && h.z + h.h >= l.z && h.z <= l.z + l.h;
}

/** The choice: the first one is saved as `invitation`; the hero says its line, 雷纳德 his goodbye. */
function choose(r: GateRun, c: 'cut' | 'kept'): void {
  if (r.choice) return;
  if (!r.talked) talk(r);
  r.choice = c; save.flags.invitation = c; writeSave();
  const letter = findWho('letter'), h = W.hero!, rey = findWho('reynard');
  if (letter) {
    letter.state = c === 'cut' ? 'fall' : 'kept'; letter.st = 0;
    if (c === 'kept') burst(letter.x, letter.y, letter.z + 4, 6, '#efe3c8', 50, 0.3, 2);
  }
  // SPEC M3 11: the hero answers right after the line on screen (after the letter, if it has not been read yet); the
  // townsfolk lines still waiting follow as usual, gate.bye last
  const own = moreLines('gate.letter'), letterAt = game.talk.reduce((at, b, i) => (b.key === 'gate.letter' || own.includes(b.key) ? i : at), -1);
  sayAt(c === 'cut' ? 'gate.cut' : 'gate.kept', h, Math.max(1, letterAt + 1));
  if (rey) say('gate.bye', rey);
}

/** One step of the gate scene (flow.update calls it instead of waves and the door). */
export function updateGate(dt: number): void {
  const r = game.gate, h = W.hero; if (!r || !h) return;
  const G = gateData();
  h.x = Math.min(h.x, G.reynard.x - G.stop); // the paladins hold the road: nobody walks past them
  if (!r.talked && Math.abs(h.x - G.pole.x) < G.near) talk(r);
  const pole = W.ents.find((e) => e.prop?.kind === 'pole'), letter = findWho('letter');
  if (!r.choice && pole?.state === 'broken') choose(r, 'cut');
  if (!r.choice && letter && letter.state === 'idle' && !h.dead && touchesLetter(h, letter)) choose(r, 'kept');
  if (letter?.state === 'fall') letter.z = Math.max(0, letter.z - (G.letter.z / G.letter.fall) * dt);
  // 雷纳德's goodbye is on screen: the paladins turn and walk off to the right (gone once off screen and done talking)
  if (r.choice && !r.leaving && game.talk[0]?.key === 'gate.bye') { r.leaving = true; for (const k of knights()) { k.face = 1; k.state = 'leave'; k.st = 0; } }
  if (r.leaving) for (const k of knights()) {
    k.x += G.walk * dt;
    if (k.x > game.camX + VW + k.w + 20 && !game.talk.some((b) => b.ent === k)) k.remove = true;
  }
  if (r.leaving && !r.done && !knights().length && !game.talk.length) {
    r.done = true; save.finished = true; writeSave(); hooks.gateDone();
  }
}

/**
 * Where the camera should look instead of the hero: the townsperson speaking right now (玛格, 布鲁诺, 皮普 stand inside
 * the gate, often off screen once the hero is at the pole; playtest 37), or null.
 */
export function gateLook(): number | null {
  const b = game.gate ? game.talk[0] : undefined, e = b?.ent as Mon | undefined;
  return e?.prop?.kind === 'folk' && e.prop.who !== 'reynard' && e.prop.who !== 'paladin' ? e.x : null;
}

/** docs/STORY.md 第一章结尾 with {人数} filled in. */
export const chapterEndLines = (): string[] => STORY.chapterEnd.map((t) => t.replace(/\{人数\}/g, lampCount(litCount())));
