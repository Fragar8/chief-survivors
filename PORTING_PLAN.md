# Chief Survivors Collection — Piano di Porting Multi-Piattaforma

> Piano approvato per il porting di **Chief Survivors Collection** su **Windows**, **Linux / SteamOS (Steam Deck)** e **Android** a partire da **un'unica codebase** (`src/` → `npm run build` → `dist/`).

---

## Architettura Unificata

```text
                ┌──────────────────────────────┐
                │  src/ (Phaser 3 + Vite)      │
                │  + platform.ts + Gamepad API │
                └──────────────┬───────────────┘
                               │  npm run build → dist/
        ┌──────────────────────┼──────────────────────┐
        ▼                      ▼                      ▼
   GitHub Pages           Electron                Capacitor
   (Web Browser)     (Windows .exe +         (Android .apk / .aab)
                     Linux/SteamOS .AppImage)
```

### Perché Electron + Capacitor
- **Windows + Linux / SteamOS (Steam Deck) → Electron (`electron` + `electron-builder`)**: utilizza Chromium (stesso identico WebGL2, Web Audio API e Gamepad API del browser), evitando i noti problemi di WebKitGTK di Tauri su SteamOS/Gamescope.
- **Android → Capacitor (`@capacitor/core` + `@capacitor/android`)**: impacchetta direttamente `dist/` in una WebView Chromium moderna in landscape immersivo, con supporto al tasto Back hardware e fullscreen nativo.
- **Web → GitHub Pages**: continua a funzionare esattamente come oggi (sia in modalità standard sia con `?test=1`).

---

## Fase 1 — Fondamenta Cross-Platform, Gamepad Completo & Fix Nativi (`src/`) *(Completata su `v3-collection` e pubblicata su `main`)*

1. **Rilevamento Piattaforma & Fix Touchscreen Steam Deck (`src/platform.ts`)**:
   - Espone `getPlatform(): 'web' | 'electron' | 'android'`, `isNativeApp()`, `isNativeDesktop()`, `isNativeAndroid()`, più bridge `quitApp()` / `toggleFullscreen()` verso Electron e listener del **tasto Back hardware** su Android.
   - **Fix Steam Deck**: Steam Deck dispone di touchscreen (`maxTouchPoints > 0`), quindi `isTouchDevice()` non deve attivare per errore lo zoom mobile `1.35×` né il joystick touch su Desktop/SteamOS. Il layout mobile si abilita solo su smartphone/tablet.
   - **Analytics & Fullscreen web**: GoatCounter viene caricato solo su protocolli `http:` / `https:` (nessuna chiamata di rete offline nelle build native) e `#fs-btn` web viene nascosto nei wrapper nativi.

2. **Supporto Completo Gamepad (`src/input.ts` + `src/uiNav.ts` + `src/scenes/HudScene.ts`)**:
   - **In partita**: Left Stick analogico (deadzone circolare `0.18`) + D-Pad integrati in `getMoveVector()` (priorità: Tastiera → Gamepad → Touch), con selezione automatica del controller attivo/standard in ambienti multi-pad.
   - **Navigazione spaziale 2D pura (`src/uiNav.ts`)**: `findNextFocusIndex()` gestisce righe e colonne su tutti i menu (Hub Collection, Lista Personaggi, Level Up, Indice con anteprima live delle 12 evoluzioni, Pausa, Menu Test `[T]`, Salvataggio, Game Over/Vittoria), con disambiguazione dell'asse dominante dello stick (`computeNavDirection()`), **anello di focus visivo** (glow ciano + bracket dorati sincronizzati con l'hover del mouse) e micro-tick sonoro `sfx.playUiMove()`:
     - `D-Pad / Left Stick`: sposta il focus tra carte e pulsanti
     - **`A`**: Conferma / Scegli carta / Avvia missione
     - **`B`**: Indietro / Chiudi modale (incluso `#save-json-modal`) / Riprendi
     - **`X`**: Salta scelta (al Level Up) / Ricomincia (a fine partita)
     - **`Y`**: Apri/Chiudi **`◈ INDICE`** (da Hub, Pausa e Level Up)
     - **`LB / RB`**: Cambia tab nell'Indice (`Evoluzioni` ↔ `Set Archetipo`)
     - **`Start / Menu`**: Pausa / Riprendi

3. **Modale Salvataggio JSON in-app, Salvataggio Rapido Locale & Menu Desktop (`index.html`, `src/saveManager.ts`, `src/scenes/HudScene.ts`)**:
   - Aggiunge il pulsante diretto **`SALVA ORA (LOCALE)`** (`saveCurrentProgress()`), che salva subito su `localStorage` senza richiedere export/import JSON (e da Pausa aggiorna eventuali nuovi record di uccisioni/tempo).
   - Sostituisce `window.prompt()` (non supportato in Electron e scomodo su Steam Deck/Android) con un modale HTML interno (`#save-json-modal` con `<textarea>` + pulsanti *Copia*, *Importa*, *Chiudi*, chiudibile con `ESC` o `B`).
   - `src/saveManager.ts` resta disaccoppiato così da poter valutare in seguito la strategia di salvataggio migliore per ciascuna piattaforma (file locale su Desktop, backup cloud/Android, ecc.).
   - Aggiunge il pulsante **`ESCI DAL GIOCO`** nell'Hub e nel Menu Pausa (visibile solo su Desktop/SteamOS).

---

## Fase 2 — Packaging Desktop con Electron (Windows `.exe` + Linux / SteamOS `.AppImage`)

- **`electron/main.cjs`**:
  - Protocollo privilegiato custom **`app://chief-survivors/`** (`protocol.registerSchemesAsPrivileged` + `protocol.handle`) al posto di `file://`: garantisce che `fetch('assets/music/theme.mp3')` in `src/music.ts`, il loader Phaser e `localStorage` persistente funzionino al 100% offline senza blocchi CORS.
  - Avvio automatico in **Fullscreen su Steam Deck** (rilevando `SteamDeck` / `GAMESCOPE_WAYLAND_DISPLAY`), finestra `1280×720` con `F11` / `Alt+Enter` su Windows, sfondo `#05080d` (zero flash bianco), `1280×800` (16:10 Steam Deck) gestito con `Scale.FIT` senza distorsioni.
- **`electron/preload.cjs`**: `contextBridge` minimale (`window.chiefNative`: `quitApp`, `toggleFullscreen`, `platform`).
- **`electron-builder.yml`** + icone app (`build/icon.png`, `build/icon.ico` derivate dallo sprite di Master Chief):
  - **Windows**: `.exe` **Portable** (file singolo) + installer **NSIS**.
  - **Linux / SteamOS**: **`.AppImage` (`x64`)** pronto per Steam Deck (*Aggiungi un gioco non di Steam*).
- **Script `package.json`**: `desktop:dev`, `desktop:build:win`, `desktop:build:linux`.

---

## Fase 3 — Packaging Android con Capacitor (`.apk`)

- **`capacitor.config.ts`** (`appId: 'com.fragar8.chiefsurvivors'`, `appName: 'Chief Survivors Collection'`, `webDir: 'dist'`).
- Progetto Gradle **`android/`** generato con `@capacitor/android`:
  - Orientamento bloccato su **`sensorLandscape`** in `AndroidManifest.xml`.
  - **Immersive Sticky Fullscreen** in `MainActivity.java` (nasconde status bar e navigation bar).
  - Gestione **tasto Back hardware** collegata a Pausa/modali.
  - Icone launcher Android.
- **Script `package.json`**: `android:sync`.

---

## Fase 4 — Build Automatica Multi-Piattaforma (GitHub Actions)

- **`.github/workflows/build-native.yml`** (attivabile manualmente via `workflow_dispatch` o su tag `v*`):
  - **`windows-latest`** → genera e allega **Windows `.exe` (Portable + Setup)**
  - **`ubuntu-latest`** → genera e allega **Linux / SteamOS `.AppImage`**
  - **`ubuntu-latest` (JDK 17 + Android SDK)** → genera e allega **Android `.apk`** installabile direttamente su telefono (senza dover installare Android Studio in locale).

---

## Piano di Verifica

1. `npm run typecheck` e `npm run build` → `0` errori, build web invariata.
2. Verifica su **Windows in locale**: `npm run desktop:dev` (protocollo `app://`, WebGL, SFX + `theme.mp3`, modale JSON in-app, pulsante `ESCI`) e build `.exe` via `npm run desktop:build:win`.
3. Verifica **Gamepad** (unit test + test manuale con controller su tutti i menu e su Steam Deck).
4. Verifica scaffolding **Capacitor Android** (`npx cap sync android` pulito) e validazione YAML di `.github/workflows/build-native.yml`.
