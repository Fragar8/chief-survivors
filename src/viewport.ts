/**
 * Area di gioco adattata alla forma dello schermo.
 * Interfaccia e menu restano nel riquadro 1280x720 al centro (lontano da notch e angoli arrotondati);
 * su telefono e tablet il mondo si estende oltre, così non restano bande nere.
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
