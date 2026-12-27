# Piano della seconda campagna (Halo 2): tappe rimanenti

Le tappe 1-3 sono su `dev` e descritte in [SECONDA_CAMPAGNA.md](SECONDA_CAMPAGNA.md), già convertite
con nomi, dialoghi e sprite pixel-art ufficiali di **Halo 2**.
Questo file contiene solo ciò che resta da fare. I valori numerici sono punti di partenza da provare giocando.

| Tappa | Contenuto | Stato |
|---|---|---|
| 1 | Nuova Mombasa, Delta Halo, Profeta del Rimpianto | Su `dev` |
| 2 | Grande Scisma su Alta Opera: Elite Separatisti, Brute e Flood | Su `dev` |
| 3 | Prova della Gravemind | Su `dev` |
| 4 | Tartarus (boss finale), finale vero e Sergente Johnson | Da fare |
| 5 | Scarab a Nuova Mombasa e rifinitura | Da fare |
| 6 | Pubblicazione su `main` | Da fare |

## Regole valide per tutte le tappe

- Sprite pixel-art coerenti con gli asset di `public/assets/` (`chief2.png`, `elite2fucile.png`, `brute2.png`, ecc.).
- Campagna giocabile solo con `?test=1` fino alla tappa 6; prima campagna sempre invariata.
- Attacchi pesanti sempre annunciati, con circa un secondo per schivare.
- Rispettare le regole sul costo per frame di [ARCHITECTURE.md](../ARCHITECTURE.md).

## Tappa 4: Tartarus

**Trama.** Tartarus, capo dei Brute armato del Pugno di Rukt, tenta di attivare Delta Halo nella sala di
controllo. Arriva alla fine dell'invasione Flood su Alta Opera.

**Scontro.** Inizia a 8:30, al posto della fine provvisoria, e dura finché uno dei due non cade.

1. Tartarus ha uno scudo energetico impenetrabile che annulla ogni danno.
2. Nell'arena compare una zona segnata, sotto tiro del **Sergente Johnson** con il Beam Rifle.
3. Il giocatore attira Tartarus nella zona e ce lo tiene per circa 1,5 secondi.
4. Il colpo di Johnson abbatte lo scudo: per circa 7 secondi Tartarus è vulnerabile.
5. Lo scudo torna e la zona si sposta. Servono all'incirca 3-4 aperture per vincere.

**Attacchi.** Carica in linea retta, schianto del Pugno di Rukt con onda ad anello e, sotto metà vita,
due cariche di fila. Le cariche servono anche ad attirarlo nella zona.

**Finale.** Niente fuga: alla sconfitta di Tartarus la partita è vinta.

**Ricompensa.** **Sergente Johnson** come personaggio giocabile sbloccabile completando `halo2`:
fucile di precisione (`sniper`) come arma iniziale, più probabilità critico e meno scudo.

**Interventi nel codice**

- `src/systems/TartarusSystem.ts`: stati del boss, zona segnata, scudo e finestra vulnerabile.
- `GameScene.damageEnemy()`: nessun danno mentre lo scudo è attivo, con un effetto visivo chiaro.
- `GameScene.endPreviewMission()`: sostituita dall'arrivo di Tartarus; la vittoria parte dalla sua sconfitta.
- `src/campaigns/halo2.ts`: nuova fase finale, che dura finché il boss è vivo.
- `src/characters.ts`, `src/i18n.ts`: nuovo personaggio Sergente Johnson, sbloccato completando `halo2`.
- `HudScene.showCharacterSelectOverlay()`: le schede sono larghe 560 px e tre non entrano in 1280 px.
- `src/testPresets.ts`: ambiente di test per Tartarus.

**È finita quando**

- si vince solo sfruttando la zona sotto tiro di Johnson, e lo scudo non si rompe in altro modo;
- il boss non può restare bloccato fuori dalla zona;
- con la campagna ancora in prova, la vittoria non sblocca il personaggio e non dà il bonus;
- la scelta del personaggio è leggibile con tre schede, su PC e telefono.

## Tappa 5: lo Scarab e la rifinitura

**Scarab.** A Nuova Mombasa, verso 1:15, uno **Scarab Covenant** attraversa la strada. La corsia si
illumina circa due secondi prima; il passaggio danneggia il giocatore e travolge anche i nemici.
Passa due volte e non si può distruggere.

**Rifinitura**

- Bilanciamento di Rimpianto, Gravemind, Alta Opera e Tartarus in base alle partite vere.
- Prova di fluidità su telefono, soprattutto durante Gravemind e l'invasione Flood su Alta Opera.
- Messaggio di ondata dedicato nelle prime fasi, al posto di quello generico di Halo 1.
- Musica dedicata già presente: cover 8-bit del tema di Halo 2 (`halo2_theme.mp3`).

## Tappa 6: pubblicazione

1. Confermare il titolo nel menu: `HALO 2 / NUOVA MOMBASA`.
2. Passare `status` da `'preview'` a `'playable'`: attiva completamento, sblocco e +100 crediti.
3. Aggiornare `comingSoonToast`, che oggi dice che si può giocare solo Halo 1.
4. Giocare una partita completa su PC e una su telefono, senza invulnerabilità.
5. Controllare che i salvataggi esistenti si carichino e che la prima campagna sia invariata.
6. Pubblicare su `main`, solo dopo conferma.
