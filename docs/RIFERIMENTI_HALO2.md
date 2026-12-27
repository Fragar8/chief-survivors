# Halo 2 e la seconda campagna: mappa fedele fase per fase

La seconda campagna è un adattamento diretto dei momenti chiave di **Halo 2** (Bungie, 2004), con nomi,
dialoghi, atmosfere e sprite pixel-art dedicati in `public/assets/`.

> **Disclaimer:** come tutto il progetto *Chief Survivors Collection*, è un passatempo personale senza
> scopo di lucro. Halo, i suoi personaggi e i suoi luoghi appartengono ai rispettivi titolari.

## Quadro generale

| Tempo | Momento di Halo 2 | Chiave / Sistema | Stato |
|---|---|---|---|
| 0:00 | Stazione Cairo (Bomba Antimateria) | `cairo` / `CairoBombSystem.ts` | Fatta |
| 1:00 | Nuova Mombasa (Yanme'e) | `newMombasa` / `yanmee.png` | Fatta |
| circa 1:55 | Scarab in *Metropolis* | `scarabPass` / `ScarabSystem.ts` | Fatta |
| 2:30 | Delta Halo (Installazione 05) | `deltaHalo` | Fatta |
| 4:25 | Profeta del Rimpianto | `regret` / `RegretSystem.ts` / `regret.png` | Fatta |
| 5:25 | Gravemind | `gravemind` / `GravemindSystem.ts` / `gravemind.png` | Fatta |
| 6:10 | Grande Scisma su Alta Opera | `highCharity` / `FactionSystem.ts` / `brute2.png`, `brute_honor_guard.png`, `elite_rebel.png` | Fatta |
| 7:20 | I Flood invadono Alta Opera | `highCharityFlood` / `flood_brute.png`, `flood2.png` | Fatta |
| 8:20 | Tartarus | `tartarus` / `TartarusSystem.ts` / `tartarus.png` | Fatta |
| Premio | Sergente Johnson | `characters.ts` (`johnson`) | Fatta (sblocco attivo alla tappa 6) |

## Fasi implementate

### 0. Stazione Cairo (`cairo`)
Prologo sulla stazione orbitale UNSC: il giocatore respinge l'abbordaggio Covenant, aggancia la
**Bomba Antimateria** e la scorta fino al portellone aperto (`1.5s`), attivando lo scambio radio
**Lord Hood → Master Chief** (*"Signore, rimando ai Covenant la loro bomba."*).

### 1. Nuova Mombasa (`newMombasa`)
Battaglia notturna tra asfalto e neon con Grunt, Jackal e sciami di **Yanme'e** (`yanmee.png`) che volano
a zig-zag in gruppo.

### 2. Delta Halo (`deltaHalo`)
L'inseguimento del Profeta del Rimpianto porta sull'**Installazione 05**, tra rovine Forerunner,
nebbia, Elite (fucile/spada) e mini-boss Hunter garantito a 3:10.

### 3. Profeta del Rimpianto (`regret`)
Il Gerarca Covenant combatte dal suo trono gravitazionale (`regret.png`), si teletrasporta nell'arena e
spara un ventaglio di tre raggi dorati telegrafati.

### 4. Gravemind (`gravemind`)
Nella camera organica sotto Delta Halo, la mente centrale dei Flood (`gravemind.png`) è invulnerabile e
attacca con frustate di tentacoli e onde di spore con uno spicchio sicuro. Si vince la prova recidento i
5 nodi di tentacoli (`gravemind_tendril.png`) o resistendo 45 secondi.

### 5. Alta Opera — Grande Scisma (`highCharity`)
La capitale Covenant si spacca: gli **Elite Separatisti** (`elite_rebel.png`) combattono al fianco del
giocatore contro **Brute** (`brute2.png`) e **Guardie d'Onore Brute** (`brute_honor_guard.png`).

### 6. I Flood invadono Alta Opera (`highCharityFlood`)
L'impatto di *In Amber Clad* scatena l'orda Flood (Infection + **Flood Brute** `flood_brute.png`) che
attacca sia il giocatore sia i Brute lealisti e gli Elite Separatisti.

## Fasi pianificate

### 7. Tartarus (`tartarus`)
Boss finale con il Pugno di Rukt e scudo impenetrabile (`invulnerable: true`) che il **Sergente Johnson**
abbatte dalla distanza con un colpo di Beam Rifle quando il giocatore attira il boss nella zona verde.

### 8. Scarab (`scarabPass`)
Uno Scarab Covenant attraversa le strade di Nuova Mombasa due volte su una corsia segnalata `2s` prima,
travolgendo sia i nemici normali sia il giocatore (indistruttibile).

### 9. Sergente Johnson (`johnson`)
Personaggio giocabile sbloccabile completando la campagna Halo 2 (attivo al passaggio a `playable`),
equipaggiato con il fucile di precisione SRS99.
