# Seconda campagna (Halo 2): implementazione e asset

Stato: **in prova** (`status: 'preview'`), giocabile solo in sviluppo o con `?test=1`.
Per i vincoli generali del motore vedi [ARCHITECTURE.md](../ARCHITECTURE.md).
Le tappe ancora da fare sono in [PIANO_SECONDA_CAMPAGNA.md](PIANO_SECONDA_CAMPAGNA.md).

## Le fasi

| Tempo | Chiave | Fase | Contenuto |
|---|---|---|---|
| 0:00 | `cairo` | Stazione Cairo | Abbordaggio Covenant, recupero della **Bomba Antimateria** ed espulsione dal portellone (`0:30`) |
| 1:00 | `newMombasa` | Nuova Mombasa | Grunt, Jackal, sciami di Yanme'e e doppio passaggio dello **Scarab** (`1:55`) |
| 2:30 | `deltaHalo` | Delta Halo | Si aggiungono gli Elite; Hunter garantito a `3:30` |
| 4:25 | `regret` | Profeta del Rimpianto | Boss sul trono gravitazionale: teletrasporto e ventaglio di tre raggi |
| 5:25 | `gravemind` | Gravemind | Prova di sopravvivenza di 45 secondi nell'arena dei tentacoli e delle spore |
| 6:10 | `highCharity` | Alta Opera · Grande Scisma | Elite Separatisti alleati contro Brute e Guardie d'Onore Brute |
| 7:20 | `highCharityFlood` | Flood su Alta Opera | I Flood attaccano tutti (`hpMul: 1.45`); i Separatisti restano senza rinforzi |
| 8:20 | `tartarus` | Tartarus | Boss finale con scudo impenetrabile rotto dalla zona di tiro del Serg. Johnson |

## Trama

Sulla **Stazione Cairo**, Master Chief respinge l'abbordaggio Covenant, recupera la **Bomba Antimateria**
e la espelle dal portellone dell'hangar (*"Signore, rimando ai Covenant la loro bomba."*). A
**Nuova Mombasa** i Covenant colpiscono con Grunt, Jackal, sciami di Yanme'e e lo Scarab.
L'inseguimento porta su **Delta Halo (Installazione 05)**, dove il **Profeta del Rimpianto** combatte
dal suo trono gravitazionale. Sconfitto il Gerarca, la **Gravemind** cattura il giocatore nella sua
camera sotterranea: occorre recidere i 5 nodi di tentacoli o resistere alle frustate e alle onde di spore.
Giunti su **Alta Opera (High Charity)** nel pieno del **Grande Scisma**, gli **Elite Separatisti** si
schierano contro i **Brute**, finché la nave *In Amber Clad* non porta l'invasione **Flood** che travolge
entrambe le fazioni. Lo scontro finale oppone il giocatore a **Tartarus** con l'aiuto del Sergente Johnson.

## Come funziona nel codice

| File | Ruolo |
|---|---|
| `src/campaigns/halo2.ts` | 8 fasi (`0:00 → 8:20+`), nemici, ondate ed eventi di Halo 2 |
| `src/campaigns/index.ts` | `isCampaignPlayable()`: apre le campagne in prova solo in modalità test |
| `src/systems/CairoBombSystem.ts` | Obiettivo Stazione Cairo: recupero bomba, scorta al portellone, radio Lord Hood/Chief ed esplosione |
| `src/systems/ScarabSystem.ts` | Doppio passaggio dello Scarab a Nuova Mombasa con corsia segnalata e travolgimento nemici |
| `src/systems/RegretSystem.ts` | Comportamento del Profeta del Rimpianto |
| `src/systems/GravemindSystem.ts` | Arena, frustate di tentacoli, onde di spore e nodi della Gravemind |
| `src/systems/BossBeams.ts` | Raggi dei boss, condivisi con il Custode |
| `src/systems/FactionSystem.ts` | Elite Separatisti alleati e scontri tra Brute Lealisti e Flood |
| `src/systems/TartarusSystem.ts` | Boss finale Tartarus, scudo, zona di tiro di Johnson, cariche e schianti |
| `src/balance.ts` | `cairoBomb`, `regret`, `gravemind`, `tartarus`, `scarab`, `factions` e statistiche dei nemici Halo 2 |
| `src/scenes/BootScene.ts` | Caricamento dei PNG Halo 2 e `makeHalo2Floors()` (`floorCairo`, `cairoBomb`, ecc.) |
| `src/i18n.ts` | Testi IT/EN autentici di Halo 2 |
| `src/testPresets.ts` | Ambienti di test `h2_*` (`h2_cairo` ... `h2_tartarus`) |

- **Orologio di missione.** Fasi ed eventi seguono `missionMs`, non `elapsed`. In una fase `untilBoss`
  l'orologio si ferma prima della fine finché il boss, l'obiettivo o la prova non sono conclusi; poi salta alla fase successiva.
- **Stazione Cairo.** All'espulsione della bomba partono in coda le battute `hood → chief`, l'onda d'urto
  spazza via i nemici e lascia una cassa rifornimenti prima di passare a Nuova Mombasa.
- **Gravemind.** Non è colpibile. Le frustate di tentacoli mostrano la traiettoria circa un secondo prima;
  l'onda di spore è un anello con uno spicchio sicuro mostrato in anticipo. La prova finisce quando i
  cinque nodi di tentacoli sono recisi (con una cassa in premio) o quando scade il tempo.
- **Fazioni.** I nemici con `faction` (`loyalist` o `flood`) avanzano sempre verso il giocatore, ma scambiano danni in mischia con gli Elite Separatisti alleati e i rivali che incrociano lungo il tragitto. Bersagli e danni si ricalcolano ogni 250 ms.
- **Uccisioni.** Quelle di Separatisti e fazioni rivali non contano per il giocatore, ma lasciano gemme e oggetti.
- **Ricompense.** La vittoria in prova non completa la campagna, non sblocca personaggi e non dà i
  +100 crediti. Crediti per uccisioni e record restano validi, perché il salvataggio è condiviso.

## Sprite dedicati in `public/assets/`

| File | Chiave texture | Elemento |
|---|---|---|
| `public/assets/yanmee.png` | `yanmee` | Yanme'e (Drone Covenant) |
| `public/assets/regret.png` | `regret` | Profeta del Rimpianto su trono gravitazionale |
| `public/assets/gravemind.png` | `gravemind` | Gravemind (mente centrale dei Flood) |
| `public/assets/gravemind_tendril.png` | `gravemindTendril` | Nodo di tentacoli / spora della Gravemind |
| `public/assets/brute2.png` | `brute2` | Brute Jiralhanae |
| `public/assets/brute_honor_guard.png` | `bruteHonorGuard` | Guardia d'Onore Brute |
| `public/assets/elite_rebel.png` | `rebelElite` | Elite Separatista alleato (lama energetica azzurra) |
| `public/assets/flood_brute.png` | `floodBrute` | Flood Combat Form (Brute) |
| `public/assets/tartarus.png` | `tartarus` | Tartarus (Capo dei Brute con il Pugno di Rukt) |
| *(procedurale in `BootScene.ts`)* | `johnson` | Sergente Johnson (sostituibile con `public/assets/johnson.png`) |
| *(procedurale in `BootScene.ts`)* | `scarab` | Scarab Covenant Type-47 (sostituibile con `public/assets/scarab.png`) |
| *(procedurale in `BootScene.ts`)* | `cairoBomb` | Bomba Antimateria Covenant (sostituibile con `public/assets/cairo_bomb.png`) |
