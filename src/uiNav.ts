export type NavDir = 'up' | 'down' | 'left' | 'right';

export interface SpatialNavNode {
  x: number;
  y: number;
  w?: number;
  h?: number;
}

const SAME_ROW_Y_TOLERANCE = 44;
const MIN_HORIZ_DELTA = 8;
const MIN_VERT_DELTA = 16;
const NEAREST_ROW_BAND = 36;
const SINGLE_COL_X_TOLERANCE = 60;

/**
 * Navigazione spaziale 2D pura per menu/griglie con gamepad o frecce.
 * - Orizzontale: si muove solo sulla stessa riga (wrap ai bordi della riga).
 * - Verticale: salta alla riga più vicina scegliendo l'elemento più allineato su X.
 *   Su menu a colonna singola (es. Pausa, Salvataggio) fa wrap verticale.
 */
export function findNextFocusIndex(
  nodes: readonly SpatialNavNode[],
  currentIndex: number,
  dir: NavDir,
): number {
  if (nodes.length === 0) return 0;
  const clamped = Math.max(0, Math.min(nodes.length - 1, currentIndex));
  if (nodes.length === 1) return 0;

  const cur = nodes[clamped];

  if (dir === 'left' || dir === 'right') {
    const sameRow: number[] = [];
    for (let i = 0; i < nodes.length; i++) {
      if (i === clamped) continue;
      if (Math.abs(nodes[i].y - cur.y) <= SAME_ROW_Y_TOLERANCE) {
        sameRow.push(i);
      }
    }
    if (sameRow.length === 0) return clamped;

    let bestIdx = -1;
    let bestDist = Infinity;
    for (const i of sameRow) {
      const dx = dir === 'right' ? nodes[i].x - cur.x : cur.x - nodes[i].x;
      if (dx > MIN_HORIZ_DELTA && dx < bestDist) {
        bestDist = dx;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) return bestIdx;

    // Wrap within the same row
    let wrapIdx = clamped;
    let wrapX = cur.x;
    for (const i of sameRow) {
      if (dir === 'right' ? nodes[i].x < wrapX : nodes[i].x > wrapX) {
        wrapX = nodes[i].x;
        wrapIdx = i;
      }
    }
    return wrapIdx;
  }

  // Vertical navigation ('up' | 'down')
  const candidates: { index: number; primary: number; cross: number }[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (i === clamped) continue;
    const primary = dir === 'down' ? nodes[i].y - cur.y : cur.y - nodes[i].y;
    if (primary > MIN_VERT_DELTA) {
      candidates.push({ index: i, primary, cross: Math.abs(nodes[i].x - cur.x) });
    }
  }

  if (candidates.length > 0) {
    let minPrimary = Infinity;
    for (const c of candidates) {
      if (c.primary < minPrimary) minPrimary = c.primary;
    }
    const band = candidates.filter((c) => c.primary <= minPrimary + NEAREST_ROW_BAND);
    band.sort((a, b) => (a.cross !== b.cross ? a.cross - b.cross : a.primary - b.primary));
    return band[0].index;
  }

  // Wrap around only for single-column menus (Pause, Save modal, etc.)
  const singleColumn = nodes.every((n) => Math.abs(n.x - cur.x) <= SINGLE_COL_X_TOLERANCE);
  if (singleColumn) {
    let wrapIdx = clamped;
    let wrapY = cur.y;
    for (let i = 0; i < nodes.length; i++) {
      if (i === clamped) continue;
      if (dir === 'down' ? nodes[i].y < wrapY : nodes[i].y > wrapY) {
        wrapY = nodes[i].y;
        wrapIdx = i;
      }
    }
    return wrapIdx;
  }

  return clamped;
}
