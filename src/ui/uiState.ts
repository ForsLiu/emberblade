// Browser-side UI state shared by layout, rendering, menus, controls and the tuning panel.
export const ui = {
  /** Touch layout (on-screen pad, portrait layout); switches on at the first touch. */
  touchMode: matchMedia('(pointer:coarse)').matches,
  tuneOpen: false,
  /** The 修炼场 panel is open (not folded up; BACKLOG 41). */
  dojoOpen: false,
  tuneBuilt: false,
  /** Id of the overlay being shown, and where "返回" goes from help / editor. */
  curOv: null as string | null,
  /** The I / K panel open now and where closing goes (BACKLOG 82; ui/panels.ts); cleared whenever another overlay shows. */
  panel: null as { id: 'equip' | 'skills'; back: 'play' | 'pause' | 'town' } | null,
  subReturn: 'ovTitle',
  /** The page of touch skill keys shown (`skillbar.pages`, BACKLOG 84). */
  padPage: 0,
};
