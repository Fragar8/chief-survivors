import { isNativeDesktop, shouldUseMobileLayout } from './platform';
import type { NavDir } from './uiNav';

export type { NavDir };

/**
 * Gestione centralizzata di tastiera (WASD / Frecce), HTML5 Gamepad API (Steam Deck / controller)
 * e joystick touch flottante.
 *
 * Perché NON usiamo i listener di Phaser per la tastiera?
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

export type InputMode = 'keyboard' | 'gamepad' | 'touch';
export type GamepadAction =
  | 'up'
  | 'down'
  | 'left'
  | 'right'
  | 'confirm'
  | 'back'
  | 'skip'
  | 'index'
  | 'pause'
  | 'tabPrev'
  | 'tabNext';

const GP_STICK_DEADZONE = 0.18;
const GP_NAV_THRESHOLD = 0.55;
const GP_NAV_INITIAL_DELAY_MS = 280;
const GP_NAV_REPEAT_MS = 140;

const GP_BUTTON_MAP: readonly { idx: number; action: GamepadAction }[] = [
  { idx: 0, action: 'confirm' }, // A / Cross
  { idx: 1, action: 'back' }, // B / Circle
  { idx: 2, action: 'skip' }, // X / Square
  { idx: 3, action: 'index' }, // Y / Triangle
  { idx: 4, action: 'tabPrev' }, // LB / L1
  { idx: 5, action: 'tabNext' }, // RB / R1
  { idx: 9, action: 'pause' }, // Start / Menu
];

let domModalOpen = false;
let lastInputMode: InputMode = 'keyboard';
let activeGamepadIndex: number | null = null;
let prevGpButtons: boolean[] = [];
let gpNavDir: NavDir | null = null;
let gpNavNextAt = 0;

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
  return shouldUseMobileLayout();
}

export function isDomModalOpen(): boolean {
  return domModalOpen;
}

export function setDomModalOpen(open: boolean): void {
  domModalOpen = open;
  if (open) {
    held.clear();
    clearTouchVector();
    snapshotGamepadButtons();
  }
}

export function getLastInputMode(): InputMode {
  return lastInputMode;
}

export function isUsingGamepad(): boolean {
  return lastInputMode === 'gamepad';
}

export function isGamepadConnected(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return false;
  const pads = navigator.getGamepads();
  return Boolean(pads && Array.from(pads).some((p) => p && p.connected));
}

export function resetGamepadState(): void {
  prevGpButtons = [];
  gpNavDir = null;
  gpNavNextAt = 0;
}

function snapshotGamepadButtons(): void {
  gpNavDir = null;
  gpNavNextAt = 0;
  const gp = getActiveGamepad();
  if (!gp) {
    prevGpButtons = [];
    return;
  }
  prevGpButtons = [];
  for (const { idx } of GP_BUTTON_MAP) {
    prevGpButtons[idx] = Boolean(gp.buttons[idx]?.pressed);
  }
}

/** Funzione pura per convertire D-Pad o stick sinistro nella direzione dominante dei menu. */
export function computeNavDirection(
  ax: number,
  ay: number,
  dpadUp: boolean,
  dpadDown: boolean,
  dpadLeft: boolean,
  dpadRight: boolean,
  threshold = GP_NAV_THRESHOLD,
): NavDir | null {
  if (dpadUp) return 'up';
  if (dpadDown) return 'down';
  if (dpadLeft) return 'left';
  if (dpadRight) return 'right';

  if (Math.hypot(ax, ay) >= threshold) {
    return Math.abs(ax) >= Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : ay < 0 ? 'up' : 'down';
  }
  return null;
}

/** Funzione pura per mappare lo stick analogico con deadzone circolare su [0..1]. */
export function computeStickVector(
  ax: number,
  ay: number,
  deadzone = GP_STICK_DEADZONE,
): { vx: number; vy: number; len: number } {
  const dist = Math.hypot(ax, ay);
  if (dist < deadzone || dist === 0) {
    return { vx: 0, vy: 0, len: 0 };
  }
  const scaled = Math.min(1, (dist - deadzone) / (1 - deadzone));
  return {
    vx: (ax / dist) * scaled,
    vy: (ay / dist) * scaled,
    len: scaled,
  };
}

function getActiveGamepad(): Gamepad | null {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return null;
  const pads = navigator.getGamepads();
  if (!pads) return null;

  let firstStandard: Gamepad | null = null;
  let firstConnected: Gamepad | null = null;

  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (!p || !p.connected) continue;
    if (!firstConnected) firstConnected = p;
    if (!firstStandard && p.mapping === 'standard') firstStandard = p;

    const hasButton = p.buttons.some((b) => b?.pressed);
    const hasStick = Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) >= GP_STICK_DEADZONE;
    if (hasButton || hasStick) {
      activeGamepadIndex = i;
      return p;
    }
  }

  if (activeGamepadIndex !== null) {
    const remembered = pads[activeGamepadIndex];
    if (remembered && remembered.connected) return remembered;
  }

  return firstStandard ?? firstConnected;
}

function readGamepadMove(): { vx: number; vy: number; len: number } {
  const gp = getActiveGamepad();
  if (!gp) return { vx: 0, vy: 0, len: 0 };

  const ax = gp.axes[0] ?? 0;
  const ay = gp.axes[1] ?? 0;
  const stick = computeStickVector(ax, ay);
  if (stick.len > 0) return stick;

  let dx = 0;
  let dy = 0;
  if (gp.buttons[14]?.pressed) dx -= 1;
  if (gp.buttons[15]?.pressed) dx += 1;
  if (gp.buttons[12]?.pressed) dy -= 1;
  if (gp.buttons[13]?.pressed) dy += 1;
  const len = Math.hypot(dx, dy);
  if (len > 0) return { vx: dx / len, vy: dy / len, len: 1 };
  return { vx: 0, vy: 0, len: 0 };
}

/**
 * Legge le azioni discrete del gamepad (edge detection sui pulsanti + repeat direzionale sui menu).
 */
export function pollGamepadActions(nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now()): GamepadAction[] {
  const gp = getActiveGamepad();
  if (!gp) {
    resetGamepadState();
    return [];
  }

  if (domModalOpen) {
    let backPressed = false;
    for (const { idx, action } of GP_BUTTON_MAP) {
      const pressed = Boolean(gp.buttons[idx]?.pressed);
      const wasPressed = Boolean(prevGpButtons[idx]);
      prevGpButtons[idx] = pressed;
      if (action === 'back' && pressed && !wasPressed) {
        lastInputMode = 'gamepad';
        backPressed = true;
      }
    }
    gpNavDir = null;
    gpNavNextAt = 0;
    return backPressed ? ['back'] : [];
  }

  const actions: GamepadAction[] = [];

  for (const { idx, action } of GP_BUTTON_MAP) {
    const pressed = Boolean(gp.buttons[idx]?.pressed);
    const wasPressed = Boolean(prevGpButtons[idx]);
    prevGpButtons[idx] = pressed;
    if (pressed && !wasPressed) {
      lastInputMode = 'gamepad';
      actions.push(action);
    }
  }

  // Directional navigation from D-Pad or Left Stick (dominant axis)
  const dir = computeNavDirection(
    gp.axes[0] ?? 0,
    gp.axes[1] ?? 0,
    Boolean(gp.buttons[12]?.pressed),
    Boolean(gp.buttons[13]?.pressed),
    Boolean(gp.buttons[14]?.pressed),
    Boolean(gp.buttons[15]?.pressed),
  );

  if (dir !== gpNavDir) {
    gpNavDir = dir;
    if (dir) {
      lastInputMode = 'gamepad';
      actions.push(dir);
      gpNavNextAt = nowMs + GP_NAV_INITIAL_DELAY_MS;
    }
  } else if (dir && nowMs >= gpNavNextAt) {
    lastInputMode = 'gamepad';
    actions.push(dir);
    gpNavNextAt = nowMs + GP_NAV_REPEAT_MS;
  }

  return actions;
}

export function clearTouchVector(): void {
  activePointerId = null;
  touchVx = 0;
  touchVy = 0;
  visualShown = false;
  updateJoyDom(0, 0, false);
}

export function setTouchJoystickEnabled(enabled: boolean): void {
  joystickEnabled = isNativeDesktop() ? false : enabled;
  if (!joystickEnabled) clearTouchVector();
}

if (typeof window !== 'undefined') {
  window.addEventListener(
    'keydown',
    (e) => {
      if (domModalOpen) return;
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      held.add(e.code);
      lastInputMode = 'keyboard';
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
      if (domModalOpen) return;
      if ((e.target as HTMLElement | null)?.closest?.('#fs-btn, #save-json-modal')) return;
      if (!joystickEnabled || e.pointerType !== 'touch' || activePointerId !== null) return;
      activePointerId = e.pointerId;
      baseX = e.clientX;
      baseY = e.clientY;
      touchVx = 0;
      touchVy = 0;
      visualShown = false;
      lastInputMode = 'touch';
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
    resetGamepadState();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      held.clear();
      clearTouchVector();
      resetGamepadState();
    }
  });
}

/**
 * Restituisce il vettore di movimento corrente (normalizzato a lunghezza <= 1).
 * Priorità: Tastiera -> Gamepad (stick / D-Pad) -> Joystick touch.
 */
export function getMoveVector(): { vx: number; vy: number; len: number } {
  if (domModalOpen) return { vx: 0, vy: 0, len: 0 };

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

  const gp = readGamepadMove();
  if (gp.len > 0) {
    lastInputMode = 'gamepad';
    return gp;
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
  resetGamepadState();
}
