# Seconda campagna: implementazione e origine dei contenuti

Stato: **in prova** (`status: 'preview'`), giocabile solo in sviluppo o con `?test=1`.
Per i vincoli generali del motore vedi [ARCHITECTURE.md](../ARCHITECTURE.md).

## Le fasi

| Tempo | Chiave | Fase | Contenuto |
|---|---|---|---|
| 0:00 | `neonCity` | Città al neon | Grunt, Jackal e sciami di Vespidi |
| 2:30 | `sunkenRuins` | Rovine sommerse | Si aggiungono gli Elite; Hunter garantito a 3:45 |
| 5:00 | `herald` | Araldo di Vetro | Boss: teletrasporto e ventaglio di tre raggi |
| 6:00 | `citadel` | Cittadella spezzata | Schegge ribelli alleate contro Guardie e Golem di vetro |
| 7:15 | `rust` | Ruggine | Una terza fazione attacca tutti; i ribelli restano senza rinforzi |
| 8:30 | – | Fine provvisoria | L'arena si svuota e la partita è vinta |

## Trama

L'Araldo di Vetro controlla i suoi soldati come riflessi di uno specchio. Quando va in frantumi,
una parte di loro si libera: sono le Schegge ribelli, che combattono con il giocatore. La Ruggine
corrode la cittadella e attacca chiunque. Il segnale che ha risvegliato tutto viene da più in basso:
è l'aggancio per le tappe successive.

## Come funziona nel codice

| File | Ruolo |
|---|---|
| `src/campaigns/halo2.ts` | Fasi, nemici, ondate ed eventi |
| `src/campaigns/index.ts` | `isCampaignPlayable()`: apre le campagne in prova solo in modalità test |
| `src/systems/HeraldSystem.ts` | Comportamento dell'Araldo |
| `src/systems/BossBeams.ts` | Raggi dei boss, condivisi con il Custode |
| `src/systems/FactionSystem.ts` | Ribelli alleati e scontri tra fazioni |
| `src/balance.ts` | `herald`, `factions` e statistiche dei nemici |
| `src/scenes/BootScene.ts` | `makeHalo2Placeholders()`: grafica disegnata via codice |
| `src/i18n.ts` | Testi in italiano e inglese |
| `src/testPresets.ts` | Ambienti di test `h2_*` |

- **Orologio di missione.** Fasi ed eventi seguono `missionMs`, non `elapsed`. In una fase `untilBoss`
  l'orologio si ferma prima della fine finché il boss è vivo; alla sconfitta salta alla fase successiva.
- **Fazioni.** I nemici con `faction` (`glass` o `rust`) scelgono come bersaglio un rivale o un ribelle
  se è nettamente più vicino del giocatore. Bersagli e danni si ricalcolano ogni 250 ms.
- **Uccisioni.** Quelle di ribelli e fazioni non contano per il giocatore, ma lasciano gemme e oggetti.
- **Ricompense.** La vittoria in prova non completa la campagna, non sblocca personaggi e non dà i
  +100 crediti. Crediti per uccisioni e record restano validi, perché il salvataggio è condiviso.
- **Sostituire un segnaposto.** Basta caricare in `BootScene.preload()` un'immagine con la stessa chiave:
  `stinger`, `heraldCore`, `glassGuard`, `glassGolem`, `rustling`, `rustHulk`, `rebelShard`, `floor*`.

## Origine dei contenuti

L'idea di partenza era un secondo livello ispirato a Halo 2. Da lì viene solo l'andamento generale:
una città di notte, poi antiche rovine, un boss a metà, una spaccatura tra i nemici con alleati
inattesi e una terza forza ostile a tutti.

Nomi, aspetto, trama e battute aggiunti con questa campagna sono invece **originali**. Non sono
personaggi di Halo 2 con un altro nome, quindi non esiste una tabella di corrispondenze.

| Elemento originale | Idea |
|---|---|
| Vespidi | Schegge di vetro volanti, in sciame e a zig-zag |
| Araldo di Vetro | Maschera sospesa tra anelli e schegge, che parla di riflessi |
| Guardie e Golem di vetro | Soldati sfaccettati, legati all'Araldo |
| Schegge ribelli | Vetro color ambra che ha smesso di obbedire |
| Ruggine | Grumi di ingranaggi che corrodono ogni cosa |

## Riferimenti diretti a Halo ancora presenti

Questi elementi facevano già parte del progetto e non sono stati nascosti né cambiati:

- i nomi delle campagne nel menu, compreso "HALO 2 / NUOVA MOMBASA";
- i nemici riusati nelle prime tre fasi (Grunt, Jackal, Elite, Hunter) e i loro sprite;
- il messaggio "ONDATA COVENANT IN ARRIVO", che compare anche nelle prime tre fasi di questa campagna;
- i personaggi giocabili, diverse armi e la prima campagna;
- le chiavi interne `halo2` e `h2_*`, usate anche nei salvataggi.

Rinominare gli elementi nuovi non rende originale il resto: per un gioco del tutto indipendente
andrebbero sostituiti anche questi.
