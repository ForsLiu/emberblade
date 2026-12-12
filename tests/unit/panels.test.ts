import { describe, expect, it } from 'vitest';
import { closedMode, panelKey, panelMode, type PanelCtx } from '../../src/logic/panels';

const town: PanelCtx = { mode: 'title', ov: 'ovTown', open: null };
const fight: PanelCtx = { mode: 'play', ov: null, open: null }; // a dungeon, the 训练场 and the 修炼场 alike
const paused: PanelCtx = { mode: 'pause', ov: 'ovPause', open: null };

describe('I and K (BACKLOG 82)', () => {
  it('open the equipment and skill panels in 落星镇, a fight (dungeon or 修炼场) and the pause menu', () => {
    expect(panelKey('KeyI', town)).toEqual({ do: 'open', id: 'equip', back: 'town' });
    expect(panelKey('KeyK', town)).toEqual({ do: 'open', id: 'skills', back: 'town' });
    expect(panelKey('KeyI', fight)).toEqual({ do: 'open', id: 'equip', back: 'play' });
    expect(panelKey('KeyK', fight)).toEqual({ do: 'open', id: 'skills', back: 'play' });
    expect(panelKey('KeyK', paused)).toEqual({ do: 'open', id: 'skills', back: 'pause' });
  });
  it('a fight pauses while a panel is open and goes on after; 落星镇 stays a menu', () => {
    expect(panelMode('play')).toBe('pause'); expect(closedMode('play')).toBe('play');
    expect(panelMode('pause')).toBe('pause'); expect(closedMode('pause')).toBe('pause');
    expect(panelMode('town')).toBe('title'); expect(closedMode('town')).toBe('title');
  });
  it('the same key again or Esc closes, back to where it was opened; the other key switches', () => {
    const open: PanelCtx = { mode: 'pause', ov: 'ovEquip', open: { id: 'equip', back: 'play' } };
    expect(panelKey('KeyI', open)).toEqual({ do: 'close', back: 'play' });
    expect(panelKey('Escape', open)).toEqual({ do: 'close', back: 'play' });
    expect(panelKey('KeyK', open)).toEqual({ do: 'open', id: 'skills', back: 'play' });
    expect(panelKey('KeyX', open)).toBeNull();
    expect(panelKey('KeyK', { mode: 'title', ov: 'ovSkills', open: { id: 'skills', back: 'town' } })).toEqual({ do: 'close', back: 'town' });
  });
  it('nothing on other screens (title, results, story lines, other menus) and for other keys', () => {
    for (const c of [{ mode: 'title', ov: 'ovTitle' }, { mode: 'result', ov: 'ovResult' }, { mode: 'title', ov: 'ovStory' }, { mode: 'pause', ov: 'ovHelp' }, { mode: 'title', ov: 'ovSelect' }] as const)
      expect(panelKey('KeyI', { ...c, open: null })).toBeNull();
    expect(panelKey('Escape', fight)).toBeNull();
    expect(panelKey('KeyX', town)).toBeNull();
  });
});
