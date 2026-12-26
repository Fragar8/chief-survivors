# Piano della seconda campagna: tappe rimanenti

Le tappe 1-3 sono su `dev` e descritte in [SECONDA_CAMPAGNA.md](SECONDA_CAMPAGNA.md).
Questo file contiene solo ciò che resta da fare. I valori numerici sono punti di partenza da provare giocando.

| Tappa | Contenuto | Stato |
|---|---|---|
| 1 | Città al neon, rovine sommerse, Araldo di Vetro | Su `dev` |
| 2 | Guerra tra fazioni: cittadella e Ruggine | Su `dev` |
| 3 | Prova della Campana Sommersa | Su `dev` |
| 4 | Boss finale, finale vero e nuovo personaggio | Da fare |
| 5 | Convoglio in città e rifinitura | Da fare |
| 6 | Pubblicazione su `main` | Da fare |

## Regole valide per tutte le tappe

- Contenuti nuovi originali: nomi, aspetto, trama e battute.
- Segnaposto disegnati via codice, sostituibili caricando un'immagine con la stessa chiave.
- Campagna giocabile solo con `?test=1` fino alla tappa 6; prima campagna sempre invariata.
- Attacchi pesanti sempre annunciati, con circa un secondo per schivare.
- Rispettare le regole sul costo per frame di [ARCHITECTURE.md](../ARCHITECTURE.md).

## Tappa 4: il Campanaro

**Trama.** Qualcuno, da lontano, risponde alla Campana. È il Campanaro, il colosso che la suonava:
arriva alla fine della Ruggine per rimetterla in funzione.

**Scontro.** Inizia a 8:30, al posto della fine provvisoria, e dura finché uno dei due non cade.

1. Il Campanaro ha uno scudo sonoro che annulla ogni danno.
2. Nell'arena compare una zona segnata, sotto tiro di un tiratore alleato fuori campo.
3. Il giocatore attira il boss nella zona e ce lo tiene per circa 1,5 secondi.
4. Il colpo dell'alleato rompe lo scudo: per circa 7 secondi il boss è vulnerabile.
5. Lo scudo torna e la zona si sposta. Servono all'incirca 3-4 aperture per vincere.

**Attacchi.** Carica in linea retta, colpo di martello con onda ad anello e, sotto metà vita, due
cariche di fila. Le cariche servono anche ad attirarlo nella zona.

**Finale.** Niente fuga: alla sconfitta del boss la partita è vinta.

**Ricompensa (proposta da confermare).** Un tiratore scelto originale, l'alleato dello scontro: fucile
di precisione come arma iniziale, più critico e meno scudo. Sostituisce l'idea iniziale di Johnson,
che è un personaggio di Halo. Il nome è da scegliere.

**Interventi nel codice**

- `src/systems/RingerSystem.ts`: stati del boss, zona segnata, scudo e finestra vulnerabile.
- `GameScene.damageEnemy()`: nessun danno mentre lo scudo è attivo, con un effetto visivo chiaro.
- `GameScene.endPreviewMission()`: sostituita dall'arrivo del boss; la vittoria parte dalla sua sconfitta.
- `src/campaigns/halo2.ts`: nuova fase finale, che dura finché il boss è vivo.
- `src/characters.ts`, `src/i18n.ts`: nuovo personaggio, sbloccato completando `halo2`.
- `HudScene.showCharacterSelectOverlay()`: le schede sono larghe 560 px e tre non entrano in 1280 px.
- `src/testPresets.ts`: ambiente per il boss. Le pagine di test vanno ricontrollate, perché sono quasi piene.

**È finita quando**

- si vince solo sfruttando la zona, e lo scudo non si rompe in altro modo;
- il boss non può restare bloccato fuori dalla zona;
- con la campagna ancora in prova, la vittoria non sblocca il personaggio e non dà il bonus;
- la scelta del personaggio è leggibile con tre schede, su PC e telefono.

## Tappa 5: il Convoglio e la rifinitura

**Convoglio.** Nella città al neon, verso 1:15, un convoglio di vetro attraversa la strada. La corsia si
illumina circa due secondi prima; il passaggio danneggia il giocatore e travolge anche i nemici.
Passa due volte e non si può distruggere.

**Rifinitura**

- Bilanciamento di Araldo, Campana, Ruggine e Campanaro in base alle partite vere.
- Prova di fluidità su telefono, soprattutto durante Ruggine e Campana.
- Messaggio di ondata dedicato nelle prime fasi, al posto di quello della prima campagna.
- Grafica definitiva al posto dei segnaposto, se disponibile.
- Musica dedicata: per ora c'è una cover 8-bit del tema di Halo 2 (`halo2_theme.mp3`); prima di `main`
  valutare un brano originale o con licenza adatta.

## Tappa 6: pubblicazione

1. Decidere il nome della campagna nel menu: oggi è "HALO 2 / NUOVA MOMBASA".
2. Passare `status` da `'preview'` a `'playable'`: attiva completamento, sblocco e +100 crediti.
3. Aggiornare `comingSoonToast`, che oggi dice che si può giocare solo Halo 1.
4. Giocare una partita completa su PC e una su telefono, senza invulnerabilità.
5. Controllare che i salvataggi esistenti si carichino e che la prima campagna sia invariata.
6. Pubblicare su `main`, solo dopo conferma.

## Decisioni aperte

| Decisione | Proposta |
|---|---|
| Personaggio sbloccato | Tiratore scelto originale al posto di Johnson |
| Nome del personaggio | Da scegliere |
| Nome della campagna nel menu | Un titolo originale prima di pubblicare su `main` |
| Durata dell'Araldo | Circa 2 minuti nella simulazione: accorciarla se in partita risulta lunga |
