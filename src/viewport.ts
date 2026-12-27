/**
 * Area di gioco adattata alla forma dello schermo.
 * I menu restano nel riquadro 1280x720 al centro; su telefono e tablet il mondo si estende oltre
 * e l'HUD di gioco si aggancia ai bordi dello schermo (`computeHudEdges`), così non restano bande vuote.
 */
export const GAME_W = 1280;
export const GAME_H = 720;
/** Estensione massima: 21.5:9 in larghezza, 4:3 in altezza. */
export const VIEW_MAX_W = 1720;
export const VIEW_MAX_H = 960;
/** Angolo in alto a sinistra dell'area massima, nelle coordinate del riquadro 1280x720. */
export const VIEW_X = (GAME_W - VIEW_MAX_W) / 2;
export const VIEW_Y = (GAME_H - VIEW_MAX_H) / 2;

export function computeViewSize(screenW: number, screenH: number, extend: boolean): { w: number; h: number } {
  const aspect = screenW / screenH;
  // In verticale resta il 16:9 con l'invito a ruotare
  if (!extend || !(aspect > 1)) return { w: GAME_W, h: GAME_H };
  if (aspect >= GAME_W / GAME_H) return { w: Math.min(VIEW_MAX_W, Math.round(GAME_H * aspect)), h: GAME_H };
  return { w: GAME_W, h: Math.min(VIEW_MAX_H, Math.round(GAME_W / aspect)) };
}

/** Spostamenti dai bordi del riquadro 1280x720 ai bordi utili dello schermo (0 = nessuno spazio extra). */
export interface HudEdges {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Distanza minima dal bordo (px CSS), per gli angoli arrotondati anche senza notch. */
const MIN_INSET_PX = 12;
/** Distanza dal bordo già prevista dalla cornice dell'HUD nel riquadro 1280x720. */
const FRAME_MARGIN = 12;

/** Aree coperte da notch, fotocamera e barra Home, lette dall'elemento #safe-area (px CSS). */
export function readSafeInsets(): Insets {
  const el = document.getElementById('safe-area');
  if (!el) return { left: 0, right: 0, top: 0, bottom: 0 };
  const cs = getComputedStyle(el);
  const px = (s: string) => parseFloat(s) || 0;
  return { left: px(cs.paddingLeft), right: px(cs.paddingRight), top: px(cs.paddingTop), bottom: px(cs.paddingBottom) };
}

/** `unitsPerPx`: unità di gioco per ogni px CSS. */
export function computeHudEdges(viewW: number, viewH: number, insets: Insets, unitsPerPx: number): HudEdges {
  const free = (margin: number, inset: number) =>
    Math.max(0, margin - Math.max(0, Math.max(inset, MIN_INSET_PX) * unitsPerPx - FRAME_MARGIN));
  const mx = (viewW - GAME_W) / 2;
  const my = (viewH - GAME_H) / 2;
  return {
    left: -free(mx, insets.left),
    right: free(mx, insets.right),
    top: -free(my, insets.top),
    bottom: free(my, insets.bottom),
  };
}
