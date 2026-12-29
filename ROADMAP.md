# Chief Survivors Collection — Roadmap & Piano Tecnico

Documento di riferimento versionato nel repository con lo stato di avanzamento della **Chief Survivors Collection**, la progettazione delle meccaniche roguelike e la predisposizione per il futuro roguelite.

---

## Step 1 — Fondamenta Collection, Salvataggio e Personaggi *(Completato su `v3-collection`)*

Obiettivo: trasformare il prototipo singolo (solo Halo 1 / Master Chief) in una struttura multi-campagna e multi-personaggio con salvataggio persistente locale.

- **Git e snapshot sicuro**:
  - Tag annotato **`v2-halo1`** su `main` (snapshot stabile di Halo 1 solo online su GitHub Pages).
  - Sviluppato su **`v3-collection`** (commit `d1d877e`); il branch attivo ora è **`dev`**.
- **Layer Multi-Campagna (`src/campaigns/`)**:
  - `types.ts`: interfacce `CampaignId` (`'halo1' | 'halo2' | 'halo3'`), `CampaignStatus`, `CampaignConfig`.
  - `halo1.ts`: campagna attuale estratta in **Halo 1 — Installazione 04** (`08:30`, 4 fasi, Custode, Fuga Finale 45s).
  - `index.ts`: registro campagne con **Halo 1** giocabile **Halo 2** in prova (`preview`, solo con `?test=1`) e **Halo 3** predisposto come `coming_soon`.
- **Layer Multi-Personaggio (`src/characters.ts` + `public/assets/arbiter.png`)**:
  - **Master Chief** (`chief`, sbloccato di default): arma iniziale `MA5`, `100 HP`, `100 Scudo`, *Fortuna dello Spartan* (`-15%` attesa ricarica scudo, `+10%` velocità ricarica), visore `#4fd8ff`.
  - **Arbiter — Thel 'Vadam** (`arbiter`, requisito: completare `halo1`): arma iniziale `Lama Energetica`, `85 HP`, `115 Scudo`, `+12%` velocità, `+10%` danno, **Mimetizzazione Attiva** (`2.5s` invisibile, immune ai contatti, `+25%` velocità alla rottura scudo, CD `14s`), visore `#c27bff`, sprite reale `public/assets/arbiter.png`.
- **Salvataggio Persistente (`src/saveManager.ts`)**:
  - Chiave `localStorage`: **`chief_survivors_save`** (JSON versionato con sanitizzazione e fallback sicuro ai default).
  - Dati salvati: `credits`, `unlockedCharacters` (inizialmente solo `['chief']`), `completedCampaigns`, `permanentUpgrades`, `bestKills`, `bestSurvivalMs`.
  - Salvataggio automatico a fine partita (`recordMatchEnd()`), acquisto (`recordPurchase()`), accredito (`addCredits()`) e sblocco personaggio (`unlockCharacter()`).
  - Funzioni **`saveCurrentProgress(snapshot?)`** (salvataggio diretto su `localStorage` tramite il tasto **`SALVA ORA (LOCALE)`**, con aggiornamento record anche da Pausa), **`exportSaveCode()`** e **`importSaveCode(jsonCode)`** collegate al modale **Salvataggio & Record** e al modale HTML in-app `#save-json-modal` (accessibile da Hub e Pausa).
- **UI Collection (`src/scenes/HudScene.ts`, `src/i18n.ts`)**:
  - **Hub Collection** con card campagne, riepilogo crediti/record, operativo attivo e pulsanti `PERSONAGGI`, `SALVATAGGIO`, `INIZIA MISSIONE`.
  - **Pagina dedicata `LISTA PERSONAGGI`**: Master Chief evidenziato/selezionabile; **Arbiter oscurato** (silhouette scura, badge `🔒 BLOCCATO`) con requisito **`Finisci il primo livello (Halo 1)`** finché la campagna non viene completata.
  - Banner di sblocco in Vittoria, crediti guadagnati in Game Over/Vittoria, tema colore visore dinamico per personaggio, indicatore *Mimetizzazione Attiva* e pulsanti `MENU COLLECTION`.
  - Guard in `GameScene.updateWeapon()` (`if (!(this.upgradeLevels.ma5 ?? 0)) return;`) e controlli rapidi in `[T] TEST` (`ARBITER: ON/OFF`, `VITTORIA TEST`).

---

## Step 2 — Stratificazione Roguelike Halo *(Completato su `v3-collection`)*

Obiettivo: eliminare la convergenza verso un'unica build mantenendo l'inventario **`6×2`**, portando il pool a **12 Armi Halo × 12 Passivi Halo × 12 Evoluzioni `1:1`** e aggiungendo **4 Set di Archetipo (`2/3` e `3/3`)**.

### Matrice 12 Armi Halo × 12 Passivi × 12 Evoluzioni

| Archetipo | # | Arma Base | Passivo Sinergico | Evoluzione | Identità di Gameplay |
|---|---|---|---|---|---|
| **Cinetico** (`kinetic`) | 1 | `ma5` — MA5 Fucile d'Assalto *(esistente)* | `fireRate` (Caricatore Rapido) | Minigun al Plasma | Fuoco automatico rapido → plasma perforante |
| **Cinetico** (`kinetic`) | 2 | `shotgun` — Fucile a Pompa M90 *(Halo CE–3)* | `speed` (Servomotori Mjolnir) | **Scattershot Z-180** *(Halo 4/5)* | Cono ravvicinato ad alto knockback → schegge di luce solida rimbalzanti (ricochet) + micro-boost velocità |
| **Cinetico** (`kinetic`) | 3 | `sniper` — Fucile di Precisione SRS99 *(Halo CE–Inf.)* | `crit` (**Visore VISR Tattico**) *(NUOVO)* | **Raggio Binario Z-750** *(Halo 4/5)* | Mira al nemico con più HP sullo schermo, linea perforante con `+25%` crit base → doppio raggio a critico garantito con esplosione all'uccisione |
| **Plasma** (`plasma`) | 4 | `needler` — Aghi al Plasma *(esistente)* | `multishot` (Raffica Multipla) | Tempesta di Aghi | Aghi a ricerca + Supercombinazione |
| **Plasma** (`plasma`) | 5 | `blade` — Lama Energetica *(esistente)* | `magnet` (Raccoglitore XP) | Anello Supernova | Lame orbitanti → anello energetico continuo |
| **Plasma** (`plasma`) | 6 | `grenade` — Granata al Plasma *(esistente)* | `area` (Amplificatore d'Area) | Bomba Gravitazionale | Esplosione ad area → singolarità che attira + detona |
| **Pesante** (`heavy`) | 7 | `spartanLaser` — Laser Spartan *(esistente)* | `damage` (Munizioni AP) | Cannone MAC Orbitale | Raggio caricato perforante → triplo raggio |
| **Pesante** (`heavy`) | 8 | `rocket` — Lanciarazzi M41 SPNKr *(Halo CE–Inf.)* | `cooldown` (**Condensatore Forerunner**) *(NUOVO)* | **Lanciamissili MLRS-2 Hydra** *(Halo 5/Inf.)* | Razzo pesante verso il cluster più denso con ampia esplosione + knockback → salva rapida di 4 mini-missili a guida multipla |
| **Pesante** (`heavy`) | 9 | `hammer` — Martello Gravitazionale *(Halo 3–Inf.)* | `armor` (**Corazza in Titanio-A**) *(NUOVO)* | **Pugno di Rukt** *(Halo 2)* | Schianto radiale pesante attorno al player con forte spinta (scala anche con `armor`) → doppia onda gravitazionale che rallenta i nemici |
| **Tech** (`tech`) | 10 | `drone` — Drone Sentinella *(esistente)* | `shield` (Scudo Potenziato) | Sciame Sentinella | Droni orbitanti → 4 droni chain lightning + regen scudo |
| **Tech** (`tech`) | 11 | `turret` — Torretta AIE-486H *(Halo 3–Inf.)* | `duration` (**Nucleo a Fusione MJOLNIR**) *(NUOVO)* | **Torretta Gauss M68** *(Halo 2–4)* | Schiera torrette UNSC temporanee a terra che sparano ai nemici vicini (scala con `duration`) → torrette Gauss perforanti ad alta cadenza e lunga durata |
| **Tech** (`tech`) | 12 | `powerDrain` — Drenaggio Energetico *(Halo 3)* | `health` (Placche Rinforzate) | **Campo Rigeneratore** *(Halo 3)* | Sfera EMP ad anello periodico che rallenta nemici e infligge danno doppio agli scudi → impulsi più rapidi con fulmini ad arco e campo verde rigenerante legato a `maxHp` |

### Bonus Set di Archetipo (`2/3` e `3/3`)

| Archetipo | Colore HUD | Bonus Tier 1 (`2/3` armi) | Bonus Tier 2 (`3/3` armi) |
|---|---|---|---|
| **Cinetico** (`kinetic`) | `#ffd35a` | `+10%` Probabilità Critico globale e `+15%` cadenza/velocità armi Cinetiche | **Schegge Critiche**: ogni colpo critico genera un micro-scoppio di schegge (`35%` del danno) sui nemici adiacenti |
| **Plasma** (`plasma`) | `#d96bff` | `+30%` danno agli scudi nemici e `+15%` raggio d'area Plasma | **Instabilità al Plasma**: i nemici colpiti da armi Plasma diventano *Vulnerabili* (`+20%` danno da tutte le fonti per `3s`, scala con `duration`) |
| **Pesante** (`heavy`) | `#ff6a4a` | `+18%` danno armi Pesanti e `+30%` forza di knockback | **Slancio Distruttivo**: ogni uccisione con arma Pesante riduce di `0.1s` il cooldown residuo delle armi Pesanti (con rate-limit di sicurezza) |
| **Tech** (`tech`) | `#38f2b8` | `+20%` durata e portata per Droni, Torrette e Drenaggio Energetico | **Rete Tattica**: `+15%` rigenerazione scudo e `-10%` cooldown globale aggiuntivo |

### Architettura implementata nello Step 2
- **`src/systems/SynergySystem.ts`** *(nuovo)*: calcolo puro di conteggi archetipo, tier attivi (`0 / 1 / 2`), oggetto `SynergyModifiers` e preview di sblocco set per le carte di Level Up.
- **`src/systems/ArsenalWeapons.ts`** *(nuovo)*: implementazione modulare delle 6 nuove armi Halo (`shotgun`, `sniper`, `rocket`, `hammer`, `turret`, `powerDrain`) e rispettive evoluzioni, con targeting filtrato via `isEnemyOnScreen()` e FX leggeri per mobile/Flood.
- **`src/balance.ts`**: parametri base e per livello di `crit`, `cooldown` (floor `0.45`), `armor`, `duration`, sezione `BALANCE.archetypes` e blocchi `BALANCE.weapons` per le 6 nuove armi.
- **`src/upgrades.ts`**: estensione `WeaponId` (`12`), `PassiveId` (`12`), `ICON_TEXTURE_KEYS` (`25`), `EVOLUTIONS` (`12`), `ArchetypeId` su ogni arma.
- **`src/scenes/GameScene.ts`**: pipeline danni centralizzata (critico, scudi Plasma, *Vulnerabile*, Schegge Critiche, riduzione cooldown Pesanti su kill, armatura giocatore, helper `applyEnemySlow()` e `knockbackEnemy()`).
- **`src/systems/ExtraWeapons.ts`**: hook `cooldownMul`, `durationMul`, `synergyMods` e `reduceHeavyCooldown(ms)`.
- **`src/scenes/BootScene.ts` / `src/sfx.ts` / `src/i18n.ts`**: 10 nuove icone 48×48, texture proiettili/torrette, 6 nuovi suoni procedurali e traduzioni IT/EN.
- **`src/scenes/HudScene.ts`**: striscia compatta Set di Archetipo sotto l'inventario `6×2`, badge Archetipo sulle carte di Level Up, toast di attivazione Set, **`◈ INDICE [I]`** live (tutte le 12 evoluzioni attive + stati `SET 2/3` / `★ SET 3/3`) accessibile da Hub/Pausa/**Level Up** e **`SALTA SCELTA [X]`** al Level Up.

---

## Step 2.5 — Nuova interfaccia e Potenziamenti permanenti *(Completato)*

- **Menu iniziale**: `CAMPAGNE`, `POTENZIAMENTI`, `INDICE`, `SALVATAGGIO`; percorso Campagne → personaggio → missione.
- **Potenziamenti permanenti (`src/metaUpgrades.ts`)**: 7 voci da 5 livelli acquistabili con i crediti. Costi ed effetti in `BALANCE.metaUpgrades` sono valori di partenza da rifinire giocando.
- **Risorteggio al Level Up**: 3 gratis a partita, fino a 8 con il potenziamento permanente `reroll`.
- **Indice a pagine** per archetipo e testi/pulsanti ingranditi su mobile in tutte le schermate e nell'HUD.

---

## Step 3 — Nuove Campagne & Roguelite Originale *(Futuro)*

- **Seconda campagna** *(in prova, solo con `?test=1`)*: tappe 1-3 completate in `src/campaigns/halo2.ts` (vedi [docs/SECONDA_CAMPAGNA.md](docs/SECONDA_CAMPAGNA.md)); tappe rimanenti in [docs/PIANO_SECONDA_CAMPAGNA.md](docs/PIANO_SECONDA_CAMPAGNA.md).
- **Halo 3 — L'Arca**: nuovo modulo `src/campaigns/halo3.ts`.
- **Nuovi personaggi** (es. ODST / Serg. Johnson) con tratti unici e requisiti di sblocco dedicati in `src/characters.ts`.
- **Progressione Roguelite originale**: evoluzione del negozio di potenziamenti permanenti (Step 2.5), oltre al risorteggio già presente.

---

## Porting Multi-Piattaforma *(Approvato — vedi [PORTING_PLAN.md](PORTING_PLAN.md))*

Piano approvato per distribuire la stessa codebase (`dist/`) anche fuori dal browser:
- **Windows (`.exe` portable + setup)** e **Linux / SteamOS (`.AppImage` per Steam Deck)** via **Electron**.
- **Android (`.apk`)** via **Capacitor** in landscape immersivo.
- **Fase 1 *(Completata su `v3-collection` e pubblicata su `main`)*:** adapter cross-platform (`src/platform.ts`), fix touchscreen Steam Deck, navigazione gamepad spaziale 2D (`src/uiNav.ts`) con anello di focus visivo su tutti i menu (Hub, Roster, Level Up, Indice, Pausa, Test `[T]`, Salvataggio, Game Over/Vittoria), modale JSON in-app (`#save-json-modal`) al posto di `window.prompt()` e tasto rapido **`SALVA ORA (LOCALE)`** su `localStorage`.
- **Fasi 2–4 *(Prossime)*:** packaging desktop Electron (`electron/main.cjs`), Capacitor Android (`android/`) e build automatiche su GitHub Actions (`build-native.yml`).
