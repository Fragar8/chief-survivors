/**
 * Gestione centralizzata di tastiera (WASD / Frecce) e joystick touch flottante.
 *
 * Perché NON usiamo i listener di Phaser?
 * Perché quando Phaser mette in pausa GameScene (es. al Level Up o nel menu Test),
 * azzera o perde gli eventi `keyup`, costringendo il giocatore a ripremere i tasti.
 * Tracciando lo stato su `window`, il movimento riprende in modo fluido subito dopo la pausa.
 */
const held = new Set<string>();
const PREVENT_CODES = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

// Parametri joystick touch flottante (in pixel CSS)
const JOY_MAX_RADIUS = 56; // escursione massima della manopola
const JOY_DEADZONE = 7; // zona morta centrale anti-micro-tocchi
const JOY_LEASH_RADIUS = 72; // se il dito supera questo raggio, la base "insegue" il dito

let joystickEnabled = false;
let activePointerId: number | null = null;
let baseX = 0;
let baseY = 0;
let touchVx = 0;
let touchVy = 0;
let visualShown = false;

let joyContainer: HTMLElement | null = null;
let joyBase: HTMLElement | null = null;
let joyKnob: HTMLElement | null = null;

function ensureJoyDom(): boolean {
  if (typeof document === 'undefined') return false;
  if (!joyContainer) joyContainer = document.getElementById('touch-joystick');
  if (!joyBase) joyBase = document.getElementById('joy-base');
  if (!joyKnob) joyKnob = document.getElementById('joy-knob');
  return Boolean(joyContainer && joyBase && joyKnob);
}

function updateJoyDom(knobX: number, knobY: number, show: boolean): void {
  if (!ensureJoyDom()) return;
  if (show) {
    joyContainer!.classList.add('visible');
    joyBase!.style.left = `${baseX}px`;
    joyBase!.style.top = `${baseY}px`;
    joyKnob!.style.left = `${knobX}px`;
    joyKnob!.style.top = `${knobY}px`;
  } else {
    joyContainer!.classList.remove('visible');
  }
}

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0,
  );
}

export function clearTouchVector(): void {
  activePointerId = null;
  touchVx = 0;
  touchVy = 0;
  visualShown = false;
  updateJoyDom(0, 0, false);
}

export function setTouchJoystickEnabled(enabled: boolean): void {
  joystickEnabled = enabled;
  if (!enabled) clearTouchVector();
}

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      held.add(e.code);
    },
    { capture: true },
  );
  window.addEventListener(
    'keyup',
    (e) => {
      held.delete(e.code);
    },
    { capture: true },
  );

  window.addEventListener(
    'pointerdown',
    (e) => {
      if ((e.target as HTMLElement | null)?.closest?.('#fs-btn')) return;
      if (!joystickEnabled || e.pointerType !== 'touch' || activePointerId !== null) return;
      activePointerId = e.pointerId;
      baseX = e.clientX;
      baseY = e.clientY;
      touchVx = 0;
      touchVy = 0;
      visualShown = false;
    },
    { passive: true },
  );

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerId !== activePointerId) return;
      let dx = e.clientX - baseX;
      let dy = e.clientY - baseY;
      let dist = Math.hypot(dx, dy);

      // Se il dito si allontana oltre il "guinzaglio", sposta la base dietro il dito
      if (dist > JOY_LEASH_RADIUS) {
        const shift = dist - JOY_LEASH_RADIUS;
        baseX += (dx / dist) * shift;
        baseY += (dy / dist) * shift;
        dx = e.clientX - baseX;
        dy = e.clientY - baseY;
        dist = Math.hypot(dx, dy);
      }

      // Rimappa la distanza [deadzone..maxRadius] sull'intervallo normalizzato [0..1]
      if (dist < JOY_DEADZONE) {
        touchVx = 0;
        touchVy = 0;
      } else {
        visualShown = true;
        const mag = Math.min(1, (dist - JOY_DEADZONE) / (JOY_MAX_RADIUS - JOY_DEADZONE));
        touchVx = (dx / dist) * mag;
        touchVy = (dy / dist) * mag;
      }

      if (visualShown) {
        const clamped = Math.min(dist, JOY_MAX_RADIUS);
        const kx = baseX + (dist > 0 ? (dx / dist) * clamped : 0);
        const ky = baseY + (dist > 0 ? (dy / dist) * clamped : 0);
        updateJoyDom(kx, ky, true);
      }
    },
    { passive: true },
  );

  const onPointerEnd = (e: PointerEvent) => {
    if (e.pointerId === activePointerId) clearTouchVector();
  };
  window.addEventListener('pointerup', onPointerEnd, { passive: true });
  window.addEventListener('pointercancel', onPointerEnd, { passive: true });

  window.addEventListener('blur', () => {
    held.clear();
    clearTouchVector();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      held.clear();
      clearTouchVector();
    }
  });
}

/**
 * Restituisce il vettore di movimento corrente (normalizzato a lunghezza <= 1).
 * Priorità: tastiera prima del joystick touch.
 */
export function getMoveVector(): { vx: number; vy: number; len: number } {
  let vx = 0;
  let vy = 0;
  if (held.has('KeyA') || held.has('ArrowLeft')) vx -= 1;
  if (held.has('KeyD') || held.has('ArrowRight')) vx += 1;
  if (held.has('KeyW') || held.has('ArrowUp')) vy -= 1;
  if (held.has('KeyS') || held.has('ArrowDown')) vy += 1;
  const len = Math.hypot(vx, vy);
  if (len > 0) {
    return { vx: vx / len, vy: vy / len, len: 1 };
  }
  const tlen = Math.hypot(touchVx, touchVy);
  if (tlen > 0) {
    return { vx: touchVx, vy: touchVy, len: Math.min(1, tlen) };
  }
  return { vx: 0, vy: 0, len: 0 };
}

export function clearHeldKeys(): void {
  held.clear();
  clearTouchVector();
}
