# Piano della seconda campagna (Halo 2): tappe rimanenti

Le tappe 1-5 sono su `dev` e descritte in [SECONDA_CAMPAGNA.md](SECONDA_CAMPAGNA.md), con nomi,
dialoghi e sprite pixel-art ufficiali di **Halo 2**.
Questo file contiene solo ciò che resta da fare.

| Tappa | Contenuto | Stato |
|---|---|---|
| 1 | Stazione Cairo (Bomba), Nuova Mombasa, Delta Halo, Profeta del Rimpianto | Su `dev` |
| 2 | Grande Scisma su Alta Opera: Elite Separatisti, Brute e Flood | Su `dev` |
| 3 | Prova della Gravemind | Su `dev` |
| 4 | Tartarus (boss finale), finale vero e Sergente Johnson | Su `dev` |
| 5 | Scarab a Nuova Mombasa e rifinitura | Su `dev` |
| 6 | Pubblicazione su `main` | Da fare |

## Regole valide per tutte le tappe

- Sprite pixel-art coerenti con gli asset di `public/assets/` (`chief2.png`, `elite2fucile.png`, `brute2.png`, `tartarus.png`, ecc.).
- Campagna giocabile solo con `?test=1` fino alla tappa 6; prima campagna sempre invariata.
- Attacchi pesanti sempre annunciati, con circa un secondo per schivare.
- Rispettare le regole sul costo per frame di [ARCHITECTURE.md](../ARCHITECTURE.md).

## Tappa 4: Tartarus *(completata su `dev`)*

- **`src/systems/TartarusSystem.ts`**: boss finale `tartarus` a `8:30`, scudo impenetrabile (`invulnerable: true`), zona verde sotto tiro del **Sergente Johnson** (`1.5s` di permanenza → colpo Beam Rifle che rompe lo scudo per `7s`), cariche in linea retta (doppie sotto il 50% HP) e schianto del Pugno di Rukt.
- **Anti-blocco**: la zona di Johnson si riposiziona automaticamente se il giocatore si allontana (`> 660px`) o dopo `18s` senza progressi.
- **Sergente Johnson (`johnson`)**: aggiunto in `src/characters.ts` (arma iniziale `sniper`, `+20%` critico, `+5%` danno, `75` scudo), sbloccabile completando `halo2` (inattivo finché `status` resta `'preview'`).
- **Roster a 3 schede e menu test**: aggiornati `HudScene.showCharacterSelectOverlay()`, `showTestPage()` (5×3) e `showTestMenu()` (5×5 con toggle `JOHNSON: ON/OFF` e preset `h2_tartarus`).
- **Sprite**: `public/assets/tartarus.png` generato; `johnson` usa per ora uno sprite procedurale in `BootScene.ts` (sostituibile caricando `public/assets/johnson.png`).

## Tappa 5: lo Scarab e la rifinitura *(completata su `dev`)*

- **`src/systems/ScarabSystem.ts`**: doppio passaggio orizzontale dello **Scarab Covenant** a Nuova Mombasa (`1:15`, evento `scarabPass`), corsia segnalata `2s` prima con chevron direzionali e allarme radio, indistruttibile, danneggia il giocatore (`32` danni + spinta laterale) e travolge tutti i nemici normali lungo il percorso.
- **Rifiniture**:
  - Ridotti gli HP del **Profeta del Rimpianto** (`14000 → 10500`) per un ritmo di scontro più equilibrato.
  - Messaggi di ondata dedicati per `newMombasa`, `deltaHalo`, `regret` e colore Flood per `highCharityFlood`.
  - Nuovo preset di test **`h2_scarab`** (`07:18`).
  - Sprite procedurale Covenant Type-47 per `scarab` in `BootScene.ts` (sostituibile caricando `public/assets/scarab.png`).
  - Musica dedicata già presente: cover 8-bit del tema di Halo 2 (`halo2_theme.mp3`).

## Tappa 6: pubblicazione

1. Confermare il titolo nel menu: `HALO 2 / NUOVA MOMBASA`.
2. Passare `status` da `'preview'` a `'playable'`: attiva completamento, sblocco di Johnson e +100 crediti.
3. Aggiornare `comingSoonToast`, che oggi dice che si può giocare solo Halo 1.
4. Giocare una partita completa su PC e una su telefono, senza invulnerabilità.
5. Controllare che i salvataggi esistenti si carichino e che la prima campagna sia invariata.
6. Pubblicare su `main`, solo dopo conferma.
