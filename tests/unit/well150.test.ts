// BACKLOG 150 (docs/ART.md 场景·百星井): what 百星井's rooms are drawn from — read only from the floor as built (depth,
// seed, each room's dungeon and the one bleeding in), so the same seed draws the same picture; the sky only on floors 1–2,
// the star-dust stages, the 夜雾 from floor 4 never thicker than 12 px, the ground pieced from floor 8; boss rooms draw no
// story props. Pure logic; render/wellBG.ts draws from wellLook and nothing else.
import { describe, it, expect } from 'vitest';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { wellFloor, wellPool, type WellCtx, type WellMode } from '../../src/logic/wellGen';
import { wellLook, lookKey } from '../../src/logic/wellLook';
import { game } from '../../src/logic/state';
import { propRoom } from '../../src/logic/rooms';
import { seatData, tableData } from '../../src/logic/seat';

const D = DEFAULT_DATA, L = D.well.look;
const ctx = (cleared = 10): WellCtx => ({ pool: wellPool({ cleared }, D), lv: 40 });
const floor = (mode: WellMode, seed: number, d: number, c = ctx()) => wellFloor(mode, seed, d, c, D);

describe('百星井 look (BACKLOG 150)', () => {
  it('data: every dungeon has a silhouette; the 夜雾 is at most 12 px', () => {
    expect(dataIssues(D)).toEqual([]);
    const d = clone(D); delete (d.well.look.shapes as Record<string, string>)[d.dungeons[3].boss];
    expect(dataIssues(d).join()).toContain('well');
    const e = clone(D); e.well.look.fog.max = 13;
    expect(dataIssues(e).join()).toContain('well');
  });

  it('the same seed draws the same look; the floor as built is all it reads', () => {
    for (const mode of ['rogue', 'dig', 'abyss'] as const) for (const d of [1, 4, 8, 12]) for (let room = 0; room < 3; room++) {
      expect(wellLook(floor(mode, 9, d), room, D)).toEqual(wellLook(floor(mode, 9, d), room, D));
    }
    // change the built floor and the look follows it (nothing else is read)
    const f = floor('abyss', 9, 8), before = wellLook(f, 0, D);
    const g = { ...f, rooms: f.rooms.map((r) => ({ ...r, dg: 2, bleed: 5 })) };
    const after = wellLook(g, 0, D);
    expect([after.dg, after.bleed, after.shape]).toEqual([2, 5, L.shapes[D.dungeons[5].boss]]);
    expect([after.d, after.key, after.side, after.fog]).toEqual([before.d, before.key, before.side, before.fog]);
    // the side is the floor seed's: both sides happen, and different floors of one seed can differ
    const sides = new Set(Array.from({ length: 40 }, (_, i) => wellLook(floor('abyss', i + 1, 6), 0, D).side));
    expect([...sides].sort()).toEqual(['l', 'r']);
    expect(lookKey(1, 4)).not.toBe(lookKey(1, 5));
  });

  it('sky on floors 1–2, dust by depth, 夜雾 from floor 4 thickening to ≤ 12 px, the ground pieced from floor 8', () => {
    let lastFog = 0;
    for (let d = 1; d <= 200; d++) {
      const k = wellLook(floor('abyss', 3, d), 0, D);
      expect(k.sky).toBe(d <= 2);
      expect(k.dust).toBe(d >= 10 ? 2 : d >= 5 ? 1 : 0);
      expect(k.fog > 0).toBe(d >= 4);
      expect(k.fog).toBeLessThanOrEqual(12); expect(k.fog).toBeGreaterThanOrEqual(lastFog); lastFog = k.fog;
      expect(k.bleed !== null).toBe(d >= D.well.bleed); // ten dungeons cleared
      expect(k.line).toBe(d >= D.well.bleed);
      expect(k.floorMix).toBe(d >= L.floor);
      if (k.bleed !== null) { expect(k.bleed).not.toBe(k.dg); expect(k.shape).toBe(L.shapes[D.dungeons[k.bleed].boss]); }
    }
    // one dungeon cleared: nothing to bleed in, nothing pieced
    const one = wellLook(floor('rogue', 3, 5, ctx(1)), 0, D);
    expect([one.bleed, one.shape, one.floorMix]).toEqual([null, null, false]);
  });

  it('a 星影 boss room is the boss\'s own room with no story props', () => {
    const f = floor('abyss', 4, 3);
    const i = f.rooms.findIndex((r) => r.kind === 'boss');
    expect(i).toBeGreaterThanOrEqual(0);
    expect(wellLook(f, i, D).boss).toBe(true);
    expect(wellLook(f, i, D).dg).toBe(f.rooms[i].dg);
    const prev = game.well;
    try { game.well = { floor: f } as never; expect(propRoom()).toBe(-1); } finally { game.well = prev; }
  });

  it('黄铜大厅\'s 星影 room keeps the long table (scenery) without the seat (a story prop)', () => {
    const dg = D.dungeons.findIndex((g) => g.boss === 'baul'), f = floor('abyss', 4, 3);
    const room = f.rooms.length - 1, g = { ...f, rooms: f.rooms.map((r, i) => (i === room ? { ...r, kind: 'boss' as const, dg } : { ...r, kind: 'mob' as const })) };
    const prev = { well: game.well, dungeon: game.dungeon, room: game.room };
    try {
      Object.assign(game, { well: { floor: g }, dungeon: dg, room });
      expect(seatData()).toBeUndefined(); expect(tableData()).toBeDefined();
      game.room = 0; expect(tableData()).toBeUndefined(); // not in the floor's other rooms
    } finally { Object.assign(game, prev); }
  });
});
