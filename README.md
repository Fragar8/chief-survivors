# Chief Survivors Collection

Gioco di sopravvivenza top-down per browser ispirato ad *Halo* e *Vampire Survivors*, realizzato con **Phaser 3**, **TypeScript** e **Vite**.

> **Disclaimer:** Questo progetto è un **passatempo personale senza scopo di lucro**, creato esclusivamente per divertimento e apprendimento. Non ha alcuna finalità commerciale e non è affiliato, sponsorizzato o approvato da Microsoft, 343 Industries o Halo Studios. Tutti i marchi e i riferimenti citati appartengono ai rispettivi proprietari.

**Gioca online (versione standard):** https://fragar8.github.io/chief-survivors/ *(modalità produzione, senza menu/preset di test)*
**Versione di prova (`?test=1`, branch `dev`):** https://fragar8.github.io/chief-survivors/?test=1 *(abilita i preset rapidi nell'Hub e il menu `[T] TEST`)*

## Caratteristiche della Collection (condivise)
- Menu iniziale con **CAMPAGNE**, **POTENZIAMENTI**, **INDICE** e **SALVATAGGIO**. Per giocare: **Campagne** → Halo 1 / Halo 2 / Halo 3 → **personaggio** → **Inizia missione** (Halo 2 è giocabile *in prova* solo con `?test=1`; Halo 3 è *in arrivo*)
- **Potenziamenti permanenti** acquistabili con i crediti guadagnati in partita: Salute, Scudo, Danno, Velocità, Raccolta, Esperienza e Risorteggi, 5 livelli ciascuno, validi per tutti i personaggi
- **Lista Personaggi** dedicata:
  - **Master Chief** *(sbloccato di default)*: fucile `MA5`, ricarica scudo più rapida (`-15%` attesa, `+10%` velocità)
  - **Arbiter** *(oscurato e bloccato finché non si completa la campagna Halo 1)*: `Lama Energetica`, maggiore velocità/scudo e **Mimetizzazione Attiva** (`2.5s` invisibile, immune ai contatti, `+25%` velocità alla rottura dello scudo)
- **Salvataggio persistente** (`localStorage`, chiave `chief_survivors_save`) in formato JSON con crediti totali, personaggi sbloccati, campagne completate, potenziamenti permanenti, record uccisioni e miglior tempo + pulsante diretto **`SALVA ORA (LOCALE)`** (aggiorna subito i record anche da Pausa) e **Esporta / Importa codice JSON** tramite modale HTML in-app (`#save-json-modal`)
- Mappa sci-fi procedurale a scorrimento infinito con HUD in stile visore (tema colore dinamico per personaggio) e radar *Motion Tracker*
- Arsenale condiviso: **12 armi attive Halo** con **12 Evoluzioni** al livello 5, **12 passivi** (inclusi Critico, Cooldown, Armatura e Durata) e **4 Set di Archetipo** (`Cinetico`, `Plasma`, `Pesante`, `Tech` con bonus `2/3` e `3/3`) sull'inventario `6×2`
- **Armi riconoscibili a colpo d'occhio**: ogni arma ha proiettili ed effetti con una sagoma propria, e la sua icona nell'inventario pulsa quando spara
- **Risorteggio al Level Up** (`RISORTEGGIA [R]`): cambia le carte proposte, 3 volte gratis a partita e fino a 8 con il potenziamento **Risorteggi**. L'evoluzione pronta resta sempre tra le scelte
- **INDICE (grimorio sinergie)** accessibile da **menu iniziale (Hub Collection)**, **Menu Pausa** e **schermata Level Up** (`◈ INDICE [I]`, accanto a **`SALTA SCELTA [X]`**): diviso in pagine per archetipo: 4 pagine da 3 **evoluzioni** con stato live in partita e 4 pagine per i **Set di Archetipo** (`Cinetico`, `Plasma`, `Pesante`, `Tech` con indicatori live `ATTIVO` / `SET 2/3` / `★ SET 3/3`)
- Audio procedurale sintetizzato via Web Audio API + musica in loop, una per il menu (`public/assets/music/home_theme.mp3`) e una per ogni campagna (`theme.mp3` per la prima, `halo2_theme.mp3` per la seconda; toggle separato `[N]`, attenuazione/filtro automatico in Pausa e Level Up)
- Localizzazione automatica **IT / EN** in base alla lingua del browser
- Supporto **desktop, mobile e gamepad / Steam Deck** (joystick touch flottante, zoom adattivo con targeting limitato allo schermo visibile, navigazione spaziale 2D dei menu con anello di focus visivo e fix touchscreen SteamOS, pulsante schermo intero, menu pausa e ottimizzazioni particellari sui Flood)
- **Installabile come app (PWA)** su iPhone, iPad, Android e desktop: pulsante **`INSTALLA APP`** nel menu iniziale, avvio a schermo intero e gioco offline. Su telefono e tablet il mondo riempie tutto lo schermo, senza bande nere, e l'HUD si aggancia ai bordi evitando notch e fotocamera

## Campagne

### Halo 1 — Installazione 04 *(giocabile)*
Campagna continua a 4 fasi con conto alla rovescia (`08:30 → 00:00`), cambi d'atmosfera e messaggi radio rapidi:
1. **Sbarco** (`08:30 → 05:30`): Grunt e Jackal con scudo energetico
2. **Resistenza** (`05:30 → 02:30`): Elite (fucile/spada) e mini-boss Hunter garantito a `4:30`
3. **Flood** (`02:30 → 00:00`): pausa di 5s, nebbia verde/gialla, arrivo del **Custode alleato** e orda Flood (Infection, Combat umano/covenant, Carrier esplosivi)
4. **Tradimento, Bossfight del Custode e Fuga Finale** (`00:00`): pausa di tensione di 6s, bossfight contro il Custode ostile (`75000 HP`, droni Sentinel scudati) e **Fuga di 45s** con estrazione restando `2s` nel cerchio verde

*Completare Halo 1 sblocca l'**Arbiter** nella Lista Personaggi.*

### Halo 2 — Nuova Mombasa *(in arrivo)*
Slot predisposto in `src/campaigns/index.ts`.

### Halo 3 — L'Arca *(in arrivo)*
Slot predisposto in `src/campaigns/index.ts`.

## Comandi
- **Desktop:** `WASD` / Frecce per muoversi · `1` / `2` / `3` o clic per i potenziamenti · `X` per saltare la scelta e `R` per risorteggiare al Level Up · `P` / `ESC` per la pausa · `I` (in Hub, Pausa o Level Up) per l'**INDICE** · Frecce + `Invio` / `ESC` nei menu iniziali e nell'Indice (`←` / `→` cambia pagina) · `M` per audio globale on/muto · `N` per musica on/off · `R` per ricominciare · `T` per il menu test (in dev o con `?test=1`)
- **Gamepad / Steam Deck:** `Stick sinistro / D-Pad` per muoversi e navigare nei menu 2D · `A` conferma · `B` indietro/chiudi · `X` salta scelta (Level Up) o ricomincia (fine partita) · `Y` apre/chiude l'**INDICE** · `LB` / `RB` cambia pagina nell'Indice · `RB` risorteggia (Level Up) · `Start` pausa/riprendi
- **Mobile:** trascina ovunque per il joystick flottante · tocca carte e pulsanti per potenziamenti, pausa, audio e schermo intero · scorri in orizzontale per sfogliare l'**INDICE**

### Installazione su iPhone / iPad
Apri il link in Safari, tocca **Condividi** → **Aggiungi alla schermata Home** → **Aggiungi**, poi avvia il gioco dall'icona. iOS non permette lo schermo intero dentro Safari: serve l'app installata. L'app ha un salvataggio separato da Safari: per portare i progressi usa **Salvataggio** → esporta / importa codice JSON.

## Branch e Pubblicazione
- **`main`**: versione pubblica, su `https://fragar8.github.io/chief-survivors/`.
- **`dev`**: branch di sviluppo attivo, su `https://fragar8.github.io/chief-survivors/?test=1` con gli strumenti di test. Va unito in `main` per arrivare al link pubblico.
- **`v3-collection`**: vecchio branch di sviluppo, sostituito da `dev`.
- Tag storici: **`v1-classic`** (vecchia versione v1) e **`v2-halo1`** (snapshot solo Halo 1 pre-Collection).

## Sviluppo locale
Richiede **Node.js `20.19+` o `22 LTS`** (richiesto da Vite 8 / TypeScript 7):

```bash
nvm use 22
npm install
npm run dev
npm run build
```

Per i dettagli su architettura, bilanciamento, asset e linee guida di sviluppo consulta [ARCHITECTURE.md](ARCHITECTURE.md).
Per la roadmap di sviluppo (12 armi/passivi/evoluzioni Halo, 4 Set di Archetipo e future campagne Halo 2/3) consulta [ROADMAP.md](ROADMAP.md).
Per il piano di porting multi-piattaforma (**Windows `.exe`**, **Linux / SteamOS / Steam Deck `.AppImage`** e **Android `.apk`**) consulta [PORTING_PLAN.md](PORTING_PLAN.md).

## Deploy su GitHub Pages
Il workflow `.github/workflows/deploy-pages.yml` pubblica le due versioni a ogni push su **`main`** o **`dev`**: `main` alla radice e `dev` in `/dev/`, dove `?test=1` porta in automatico. I salvataggi del browser sono condivisi tra le due versioni.
