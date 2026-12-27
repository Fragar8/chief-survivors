import { setDomModalOpen } from './input';
import { t } from './i18n';
import { isAppleMobile, isInstalledApp, isNativeApp, shouldUseMobileLayout } from './platform';

/** Installazione come PWA: service worker, richiesta di Chrome/Android e istruzioni per iPhone/iPad. */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

let installPrompt: InstallPromptEvent | null = null;
let escHandler: ((ev: KeyboardEvent) => void) | undefined;

export function setupPwa(): void {
  if (isNativeApp()) return;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    installPrompt = ev as InstallPromptEvent;
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = null;
    closeInstallModal();
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // update(): senza, il browser può rimandare il controllo di una nuova versione
    navigator.serviceWorker
      .register('./sw.js')
      .then((reg) => reg.update())
      .catch(() => {});
  }
}

/** Su telefono e tablet sempre (Safari non avvisa se l'app è installabile), su desktop solo se il browser lo propone. */
export function canOfferInstall(): boolean {
  if (isNativeApp() || isInstalledApp()) return false;
  return installPrompt !== null || shouldUseMobileLayout();
}

export function openInstallModal(): void {
  const modal = document.getElementById('install-modal');
  const steps = document.getElementById('install-steps');
  const confirm = document.getElementById('install-confirm') as HTMLButtonElement | null;
  const close = document.getElementById('install-close') as HTMLButtonElement | null;
  if (!modal || !steps || !confirm || !close) return;

  const txt = t().install;
  const setText = (id: string, text: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('install-title', txt.title);
  setText('install-desc', shouldUseMobileLayout() ? txt.desc : txt.descDesktop);
  setText('install-note', isAppleMobile() ? txt.iosSaveNote : '');
  const list = installPrompt ? [] : isAppleMobile() ? txt.iosSteps : txt.otherSteps;
  steps.replaceChildren(
    ...list.map((s) => {
      const li = document.createElement('li');
      li.textContent = s;
      return li;
    }),
  );
  confirm.textContent = txt.confirm;
  confirm.style.display = installPrompt ? 'inline-block' : 'none';
  close.textContent = txt.close;

  confirm.onclick = () => {
    const ev = installPrompt;
    installPrompt = null; // l'evento è utilizzabile una sola volta
    closeInstallModal();
    void ev?.prompt().catch(() => {});
  };
  close.onclick = () => closeInstallModal();
  escHandler = (ev) => {
    if (ev.key === 'Escape') closeInstallModal();
  };
  window.addEventListener('keydown', escHandler);
  setDomModalOpen(true);
  modal.classList.add('open');
}

export function closeInstallModal(): void {
  const modal = document.getElementById('install-modal');
  if (!modal?.classList.contains('open')) return;
  modal.classList.remove('open');
  if (escHandler) window.removeEventListener('keydown', escHandler);
  escHandler = undefined;
  setDomModalOpen(false);
}
