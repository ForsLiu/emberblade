// 落星镇 ambience (BACKLOG 35, docs/STORY.md 十二个可以点亮的人): every person lit adds one layer of sound. Pure: which
// layers play and when each note falls; the Web Audio synthesis is in src/townAudio.ts behind the `Voice` interface.
import { W, type Backdrop, type Flags, type Game } from './state';
import { PEOPLE } from './story';

/** Layers (town.json `sounds` keys, people.json `town.sound`) of the people lit so far, in ascending order. */
export function townLayers(flags: Flags): number[] {
  const out: number[] = [];
  for (const [id, p] of Object.entries(PEOPLE)) if (flags.rescued[id] && p.town?.sound) out.push(p.town.sound);
  return [...new Set(out)].sort((a, b) => a - b);
}

/** The ambience plays only behind the 落星镇 picture (menus over it), never in a dungeon, the title or the sky, and never muted. */
export const townSoundOn = (mode: Game['mode'], backdrop: Backdrop, muted: boolean): boolean => mode === 'title' && backdrop === 'town' && !muted;

/** × the loudness of an ambience layer while `n` layers play (town.json `duck`), so that 落星镇's music stays heard under twelve of them (BACKLOG 196). */
export function townDuck(n: number): number {
  const D = W.D.town.duck, i = D.findIndex((r) => r[0] >= n), b = D[i < 0 ? D.length - 1 : i], a = i > 0 ? D[i - 1] : b;
  return 10 ** ((a === b ? b[1] : a[1] + (b[1] - a[1]) * (n - a[0]) / (b[0] - a[0])) / 20);
}

/** What actually makes sound. `gain`: × the layer's own loudness. `begin` / `end` open and close the output (closing silences notes already scheduled). */
export interface Voice { begin(): void; end(): void; note(layer: number, t: number, beat: number, gain: number): void }

/** Schedules each layer's beats a little ahead of the audio clock. Creates nothing while off or without an audio clock. */
export class TownPlayer {
  playing = false;
  /** Notes handed to the voice since the page loaded (tests and the debug hook). */
  notes = 0;
  /** Layer → start time of its next cycle not scheduled yet. */
  private next = new Map<number, number>();
  /** The start of a cycle of the `solo` layer playing now (its cycles are `every` s apart), or null. */
  private solo: { at: number; id: number } | null = null;
  constructor(private voice: Voice, private look = 0.25) {}

  /** `now`: the audio clock (s), null when there is no audio yet; `on`: townSoundOn(...); `layers`: townLayers(...). */
  tick(now: number | null, on: boolean, layers: number[]): void {
    if (now === null || !on || !layers.length) { this.stop(); return; }
    if (!this.playing) { this.voice.begin(); this.playing = true; }
    for (const id of [...this.next.keys()]) if (!layers.includes(id)) this.next.delete(id);
    const S = W.D.town.sounds, low = townDuck(layers.length);
    this.solo = null;
    for (const id of [...layers].sort((a, b) => Number(!!S[String(b)]?.solo) - Number(!!S[String(a)]?.solo))) { // the `solo` one first: the others go by its cycle
      const p = S[String(id)]; if (!p) continue;
      let c = this.next.get(id) ?? now + p.at;
      // after a stall (hidden tab) skip the cycles that are already over instead of playing them all at once
      if (c < now) c += Math.ceil((now - c) / p.every) * p.every;
      if (p.solo) this.solo = { at: c, id };
      while (c < now + this.look) { p.beats.forEach((b, i) => { if (this.held(id, c + b, p.len)) return; this.voice.note(id, c + b, i, p.solo ? 1 : low); this.notes++; }); c += p.every; }
      this.next.set(id, c);
    }
  }
  /** A note of layer `id` from `t` for `len` s would sound over the `solo` layer: it is left out. */
  private held(id: number, t: number, len: number): boolean {
    const s = this.solo; if (!s || s.id === id) return false;
    const p = W.D.town.sounds[String(s.id)], a = s.at + Math.min(...p.beats), b = s.at + Math.max(...p.beats) + p.len, k = Math.floor((t + len - a) / p.every) * p.every;
    return t < b + k; // the last of its cycles to begin before the note is over
  }
  stop(): void { if (this.playing) { this.voice.end(); this.playing = false; } this.next.clear(); }
}
