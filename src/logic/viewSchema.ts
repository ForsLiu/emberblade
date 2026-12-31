// Shape of data/view.json (split off schema.ts, BACKLOG 249b): the camera, the joystick, how numbers, drops and warnings are shown.
import { z } from 'zod';
import { num, prob } from './schemaBase';

/**
 * data/view.json (SPEC M5 1d, docs/ART.md 界面·镜头、虚拟摇杆、技能卡): the camera keeps the hero `camEdge` px inside the
 * view (and the boss's body with `camPad` px either side, for the weapon and shield drawn past it), moves over in `camIn` s and back in `camOut` s, looks at 玛格 let go on the 刑台 (moving over in `camFreeIn` s, until `camFree` s after, back in `camFreeOut` s, SPEC M5.5 1c); the joystick
 * drops to `padFade` opacity over a boss, elite or warning and comes back in `padBack` s; a skill card fades in over `cardIn` s of real time;
 * a many-hit source's hits on one enemy within `mergeGap` s show as one number (BACKLOG 126, docs/ART.md 合并的数字); a 枪手's many-hit skills turn one enemy white at most every `flashGap` s (BACKLOG 242, logic/gunHits.ts).
 */
export const ViewData = z.object({ camEdge: num.min(0), camPad: num.min(0), camIn: num.positive(), camOut: num.positive(), camFree: num.min(0), camFreeIn: num.positive(), camFreeOut: num.positive(), padFade: prob, padBack: num.positive(), cardIn: num.positive(), mergeGap: num.positive(), /** the half ring at the feet of whoever has its back to an 影舞者: no farther off than that along the room, across it (BACKLOG 287) */ backArc: z.object({ far: num.positive(), row: num.positive(), /** beyond these it is out of his reach and only `dim` as bright (BACKLOG 305) */ near: num.positive(), nearRow: num.positive(), dim: num.min(0).max(1) }).strict(), /** 结账 (BACKLOG 254): its number × `scale` a direct hit's, still for `hold` s before it floats up */ settle: z.object({ scale: num.positive(), hold: num.min(0) }).strict(), flashGap: num.positive(), /** a boss struck by something too light to push him (BACKLOG 282, render/twitch.ts): px aside, frame by frame, at most once per `gap` s */ jolt: z.object({ px: z.array(num.positive()).min(1), /** by a 刺客 (BACKLOG 313b) */ knife: z.array(num.positive()).min(1), gap: num.positive(), /** a small one his 匕首 strikes stands so many px farther off while it is white */ mob: num.min(0) }).strict(), /** how solid the poison on a body is (BACKLOG 313b) */ coat: z.object({ mob: prob, boss: prob }).strict(), /** 烟雾弹 with an enemy in it: so solid, `ease` s from one to the other */ smoke: z.object({ foe: prob, ease: num.positive() }).strict(), /** Any enemy struck again less than `again` s after the last blow is drawn only `deep` white (BACKLOG 273, render/whiteHit.ts) */ white: z.object({ again: num.positive(), deep: prob }).strict(),
  slowEpic: z.object({ scale: num.positive().max(1), time: num.positive() }).strict(), // a 史诗 landing (SPEC M5 5.): the game at `scale` for `time` s of real time
  epicFlash: num.positive(), pillarWait: num.positive(), // SPEC M5.5 1b: a 史诗 landing flashes the screen (the 完美格挡 flash) for this long (real s); its pillar is hidden while this much of a fallen boss's white flash (game.flashT) is left, then rises (BACKLOG 227)
  epicRing: z.object({ r: num.positive(), time: num.positive() }).strict(), // the 史诗金 ring on the floor: radius, real s to spread
  yield: z.object({ alpha: prob, back: num.min(0) }).strict(), // during the slow-down the banner, merged numbers and 升级 at `alpha`, back over `back` real s
  pillar: z.object({ epic: z.object({ w: num.positive(), core: num.positive(), star: num.positive() }).strict(), set: z.object({ w: num.positive(), h: prob }).strict() }).strict(), // widths in px; the 神器's height × the view
  // BACKLOG 141 (SPEC M5.5 1a): a set's or 史诗's name tag at most once per `gap` s a source, fading over `life` s, at
  // most `max` up at once; a cell lights `chipFlash` s when its effect goes off (at most once per `chipGap` s); under `narrow` px of view width the cells drop their names
  fxTag: z.object({ gap: num.positive(), life: num.positive(), max: z.number().int().min(1) }).strict(), chipFlash: num.positive(), chipGap: num.min(0), narrow: num.positive(),
  goldDots: z.array(z.string()), // sets whose empty dots are a dark gold ring (灰烬, docs/ART.md)
  bannerY: prob, // BACKLOG 143 (SPEC M5.5 1c): the banners' middle line, as a share of the scene's height from its top
  behind: z.object({ alpha: prob, kinds: z.array(z.string()), /** so many small ones in front of them count as a big one (BACKLOG 273) */ many: z.number().int().min(1) }).strict(), // BACKLOG 185: the hero again, this see-through, over a boss or one of these kinds of monster in front of them
  // BACKLOG 188 (logic/res.ts): canvas pixels per CSS px, sharpest first; when `share` of the frames of the last `secs` s of fighting took over `slow` s, one step down; taken back for good unless a frame is then at most `gain` times as long (BACKLOG 227)
  res: z.object({ steps: z.array(num.positive()).min(1).refine((a) => a.every((v, i) => i === 0 || v < a[i - 1]), '要从大到小'), secs: num.positive(), slow: num.positive(), share: prob, gain: num.positive() }).strict(),
  /**
   * BACKLOG 249b (docs/ART.md 画面让路, render/clearView.ts): the hero's own things over their head are at most `own` solid; a pile of
   * machines or spirits on a boss or an elite: only the `near` nearest as they are; a warning's lines once more over it all at
   * `line`; the solid heart of a big light stays `core` s, then the light is `after` solid; numbers of one moment stand `num` px apart.
   */
  clear: z.object({ own: prob, near: z.number().int().min(0), line: prob, core: num.positive(), after: prob, num: num.positive(), /** what of the hero's own stands before a boss (BACKLOG 306): so many, the nearest to the hero, as they are, the others `own`, a 石魔像 `golem` at most */ boss: z.object({ near: z.number().int().min(0), own: prob, golem: prob }).strict() }).strict(),
  /** The spark of a light blow on a boss (BACKLOG 306): seen `life` s, at most `most` at once, `size` px. */
  spark: z.object({ life: num.positive(), most: z.number().int().positive(), size: num.positive() }).strict(),
  /** 致盲 (BACKLOG 285, render/ailments.ts): where the eyes of each monster and boss are: px forward of its middle, up from its feet, how wide the sand over them is. */
  eyes: z.record(z.string(), z.tuple([num, num.positive(), num.int().positive()])),
  numUnder: prob }); // BACKLOG 182: what is left of a number floating through the boss's big words
