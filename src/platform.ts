export type RuntimePlatform = 'web' | 'electron' | 'android';

export interface ChiefNativeBridge {
  platform: string;
  isSteamDeck?: boolean;
  quitApp: () => void;
  toggleFullscreen: () => Promise<boolean> | void;
  isFullscreen?: () => Promise<boolean>;
}

interface CapacitorLike {
  isNativePlatform?: () => boolean;
}

type PlatformWindow = Window & {
  chiefNative?: ChiefNativeBridge;
  Capacitor?: CapacitorLike;
};

export function getNativeBridge(): ChiefNativeBridge | null {
  if (typeof window === 'undefined') return null;
  const w = window as PlatformWindow;
  return w.chiefNative ?? null;
}

export function getPlatform(): RuntimePlatform {
  if (typeof window === 'undefined') return 'web';
  if (getNativeBridge()) return 'electron';
  const w = window as PlatformWindow;
  if (w.Capacitor?.isNativePlatform?.()) return 'android';
  return 'web';
}

export function isNativeApp(): boolean {
  return getPlatform() !== 'web';
}

export function isNativeDesktop(): boolean {
  return getPlatform() === 'electron';
}

export function isNativeAndroid(): boolean {
  return getPlatform() === 'android';
}

export function isSteamDeckEnvironment(): boolean {
  const bridge = getNativeBridge();
  if (bridge?.isSteamDeck) return true;
  if (typeof navigator === 'undefined') return false;
  return /SteamDeck/i.test(navigator.userAgent);
}

/**
 * Stabilisce se usare layout/zoom mobile (1.35x + joystick touch flottante).
 * Steam Deck e desktop touch restano SEMPRE in layout desktop.
 */
export function shouldUseMobileLayout(): boolean {
  if (typeof window === 'undefined') return false;
  if (isNativeDesktop() || isSteamDeckEnvironment()) return false;
  if (isNativeAndroid()) return true;

  const hasTouch = Boolean(
    window.matchMedia?.('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0),
  );
  if (!hasTouch) return false;
  const minScreenDim = Math.min(window.screen?.width ?? window.innerWidth, window.screen?.height ?? window.innerHeight);
  return minScreenDim < 900;
}

export function quitApp(): void {
  const bridge = getNativeBridge();
  if (bridge) {
    bridge.quitApp();
  }
}

export function toggleNativeFullscreen(): void {
  const bridge = getNativeBridge();
  if (bridge) {
    void bridge.toggleFullscreen();
  }
}

/**
 * Sottoscrizione al tasto Back hardware su Android (emesso dal wrapper Capacitor via CustomEvent).
 */
export function onAndroidBackButton(handler: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = () => handler();
  window.addEventListener('chief:android-back', listener);
  return () => window.removeEventListener('chief:android-back', listener);
}
