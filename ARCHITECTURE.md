# Chief Survivors — Architettura e Guida al Progetto

> Documento di riferimento per sviluppatori e agenti AI che dovranno riprendere in mano **Chief Survivors** in futuro. Contiene la mappa completa di architettura, flussi, sistemi, asset, convenzioni e insidie note (*gotchas*).

---

## 1. Panoramica del progetto

**Chief Survivors** è un prototipo browser top-down in stile *Vampire Survivors* ispirato ad **Halo**, costruito con **TypeScript + Phaser 3 + Vite**, giocabile sia su **desktop** sia su **mobile** (touch joystick flottante, zoom adattivo, pulsante schermo intero stile player video).

### Flusso completo di una partita (campagna continua a 4 fasi)

Il timer principale in alto è un **conto alla rovescia da `08:30` a `00:00`**:

1. **Fase 1 — Sbarco (`08:30 → 05:30`, elapsed `0:00–3:00`)**
   - Ponte metallico luminoso, nessun overlay scuro.
   - `0:05`: messaggio radio `(IA)` *"Rilevate pattuglie ostili. Resisti fino al punto d'incontro."*
   - Solo **Grunt**, poi dal minuto `1:30` si aggiungono i **Jackal** con scudo energetico azzurro.
2. **Fase 2 — Resistenza (`05:30 → 02:30`, elapsed `3:00–6:00`)**
   - Transizione di 3s verso atmosfera blu/viola + particelle di pulviscolo.
   - Messaggio radio `(IA)` *"Il nemico sta inviando le truppe d'élite. Preparati."*
   - Si aggiungono **Elite (fucile)**, **Elite (spada)** (`3:45`), **Hunter** naturali rari (`3:30`, max 2 attivi, cooldown 24s) e il **mini-boss Hunter garantito** a `4:30` (con barra HP e Cassa Evoluzione garantita).
3. **Fase 3 — Flood (`02:30 → 00:00`, elapsed `6:00–8:30`)**
   - Pausa spawn di `5s`, poi transizione di 3s verso nebbia verdastro/giallastra ai bordi + spore fluttuanti.
   - Messaggi radio in coda: `(ALLARME)` → `(CUSTODE)`.
   - Arriva il **Custode come alleato** (orbita vicino a Chief e spara laser azzurri ai Flood più vicini).
   - Orda fitta di **Flood Infection**, **Combat (Umano)**, **Combat (Covenant)** e **Carrier** (esplodono rilasciando 4 parassiti piccoli).
4. **Fase 4 — Tradimento, Bossfight e Fuga (`00:00`)**
   - Il timer principale resta bloccato su **`00:00` (rosso)** durante la bossfight.
   - Tutti i nemici normali vengono spazzati via con un'onda d'urto e lo scudo si ricarica al 100%.
   - **Pausa di tensione di `6s`** (`preBossPauseMs`): il Custode tremola tra azzurro e rosso, parte il messaggio radio `(IA)` *"Aspetta! Non vuole fermare i parassiti, vuole distruggere tutto!"* e appare in alto l'avviso `⚠ ANOMALIA CUSTODE — ATTACCO TRA Xs ⚠`.
   - **Bossfight Custode (`75000 HP`)**: occhio rosso, barra HP in alto con percentuale, laser rossi telegrafati e evocazione periodica di **droni Sentinel scudati (`drone2shield`)** che arrivano **fuori dallo schermo** (alla rottura dello scudo passano a **`drone2`**).
   - **Sconfitta del Custode**: esplosione azzurra/rossa, drop di **1 Cassa Evoluzione garantita** e avvio immediato della **Fuga ed Estrazione**:
     - Overlay rosso pulsante ai bordi + scintille arancioni/rosse intense + beep d'allarme periodici.
     - Messaggio radio `(ALLARME)`: *"Reattore critico! Raggiungi il punto d'estrazione!"*
     - Countdown di **`45s`** in alto (`00:45 → 00:00`, con decimi sotto i 10s).
     - Spawn **super fitto** di Flood e droni Sentinel.
     - Grande **cerchio verde luminoso** piazzato a `2400px` dal punto di morte del boss, con **freccia verde direzionale** sul bordo dello schermo (e blip verde pulsante sul Motion Tracker).
     - **Vittoria**: restare dentro il cerchio per **`2s` continui** mostra **`MISSIONE COMPLETATA`**.
     - **Sconfitta**: se il timer arriva a `0` prima dell'estrazione, esplosione del reattore e Game Over **`REATTORE DETONATO — ESTRAZIONE FALLITA`**.

---

## 2. Stack tecnologico, comandi e deploy

- **Engine**: Phaser `^3.90.0` (Arcade Physics, WebGL/Canvas auto, `roundPixels: true`, `1280×720` con `Scale.FIT`)
- **Linguaggio**: TypeScript `^7.1.2`
- **Bundler**: Vite `^8.4.4` (`base: './'` in `vite.config.ts`)
- **Audio**: Web Audio API procedurale (SFX) + player musicale gapless in loop con un brano per il menu (`home`) e uno per campagna (`musicTrack`: `battle` o `halo2`; file in `BALANCE.audio.musicTracks`, su bus condiviso)
- **Analytics**: GoatCounter caricato condizionalmente da `src/main.ts` (`setupWebAnalytics()`, solo su protocolli `http:`/`https:`, disattivato nelle build native)

### Comandi npm (`package.json`)
```bash
npm run dev        # Server di sviluppo locale con HMR (di solito http://localhost:5173/)
npm run build      # Typecheck (tsc) + build di produzione in dist/
npm run typecheck  # Solo controllo tipi TypeScript (tsc --noEmit)
npm run preview    # Anteprima locale del build in dist/
```

### Strategia Git e GitHub Pages
- **Repository**: `https://github.com/Fragar8/chief-survivors`
- **URL online (standard)**: `https://fragar8.github.io/chief-survivors/` *(modalità produzione, senza menu/preset di test)*
- **URL con ambienti di test (`?test=1`)**: `https://fragar8.github.io/chief-survivors/?test=1` *(branch `dev`, servito da `/dev/`; abilita la pagina TEST e `[T] TEST`)*
- **Branch e Tag**:
  - **`main`**: branch pubblicato sul link standard.
  - **`dev`**: branch di sviluppo attivo della **Chief Survivors Collection**, pubblicato su `?test=1`.
  - **`v3-collection`**: vecchio branch di sviluppo, sostituito da `dev`.
  - Tag **`v2-halo1`**: snapshot stabile pre-Collection (solo Halo 1).
  - Tag **`v1-classic`** (`f7806ae`): snapshot storico della vecchia versione v1 (sprite classici, Brute/Super Brute).
- **Deploy**: `.github/workflows/deploy-pages.yml` a ogni push su `main` o `dev` compila entrambi i branch e pubblica un solo sito (`main` in `/`, `dev` in `/dev/`).

> Su Windows, se `git` o `gh` non sono nel PATH standard della shell:
> `$env:Path = "C:\Program Files\Git\cmd;C:\Program Files\GitHub CLI;" + $env:Path`

---

## 3. Struttura delle cartelle e mappa dei file

```text
chief_survivors/
├── .github/workflows/
│   └── deploy-pages.yml       # Build & deploy automatico su GitHub Pages (main in /, dev in /dev/)
├── public/
│   ├── manifest.webmanifest   # Metadati PWA / fullscreen mobile
│   ├── icons/                 # Icone PWA (192, 512, maskable) e apple-touch-icon per iOS
│   └── assets/                # UNICA sorgente degli sprite runtime (copiati in dist/ da Vite)
│       ├── chief2.png         # Protagonista (attivo)
│       ├── arbiter.png        # Arbiter (sbloccabile completando Halo 1)
│       ├── grunt2.png         # Grunt (attivo)
│       ├── jackal2.png        # Jackal con scudo (attivo)
│       ├── elite2fucile.png   # Elite fucile (attivo)
│       ├── elite2spada.png    # Elite spada (attivo)
│       ├── hunter2.png        # Hunter mini-boss / raro Fase 2 (attivo)
│       ├── flood2.png         # Flood Infection Form (attivo, facesLeft: true)
│       ├── flood2umano.png    # Flood Combat Form umano (attivo)
│       ├── flood2covenant.png # Flood Combat Form covenant (attivo)
│       ├── flood2grosso.png   # Flood Carrier esplosivo (attivo)
│       ├── drone2shield.png   # Drone Sentinel con scudo azzurro (attivo)
│       ├── drone2.png         # Drone Sentinel senza scudo (attivo)
│       ├── music/
│       │   ├── home_theme.mp3 # Musica del menu iniziale
│       │   ├── halo2_theme.mp3 # Musica della seconda campagna
│       │   └── theme.mp3      # Colonna sonora 8-bit in loop (opzionale; supporta anche .ogg/.wav e bgm.*)
│       └── *.png              # Sprite legacy v1 conservati (player, grunt, elite, brute, super_brute)
├── index.html                 # Viewport mobile, CSS #app flexbox, #touch-joystick, #rotate-hint, #fs-btn, #save-json-modal
├── pwa/sw.js                  # Modello del service worker (offline): versione ed elenco file compilati dalla build
├── vite.config.ts             # Configurazione Vite (base: './') + generazione di dist/sw.js
├── tsconfig.json              # Configurazione TypeScript
├── package.json
├── ARCHITECTURE.md            # Questo documento
├── ROADMAP.md                 # Roadmap evolutiva (Collection, 12x12x4 Halo, future campagne)
├── PORTING_PLAN.md            # Piano di porting multi-piattaforma (Windows, Linux/SteamOS, Android)
└── src/
    ├── main.ts                # Bootstrap Phaser, fitViewport() mobile, fullscreen #fs-btn (nascosto in app native), F11 desktop, GoatCounter condizionale (solo http/https)
    ├── platform.ts            # Rilevamento piattaforma (web/electron/android), fix touchscreen Steam Deck (shouldUseMobileLayout), bridge nativo quit/fullscreen/Back Android
    ├── viewport.ts            # GAME_W/GAME_H (riquadro UI 1280x720) e area di gioco estesa su mobile (computeViewSize, VIEW_*)
    ├── pwa.ts                 # Registrazione service worker, richiesta/istruzioni di installazione (#install-modal)
    ├── uiNav.ts               # Navigazione spaziale 2D pura (findNextFocusIndex) per menu/griglie con gamepad
    ├── balance.ts             # UNICO file di configurazione per tutti i numeri di bilanciamento, nemici, fasi, drop, armi, archetipi
    ├── characters.ts          # Personaggi giocabili (Master Chief, Arbiter + Active Camo + requisiti sblocco)
    ├── saveManager.ts         # Salvataggio persistente JSON su localStorage ('chief_survivors_save'), saveCurrentProgress() diretto + export/import
    ├── metaUpgrades.ts        # Potenziamenti permanenti: catalogo, livelli (limitati al massimo), costi, acquisto e bonus
    ├── campaigns/
    │   ├── types.ts           # Interfacce CampaignConfig, CampaignId ('halo1'|'halo2'|'halo3')
    │   ├── halo1.ts           # Campagna Halo 1 — Installazione 04 (estratta da BALANCE)
    │   └── index.ts           # Registro campagne (Halo 1 'playable', Halo 2 'preview' = solo dev/?test=1, Halo 3 'coming_soon')
    ├── upgrades.ts            # Catalogo 12 armi Halo, 12 passivi, 12 evoluzioni, tag Archetipo, chiavi icone
    ├── grimoire.ts            # Catalogo INDICE (12 evoluzioni attive + 4 Set Archetipo)
    ├── i18n.ts                # Rilevamento lingua browser e dizionari IT / EN
    ├── input.ts               # Tastiera globale (sganciata da pausa Phaser), HTML5 Gamepad API (deadzone, asse dominante, multi-pad, pass-through B su modali DOM) + joystick touch flottante
    ├── sfx.ts                 # Sintetizzatore Web Audio API (armi base + 6 nuove armi Halo, scudo, esplosioni, laser, allarme, vittoria, playUiMove) + bus globale [M]
    ├── music.ts               # Player musicale gapless in loop (ducking/filtro in pausa & level up, toggle [N] persistente)
    ├── testPresets.ts         # 13 ambienti prefabbricati di test, ognuno con la sua campagna (attivi in DEV o con ?test=1)
    ├── scenes/
    │   ├── BootScene.ts       # Caricamento PNG da public/assets/ + texture procedurali (mappa, FX, icone 48x48)
    │   ├── GameScene.ts       # Gameplay core: player, nemici, fasi, armi base, gemme XP, level up, Victory/GameOver
    │   └── HudScene.ts        # Visore HUD parallelo sopra GameScene, inventario 6×2, radar, radio, frecce, modali
    └── systems/
        ├── WeaponFx.ts        # Effetti visivi delle armi: una sagoma diversa per arma (solo disegno, nessun danno)
        ├── AtmosphereManager.ts # Overlay tinta/nebbia fisso a schermo, vignetta rossa emergenza, pulviscolo/spore/scintille
        ├── CustodianSystem.ts   # Macchina a 5 stati del Custode (inactive/ally/betraying/hostile/defeated)
        ├── EscapeSystem.ts      # Fuga 45s, spawn fitto, cerchio verde estrazione, controllo hold 2s
        ├── ExtraWeapons.ts      # Needler, Spartan Laser, Droni Sentinella e rispettive evoluzioni
        ├── ArsenalWeapons.ts    # M90 Shotgun, SRS99 Sniper, M41 SPNKr, Hammer, Turret, Power Drain (+ evoluzioni)
        ├── SynergySystem.ts     # Calcolo puro dei 4 Set di Archetipo (2/3 e 3/3) e modificatori
        └── WorldDrops.ts        # Casse walk-over, pickup Bio-Gel/Scudo/Magnete anti-spam, casse rifornimenti dorate
```

---

## 4. Architettura Phaser e ordine dei layer (Depth)

### Flusso delle scene
```text
BootScene  ──(start)──>  GameScene  ──(launch parallelo)──>  HudScene
```
- `GameScene` gestisce il mondo di gioco e subisce lo **zoom mobile** (`1.35x`, `BALANCE.display.mobileCameraZoom`).
- `HudScene` gira **sopra** `GameScene` senza zoom, così barre, inventario, radio e modali restano sempre nitidi e proporzionati.
- La comunicazione avviene tramite riferimento diretto (`this.hud()` da `GameScene` / `this.gs` da `HudScene`) e alcuni eventi (`phaseChanged`, `finalEscapeStarted`, `bossPhaseReady`).

### Ordine dei layer (`depth`)
| Scena | Depth | Elemento |
|---|---|---|
| `GameScene` | `-10`, `-9` | Pavimento metallico infinito (`tile`, `tileBig`, `setScrollFactor(0)`) |
| `GameScene` | `3–5` | Gemme XP, casse, pickup, cerchio verde estrazione (`EscapeSystem`), etichetta estrazione |
| `GameScene` | `5–8` | Nemici (`grunt2`..`hunter2`), proiettili, particelle morte/scia, `supernovaRing` |
| `GameScene` | `9–12` | Ombra Chief, sprite `playerVisual`, droni, lame, `shieldBubble`, Custode, raggi laser |
| `GameScene` | `15` | Barre HP mini-boss (Hunter) e numeri del danno flottanti |
| `GameScene` | `40` | `AtmosphereManager.tintOverlay` (tinta fase) |
| `GameScene` | `41` | `AtmosphereManager.fogOverlay` (nebbia/vignetta bordi) |
| `GameScene` | `41.5` | `AtmosphereManager.emergencyOverlay` (bordo rosso pulsante Fuga Finale) |
| `GameScene` | `42` | Particelle ambientali fisse (`dust`, `spores`, `embers`) |
| `HudScene` | `20` | Pannello inventario armi/passivi (6×2 slot) |
| `HudScene` | `32–35` | Barra boss Custode, barra estrazione, avviso pre-boss, freccia direzionale, barra radio |
| `HudScene` | `100` | Modale Level Up (3 carte + `◈ INDICE [I]`, `RISORTEGGIA [R]`, `SALTA SCELTA [X]` e `Auto Kit Medico` se restano solo medkit) |
| `HudScene` | `140` | Menu `[T] TEST` (solo dev / `?test=1`) |
| `HudScene` | `150` | Schermate iniziali (`startScreenMode`: hub, campagne, personaggio, potenziamenti, indice, test) |
| `HudScene` | `200` | Modali `SPARTAN CADUTO` (Game Over) e `MISSIONE COMPLETATA` (Vittoria) |

---

## 5. Dettaglio dei sistemi principali

### 5.1 Armi, Passivi, Evoluzioni e Set di Archetipo
Ogni arma ha livello massimo **5**. Quando un'arma è al **LV 5** e il player possiede almeno **1 livello** del passivo abbinato, diventa disponibile la carta dorata di **Evoluzione** (al Level Up o da una Cassa Rifornimenti dorata). Il pool conta **12 armi Halo × 12 passivi × 12 evoluzioni `1:1`** su inventario **`6×2`**:

| Archetipo | Arma Base | Passivo richiesto | Evoluzione | Effetto principale |
|---|---|---|---|---|
| **Cinetico** | **MA5 Fucile d'Assalto** (`ma5`) | Caricatore Rapido (`fireRate`) | **Minigun al Plasma** | Alta cadenza, proiettili al plasma perforanti (`pierce: 2`) |
| **Cinetico** | **Fucile a Pompa M90** (`shotgun`) | Servomotori Mjolnir (`speed`) | **Scattershot Z-180** | Schegge di luce solida rimbalzanti (ricochet) + micro-boost velocità |
| **Cinetico** | **Cecchino SRS99** (`sniper`) | Visore VISR Tattico (`crit`) | **Raggio Binario Z-750** | Doppio raggio perforante a critico garantito con esplosione all'uccisione |
| **Plasma** | **Aghi al Plasma** (`needler`) | Raffica Multipla (`multishot`) | **Tempesta di Aghi** | Salve da 5 aghi a ricerca, Supercombinazione a 3 accumuli |
| **Plasma** | **Lama Energetica** (`blade`) | Raccoglitore XP (`magnet`) | **Anello Supernova** | 5 lame + anello energetico permanente con danno continuo |
| **Plasma** | **Granata al Plasma** (`grenade`) | Amplificatore d'Area (`area`) | **Bomba Gravitazionale** | Singolarità che attira i nemici prima di esplodere |
| **Pesante** | **Laser Spartan** (`spartanLaser`) | Munizioni AP (`damage`) | **Cannone MAC Orbitale** | Triplo raggio perforante ampio (`+10%` danno) |
| **Pesante** | **Lanciarazzi M41 SPNKr** (`rocket`) | Condensatore Forerunner (`cooldown`) | **MLRS-2 Hydra** | Salva rapida di 4 mini-missili guidati a ricerca multipla |
| **Pesante** | **Martello Gravitazionale** (`hammer`) | Corazza in Titanio-A (`armor`) | **Pugno di Rukt** | Doppia onda gravitazionale che respinge e rallenta (scala con armatura) |
| **Tech** | **Drone Sentinella** (`drone`) | Scudo Potenziato (`shield`) | **Sciame Sentinella** | 4 droni con fulmini a catena + rigenerazione scudo passiva |
| **Tech** | **Torretta AIE-486H** (`turret`) | Nucleo a Fusione MJOLNIR (`duration`) | **Torretta Gauss M68** | Fino a 3 torrette Gauss perforanti a lunga durata e cadenza |
| **Tech** | **Drenaggio Energetico** (`powerDrain`) | Placche Rinforzate (`health`) | **Campo Rigeneratore** | Impulsi EMP rapidi con fulmini ad arco e micro-cura continua |

I **4 Set di Archetipo** (calcolati in `src/systems/SynergySystem.ts`) si attivano con **`2/3`** e **`3/3`** armi dello stesso archetipo: **Cinetico** (critico/cadenza → *Schegge Critiche*), **Plasma** (danno scudi/area → *Instabilità/Vulnerabile*), **Pesante** (danno/knockback → *Slancio Distruttivo*), **Tech** (durata/portata → *Rete Tattica*). Tabella completa in [ROADMAP.md](ROADMAP.md). Quando tutte le armi e i passivi sono massimizzati ed evolvibili, il Level Up propone `medkit` e mostra il pulsante per abilitare **Auto Kit Medico**.

### 5.2 Nemici e proprietà speciali (`ENEMY_TYPES` in `src/balance.ts`)
- `shieldHp` + `unshieldedTex`: il nemico assorbe i colpi sullo scudo (flash azzurro) e, se `unshieldedTex` è impostato, cambia sprite e ricalcola scala/hitbox alla rottura dello scudo (usato dai droni `drone2shield` → `drone2`).
- `facesLeft`: per gli sprite disegnati rivolti a sinistra (`flood2.png`) inverte la logica di `flipX`.
- `maxActive` / `minSpawnIntervalMs`: limitano gli spawn naturali per fase (es. `hunter` in Fase 2: max 2 simultanei, minimo 24s tra spawn).
- `splitCount` / `splitBlastRadius`: alla morte esplode e genera parassiti figli (`floodCarrier` → 4 `floodInfection`).
- `isMiniBoss` / `isCustomBoss`: `hunter` ha barra HP sopra la testa; `custodian` usa IA dedicata (`CustodianSystem`) e barra HP fissa in alto nell'HUD.
- **Ottimizzazione GPU mobile sui Flood**: in `GameScene.killEnemy()` e `triggerBossPhase()`, qualsiasi nemico con `def.kind.startsWith('flood')` non genera particellari di morte né cerchi esplosivi in `ADD` (restano audio e split dei 4 parassiti dei Carrier).
- **Costi per frame da tenere bassi su mobile**: mai un `Graphics.fillCircle` per nemico (il radar usa un pool di immagini `radarDot`), mai `Text.setText`/`setColor` a ogni colpo o frame (i numeri di danno usano il font bitmap `damageFont`, che copre solo l'ASCII 32-126; l'HUD usa `setTextColor()`). La separazione tra nemici è in `GameScene.separateEnemies()`: una volta per frame e solo vicino allo schermo.
- **Targeting visibile a schermo**: `GameScene.isEnemyOnScreen()` filtra il bersaglio in base a `cameras.main.worldView` per evitare che le armi (MA5, Granata, Needler, Laser, Drone, Custode alleato) sparino a nemici ancora fuori schermo su mobile (`zoom: 1.35`).
- **Menu Pausa, Level Up & Hub**: `HudScene` espone **`◈ INDICE [I]`** nell'Hub Collection, nel Menu Pausa (`⏸ PAUSA` / `P` / `ESC`) e nel **Level Up** (dove è disponibile anche **`SALTA SCELTA [X]`**). Il modale **Salvataggio** offre il salvataggio diretto su `localStorage` (`SALVA ORA (LOCALE)`) e l'export/import JSON tramite `#save-json-modal`. Su desktop nativo (Electron) compare anche **`ESCI DAL GIOCO`** in Hub e Pausa. Tutti i menu usano navigazione spaziale 2D (`src/uiNav.ts`) e anello di focus visivo per gamepad.

- **Flusso menu iniziale**: `showStartOverlay` → `showCampaignSelect` → `showCharacterSelectOverlay` → `beginMission`; `showUpgradesScreen` è il negozio e `showTestPage` (solo dev / `?test=1`) raccoglie i preset. `startScreenBack()` risale di un livello per `ESC`, `B` e Back Android.
- **HUD agganciato ai bordi**: ogni elemento dell'HUD di gioco si posiziona nel riquadro `1280×720` e si registra con `pin(obj, 'left' | 'right' | null, 'top' | 'bottom' | null)`; ciò che è disegnato a ogni frame usa `this.edges`. I menu restano centrati.
- **Testi leggibili su mobile**: il canvas `1280×720` è rimpicciolito a circa metà sui telefoni. Usare `fs(desktop, mobile)` con minimi mobile di `22` nei menu, `20` nell'HUD e pulsanti alti almeno `78`, creati con `makeButton()`.
- **Indice a pagine** (`showIndexModal`, `flipIndexPage`): 3 evoluzioni per pagina e un Set per pagina, raggruppati per archetipo. Si sfoglia con ◀ ▶, swipe, frecce o `LB` / `RB`.
- **Campagne in prova** (`status: 'preview'`): `isCampaignPlayable()` le apre solo in dev o con `?test=1`; la vittoria non registra il completamento, non sblocca personaggi e non dà i +100 crediti. La seconda campagna (`campaigns/halo2.ts`) ha città al neon (0:00), rovine sommerse (2:00) l'Araldo di Vetro (4:15, `HeraldSystem`), la prova della Campana Sommersa (5:15, `BellSystem`), la cittadella spezzata (6:00) e la Ruggine (7:15), poi finisce a 8:30. Le fasi seguono `missionMs`, non `elapsed`: con `untilBoss` l'orologio si ferma finché il boss o la prova non sono conclusi e poi salta alla fase dopo. `FactionSystem` gestisce i ribelli alleati e gli scontri tra i nemici con `faction` (`BALANCE.factions`): ricalcola bersagli e danni ogni 250 ms e le sue uccisioni non contano per il giocatore. Ogni fase sceglie il pavimento con `floor`; i raggi dei boss sono in `BossBeams`. I segnaposto sono in `BootScene.makeHalo2Placeholders()`: basta caricare in `preload()` un'immagine con la stessa chiave per sostituirli.
- **Potenziamenti permanenti**: valori in `BALANCE.metaUpgrades`, livelli in `permanentUpgrades` del salvataggio, bonus applicati da `GameScene.resetBaseStats()`. I preset di test li ignorano.
- **Riconoscibilità delle armi** (`src/systems/WeaponFx.ts`): ogni arma ha una forma propria (stella al plasma, cristalli, vampata con fumo, martello e crepe, esagono elettrico, ventaglio, mirino...). Una nuova arma deve avere una sagoma nuova, non un cerchio di un altro colore. `notifyWeaponFired(id)` fa pulsare la sua icona nell'inventario.
- **Risorteggi**: `GameScene.rerollsLeft` = `BALANCE.upgrades.baseRerolls` + potenziamento `reroll`, ripristinato da `resetBaseStats()`. `rollUpgrades(avoid)` mette in fondo le carte appena viste; `canRerollChange()` nasconde il pulsante quando nessuna carta può cambiare.

### 5.3 Drop e Pool Gemme XP (`WorldDrops.ts` + `GameScene.ts`)
- **Casse sulla mappa**: si aprono camminandoci sopra (no sparo richiesto).
- **Anti-spam pickup**: limiti in `BALANCE.drops` (`maxActivePickups`, `enemyPickupMinIntervalMs`, `xpMagnetCooldownMs`, riduzione progressiva `lateGameDropScaleStartSec`). I medkit pesano di più quando `hp < 60%`.
- **Super-Gemme XP**: il pool è limitato a `600` gemme. Se è pieno, `spawnGem()` **non regala XP**: somma il valore a una gemma vicina trasformandola in una **Super-Gemma fucsia** scalata per valore.

### 5.4 Radio HUD sequenziale (`HudScene.ts`)
- Barra semitrasparente in basso con etichetta colorata (`IA` azzurro, `CUSTODE` oro, `ALLARME` rosso).
- Non mette mai in pausa il gioco. Con `queue = true`, i messaggi vengono accodati in `radioQueue` e riprodotti uno dopo l'altro senza troncarsi.
- La freccia direzionale verde d'estrazione legge `this.radioActive` e alza `padYBot` (`142px`) così non si sovrappone mai alla barra radio quando il punto d'estrazione è a sud.

### 5.5 Bilanciamento chiave attuale (`src/balance.ts`)
- Partita: `510s` (`08:30`) fino al tradimento del Custode.
- Custode: `75000 HP`, `preBossPauseMs: 6000`, `summonCooldownMs: 2200` (5–8 droni, cap 26, spawnati fuori schermo).
- Fuga finale: `45s`, distanza `2400px`, raggio `115px`, hold `2s`, spawn fitto (`130ms`, batch `6`, burst iniziale `18`).
- Orda Flood: batch `6 → 12` ogni `420 → 85ms`, ondata da `40`. Pochi nemici ma resistenti, per il frame rate mobile: se cambi il numero di spawn, scala in proporzione inversa HP, XP e drop dei Flood.
- Tetto nemici: `enemies.maxActive: 450`, ignorato dai mini-boss (l'Hunter garantito deve sempre apparire).
- Crediti a fine partita: `kills / 5`, più `100` in caso di vittoria.
- Drop/cure: `medkitHealRatio: 0.45`, `maxCrates: 7`, `crateSpawnIntervalMs: 14500`, `maxChests: 4`, `maxActivePickups: 12`, `cratePickupChance: 0.6`.

---

## 6. Insidie note (*Gotchas*) per futuri agenti AI

1. **`public/assets/` vs `dist/assets/`**: Vite **svuota `dist/`** ad ogni `npm run build`. Mettere nuovi sprite SEMPRE in `public/assets/`, mai solo in `dist/assets/`.
2. **Riutilizzo istanza `GameScene`**: su `scene.restart()`, Phaser **non** riesegue gli inizializzatori di campo della classe. Ogni nuova variabile di stato di `GameScene` deve essere resettata dentro `init()`.
3. **Proiezione mondo → schermo con zoom mobile**: su smartphone la camera ha `zoom = 1.35`. Quando si disegnano indicatori in `HudScene` basati su coordinate mondo (es. freccia d'estrazione), usare sempre:
   ```ts
   const sx = (worldX - cam.worldView.x) * cam.zoom;
   const sy = (worldY - cam.worldView.y) * cam.zoom;
   ```
4. **Input tastiera durante le pause**: non sostituire `src/input.ts` con `scene.input.keyboard.createCursorKeys()` perché si blocca quando `GameScene` va in pausa al Level Up. Anche `HudScene` ascolta `keydown` su `window`: Phaser ignora gli eventi con `preventDefault`, che `input.ts` applica alle frecce.
5. **Protezione click accidentali nei modali**: `HudScene` usa `levelUpReadyAt` e `gameOverReadyAt` (ritardo di 260–400ms) per evitare che un click in gioco scelga subito una carta o riavvii la partita.
6. **Test headless offline**: `src/main.ts` inietta dinamicamente GoatCounter (`//gc.zgo.at/count.js`) solo su protocolli `http:`/`https:`. Nei browser headless senza rete si può vedere un `net::ERR_NAME_NOT_RESOLVED` previsto e innocuo — va ignorato negli script di test automatici.
7. **`GameScene.init()` gira prima del menu**: le statistiche che dipendono da scelte o acquisti fatti nel menu vanno ricalcolate in `beginMission()` (vedi `resetBaseStats()`).
8. **Tipi TypeScript / Phaser 3.90**: in `AtmosphereManager.ts`, `EmitZoneData` richiede `{ type: 'random', source: { getRandomPoint(point) { ... } } }`.

---

## 7. Ricettario rapido per future modifiche

- **Bilanciare difficoltà, HP, ratei, drop o fasi**: modifica solo [src/balance.ts](src/balance.ts).
- **Aggiungere o sostituire uno sprite nemico**:
  1. Salva il PNG scontornato in `public/assets/<nome>.png`.
  2. Caricalo in `BootScene.preload()` con `this.load.image('<chiave>', 'assets/<nome>.png')`.
  3. Aggiungilo/aggiornalo in `ENEMY_TYPES` dentro `src/balance.ts` (ricorda `facesLeft: true` se guarda a sinistra).
  4. Aggiungine il colore radar in `HudScene.drawRadar()` e la priorità laser in `ExtraWeapons.pickLaserTarget()`.
- **Aggiungere un nuovo evento o messaggio radio**:
  1. Estendi `RadioMessageKey` in `src/balance.ts`.
  2. Aggiungi il testo in italiano e inglese in `src/i18n.ts` (`radio.lines`).
  3. Aggiungi la voce `events` nella fase desiderata dentro `PHASES` (`src/balance.ts`).
- **Aggiungere una nuova arma o evoluzione**:
  1. Aggiungi l'ID in `src/upgrades.ts` (`WeaponId`, `ICON_TEXTURE_KEYS`, `UPGRADES`, `EVOLUTIONS`).
  2. Aggiungi `maxLevels` e parametri arma in `src/balance.ts`.
  3. Aggiungi testi IT/EN in `src/i18n.ts` e icona procedurale in `BootScene.makeIcons()` (o PNG in `public/assets/`).
  4. Implementa la logica in `GameScene.ts` o `ExtraWeapons.ts` e collega il caso in `GameScene.applyUpgrade()`.
- **Pubblicare nuove modifiche online su GitHub Pages**:
  - Lo sviluppo avviene sul branch **`dev`**, che viene poi unito (`merge`) su **`main`** e pushato su `origin/main` (il workflow `.github/workflows/deploy-pages.yml` aggiornerà automaticamente `https://fragar8.github.io/chief-survivors/` e `?test=1`).
