# Chief Survivors

Gioco di sopravvivenza top-down per browser ispirato ad *Halo* e *Vampire Survivors*, realizzato con **Phaser 3**, **TypeScript** e **Vite**.

> **Disclaimer:** Questo progetto è un **passatempo personale senza scopo di lucro**, creato esclusivamente per divertimento e apprendimento. Non ha alcuna finalità commerciale e non è affiliato, sponsorizzato o approvato da Microsoft, 343 Industries o Halo Studios. Tutti i marchi e i riferimenti citati appartengono ai rispettivi proprietari.

**Gioca online:** https://fragar8.github.io/chief-survivors/
**Con ambienti di test:** https://fragar8.github.io/chief-survivors/?test=1

## Caratteristiche principali
- Mappa sci-fi procedurale a scorrimento infinito con HUD in stile visore e radar *Motion Tracker*
- Campagna continua a 4 fasi con conto alla rovescia (`08:30 → 00:00`), cambi d'atmosfera e messaggi radio rapidi:
  1. **Sbarco** (Grunt e Jackal con scudo)
  2. **Resistenza** (Elite e mini-boss Hunter)
  3. **Flood** (Infection, Combat e Carrier esplosivi)
  4. **Tradimento, Bossfight del Custode e Fuga Finale** (45s di emergenza ed estrazione al punto verde)
- 6 armi attive con **Evoluzioni** al livello 5, 8 passivi, casse apribili passandoci sopra, cure/celle scudo/magneti e casse rifornimenti dorate
- Audio procedurale sintetizzato via Web Audio API + musica 8-bit in loop (`public/assets/music/theme.mp3`, toggle separato `[N]`, attenuazione/filtro automatico in Pausa e Level Up)
- Localizzazione automatica **IT / EN** in base alla lingua del browser
- Supporto **desktop e mobile** (joystick touch flottante, zoom adattivo con targeting limitato allo schermo visibile, pulsante schermo intero, menu pausa e ottimizzazioni particellari sui Flood)

## Comandi
- **Desktop:** `WASD` / Frecce per muoversi · `1` / `2` / `3` o clic per i potenziamenti · `P` / `ESC` per la pausa · `M` per audio globale on/muto · `N` per musica on/off · `R` per ricominciare · `T` per il menu test (in dev o con `?test=1`)
- **Mobile:** trascina ovunque per il joystick flottante · tocca carte e pulsanti per potenziamenti, pausa, audio e schermo intero

## Sviluppo locale
```bash
npm install
npm run dev
npm run build
```

Per i dettagli su architettura, bilanciamento, asset e linee guida di sviluppo consulta [ARCHITECTURE.md](ARCHITECTURE.md).

## Deploy su GitHub Pages
Il workflow `.github/workflows/deploy-pages.yml` compila e pubblica automaticamente `dist/` su GitHub Pages a ogni push sul branch **`main`**.
