import type { PhaseKey, RadioMessageKey, RadioSpeaker } from './balance';
import type { CampaignId } from './campaigns/types';
import type { MetaUpgradeId } from './metaUpgrades';
import type { CharacterId } from './characters';
import type { ArchetypeId, UpcomingPassiveId, UpcomingWeaponId } from './grimoire';

export type Lang = 'it' | 'en';

export type ItemKey =
  | 'ma5'
  | 'shotgun'
  | 'sniper'
  | 'grenade'
  | 'blade'
  | 'needler'
  | 'spartanLaser'
  | 'rocket'
  | 'hammer'
  | 'drone'
  | 'turret'
  | 'powerDrain'
  | 'fireRate'
  | 'damage'
  | 'speed'
  | 'shield'
  | 'health'
  | 'magnet'
  | 'multishot'
  | 'area'
  | 'crit'
  | 'cooldown'
  | 'armor'
  | 'duration'
  | 'medkit';

export type EvoKey =
  | 'ma5'
  | 'shotgun'
  | 'sniper'
  | 'blade'
  | 'grenade'
  | 'needler'
  | 'spartanLaser'
  | 'rocket'
  | 'hammer'
  | 'drone'
  | 'turret'
  | 'powerDrain';

export interface ItemStrings {
  name: string;
  desc: (lvl: number) => string;
}

export interface Strings {
  start: {
    subtitle: string;
    controls: string;
    controlsTouch: string;
    prompt: string;
    promptTouch: string;
  };
  collection: {
    subtitle: string;
    campaignsLabel: string;
    comingSoon: string;
    campaignsHint: string;
    campaignsSubtitle: string;
    playableBadge: string;
    previewBadge: string;
    completedBadge: string;
    comingSoonToast: (name: string) => string;
    backBtn: string;
    upgradesBtn: string;
    creditsCount: (n: number) => string;
    indexBtn: string;
    saveBtn: string;
    quitBtn: string;
    recordsLine: (credits: number, bestKills: number, bestTime: string) => string;
    campaigns: Record<CampaignId, { name: string; subtitle: string }>;
  };
  install: {
    menuBtn: string;
    title: string;
    desc: string;
    descDesktop: string;
    iosSteps: string[];
    otherSteps: string[];
    iosSaveNote: string;
    confirm: string;
    close: string;
  };
  shop: {
    title: string;
    level: (n: number, max: number) => string;
    maxed: string;
    buyBtn: (cost: number) => string;
    missing: (n: number) => string;
    bought: (name: string, lvl: number) => string;
    items: Record<MetaUpgradeId, { name: string; desc: string }>;
  };
  roster: {
    title: string;
    subtitle: string;
    unlockedCount: (unlocked: number, total: number) => string;
    selectedBadge: string;
    availableBadge: string;
    lockedBadge: string;
    startingWeapon: string;
    perkLabel: string;
    requirementPrefix: string;
    unlockReqHalo1: string;
    unlockReqHalo2: string;
    backBtn: string;
    deployBtn: string;
    lockedToast: string;
    lockedToastHalo2: string;
    unlockedVictoryBanner: (name: string) => string;
  };
  characters: Record<CharacterId, { name: string; title: string; perk: string }>;
  saveModal: {
    title: string;
    credits: string;
    unlocked: string;
    bestKills: string;
    bestTime: string;
    saveLocalBtn: string;
    saveLocalSuccess: string;
    saveLocalError: string;
    exportBtn: string;
    importBtn: string;
    closeBtn: string;
    exportCopied: string;
    exportPrompt: string;
    importPrompt: string;
    importSuccess: string;
    importInvalid: string;
    copyBtn: string;
    applyImportBtn: string;
    exportHint: string;
    importHint: string;
  };
  hud: {
    shield: string;
    health: string;
    xp: string;
    radar: string;
    shieldDepleted: string;
    shieldRecharging: string;
    levelKills: (level: number, kills: number) => string;
    audioOn: string;
    audioMuted: string;
    musicOn: string;
    musicOff: string;
    rotateHint: string;
    fullscreen: string;
    exitFullscreen: string;
    autoMedkitOn: string;
    custodianBossName: string;
    regretBossName: string;
    gravemindName: string;
    tartarusShieldedName: string;
    tartarusVulnerableName: (sec: number) => string;
    johnsonZoneWorld: string;
    scarabWarningWorld: string;
    cairoBombWorld: string;
    cairoAirlockWorld: string;
    cairoObjPickup: string;
    cairoObjEscort: string;
    cairoObjLaunching: string;
    shieldDeflectFloat: string;
    extractionPhaseBadge: string;
    extractionArrowLabel: (meters: number) => string;
    extractionHoldHud: (pct: number) => string;
    extractionZoneWorld: string;
    preBossWarning: (sec: number) => string;
    pauseBtn: string;
    camoActive: (sec: string) => string;
    camoReady: string;
    camoCooldown: (sec: number) => string;
    menuBtn: string;
  };
  pause: {
    title: string;
    resume: string;
    resumeTouch: string;
    indexBtn: string;
    restart: string;
    menuBtn: string;
    saveBtn: string;
    audioOn: string;
    audioMuted: string;
    musicOn: string;
    musicOff: string;
    quitBtn: string;
  };
  index: {
    title: string;
    evoRule: string;
    tabEvolutions: (active: number, total: number) => string;
    tabArchetypes: (total: number) => string;
    badgeEvolved: string;
    badgeReady: string;
    badgeActive: string;
    badgeComingSoon: string;
    badgeStep2: string;
    ownedCount: (n: number, total: number) => string;
    backBtn: string;
    backHubBtn: string;
    backLevelUpBtn: string;
    tier2Label: string;
    tier3Label: string;
    archetypes: Record<ArchetypeId, { name: string; tier2: string; tier3: string }>;
    upcomingItems: Record<UpcomingWeaponId | UpcomingPassiveId, string>;
    upcomingEvolutions: Record<UpcomingWeaponId, { name: string; desc: string }>;
  };
  messages: {
    survive: string;
    waveElite: string;
    waveSuperBrute: string;
    waveJackal: string;
    waveFlood: string;
    waveIncoming: string;
    waveCairo: string;
    waveNewMombasa: string;
    waveDeltaHalo: string;
    waveRegret: string;
    waveBrute: string;
    waveHighCharityFlood: string;
    hunterIncoming: string;
    chestEvo: (name: string) => string;
    chestUpgrade: (name: string, lv: number) => string;
    chestBonus: (heal: number) => string;
    bioGelHud: (hp: number) => string;
    shieldFullFloat: string;
    shieldCellHud: string;
    magnetFloat: string;
    magnetHud: string;
    bossIncoming: string;
    finalEscapeBanner: string;
    autoMedkitOn: string;
    autoMedkitOff: string;
    setActivated: (name: string, count: number) => string;
  };
  archetypes: Record<ArchetypeId, { name: string; short: string; tier1: string; tier2: string }>;
  phases: Record<PhaseKey, { badge: string; banner: string }>;
  radio: {
    speakers: Record<RadioSpeaker, string>;
    lines: Record<RadioMessageKey, string>;
  };
  levelUp: {
    title: string;
    subtitle: string;
    subtitleTouch: string;
    evolutionBadge: string;
    consumable: string;
    newBadge: string;
    levelArrow: (prev: number, next: number) => string;
    evolveTag: (weaponName: string) => string;
    readyEvo: (partner: string) => string;
    evoHint: (partner: string) => string;
    synergyEvo: (weapon: string) => string;
    setUnlock: (name: string, count: number) => string;
    autoMedkitBtn: string;
    autoMedkitBtnTouch: string;
    indexBtn: string;
    indexBtnTouch: string;
    skipBtn: string;
    skipBtnTouch: string;
    skippedHud: string;
    rerollBtn: (left: number) => string;
    rerollEmpty: string;
  };
  gameOver: {
    title: string;
    subtitle: string;
    timeoutSubtitle: string;
    stats: (time: string, level: number, kills: number) => string;
    restart: string;
    menuBtn: string;
    creditsEarned: (amount: number) => string;
  };
  victory: {
    title: string;
    subtitle: string;
    previewSubtitle: string;
    stats: (time: string, level: number, kills: number) => string;
    replay: string;
    menuBtn: string;
    creditsEarned: (amount: number) => string;
  };
  items: Record<ItemKey, ItemStrings>;
  evolutions: Record<EvoKey, { name: string; desc: string }>;
}

const STRINGS: Record<Lang, Strings> = {
  it: {
    start: {
      subtitle: 'DIFESA ORBITALE — MODALITÀ SOPRAVVIVENZA',
      controls: 'WASD / FRECCE: Muovi   ·   1 / 2 / 3: Potenziamenti   ·   P / ESC: Pausa   ·   M: Audio   ·   N: Musica',
      controlsTouch: 'TRASCINA OVUNQUE: Muovi   ·   TOCCA: Potenziamenti e Audio',
      prompt: 'CLICCA O PREMI UN TASTO PER INIZIARE',
      promptTouch: 'TOCCA LO SCHERMO PER INIZIARE',
    },
    collection: {
      campaignsHint: 'HALO 1 · HALO 2 · HALO 3',
      campaignsSubtitle: 'Scegli la campagna da affrontare',
      playableBadge: 'GIOCA',
      previewBadge: 'IN PROVA',
      completedBadge: '★ COMPLETATA',
      comingSoonToast: (name) => `${name} è in arrivo: per ora puoi giocare Halo 1.`,
      backBtn: '← INDIETRO',
      upgradesBtn: 'POTENZIAMENTI',
      creditsCount: (n) => `${n} CREDITI`,
      subtitle: 'COLLECTION · DIFESA ORBITALE',
      campaignsLabel: 'CAMPAGNE',
      comingSoon: 'IN ARRIVO',
      indexBtn: '◈ INDICE',
      saveBtn: 'SALVATAGGIO',
      quitBtn: 'ESCI DAL GIOCO',
      recordsLine: (credits, bestKills, bestTime) =>
        `CREDITI: ${credits}   ·   RECORD UCCISIONI: ${bestKills}   ·   MIGLIOR TEMPO: ${bestTime}`,
      campaigns: {
        halo1: { name: 'HALO 1', subtitle: 'INSTALLAZIONE 04' },
        halo2: { name: 'HALO 2', subtitle: 'NUOVA MOMBASA' },
        halo3: { name: 'HALO 3', subtitle: "L'ARCA" },
      },
    },
    install: {
      menuBtn: 'INSTALLA APP',
      title: 'INSTALLA CHIEF SURVIVORS',
      desc: "Aggiungi il gioco alla schermata Home: si apre a schermo intero e funziona anche senza connessione.",
      descDesktop: 'Il gioco si apre in una finestra tutta sua e funziona anche senza connessione. Per lo schermo intero usa il pulsante nel menu o F11.',
      iosSteps: [
        'Tocca Condividi (il quadrato con la freccia). In Safari può trovarsi nel menu •••',
        'Scegli «Aggiungi alla schermata Home» (se non lo vedi, scorri o tocca «Altro»)',
        'Lascia attivo «Apri come app web» e tocca «Aggiungi»',
      ],
      otherSteps: ['Apri il menu del browser (⋮)', 'Scegli «Installa app» o «Aggiungi a schermata Home»'],
      iosSaveNote: "L'app parte con un salvataggio nuovo. Per portare i progressi: SALVATAGGIO, esporta il codice qui e importalo nell'app.",
      confirm: 'INSTALLA',
      close: 'CHIUDI',
    },
    shop: {
      title: 'POTENZIAMENTI',
      level: (n, max) => `LV ${n}/${max}`,
      maxed: 'LIVELLO MASSIMO',
      buyBtn: (cost) => `ACQUISTA · ${cost} CREDITI`,
      missing: (n) => `TI MANCANO ${n} CREDITI`,
      bought: (name, lvl) => `${name} portato al livello ${lvl}!`,
      items: {
        health: { name: 'SALUTE', desc: 'Salute massima a inizio partita.' },
        shield: { name: 'SCUDO', desc: 'Scudo massimo a inizio partita.' },
        damage: { name: 'DANNO', desc: 'Danno di tutte le armi.' },
        speed: { name: 'VELOCITÀ', desc: 'Velocità di movimento.' },
        magnet: { name: 'RACCOLTA', desc: 'Raggio di raccolta delle gemme XP.' },
        xp: { name: 'ESPERIENZA', desc: 'Esperienza ottenuta: sali di livello più in fretta.' },
        reroll: { name: 'RISORTEGGI', desc: 'Risorteggi in più a partita per cambiare le carte del Level Up.' },
      },
    },
    roster: {
      title: 'LISTA PERSONAGGI',
      subtitle: 'Scegli il tuo operativo prima di scendere in campo',
      unlockedCount: (unlocked, total) => `SBLOCCATI ${unlocked}/${total}`,
      selectedBadge: '★ SELEZIONATO',
      availableBadge: 'DISPONIBILE',
      lockedBadge: '🔒 BLOCCATO',
      startingWeapon: 'ARMA INIZIALE',
      perkLabel: 'TRATTO',
      requirementPrefix: 'REQUISITO',
      unlockReqHalo1: 'Finisci il primo livello (Halo 1)',
      unlockReqHalo2: 'Finisci Halo 2 (Nuova Mombasa)',
      backBtn: '← INDIETRO',
      deployBtn: 'INIZIA MISSIONE',
      lockedToast: 'Personaggio bloccato: finisci il primo livello (Halo 1)!',
      lockedToastHalo2: 'Personaggio bloccato: finisci Halo 2!',
      unlockedVictoryBanner: (name) => `★ PERSONAGGIO SBLOCCATO: ${name} ★`,
    },
    characters: {
      chief: {
        name: 'MASTER CHIEF',
        title: 'SPARTAN-117',
        perk: 'Fortuna dello Spartan: ricarica scudo più rapida (-15% attesa, +10% velocità).',
      },
      arbiter: {
        name: 'ARBITER',
        title: "THEL 'VADAM",
        perk: 'Mimetizzazione Attiva: 2.5s invisibile (+25% vel., immune ai contatti) alla rottura scudo (CD 14s).',
      },
      johnson: {
        name: 'SERG. JOHNSON',
        title: 'AVERY JOHNSON',
        perk: 'Tiratore scelto: inizia col Cecchino SRS99 (+20% critico, +5% danno, meno scudo).',
      },
    },
    saveModal: {
      title: 'SALVATAGGIO & RECORD',
      credits: 'CREDITI TOTALI',
      unlocked: 'PERSONAGGI',
      bestKills: 'RECORD UCCISIONI',
      bestTime: 'MIGLIOR TEMPO',
      saveLocalBtn: 'SALVA ORA (LOCALE)',
      saveLocalSuccess: 'Salvataggio salvato su localStorage!',
      saveLocalError: 'Impossibile scrivere su localStorage.',
      exportBtn: 'ESPORTA CODICE JSON',
      importBtn: 'IMPORTA CODICE JSON',
      closeBtn: 'CHIUDI',
      exportCopied: 'Codice copiato negli appunti!',
      exportPrompt: 'Copia questo codice JSON per salvare i tuoi progressi:',
      importPrompt: 'Incolla qui il codice JSON di salvataggio:',
      importSuccess: 'Salvataggio importato con successo!',
      importInvalid: 'Codice JSON non valido o corrotto.',
      copyBtn: 'COPIA',
      applyImportBtn: 'IMPORTA',
      exportHint: 'Copia questo codice JSON per conservare i tuoi progressi:',
      importHint: 'Incolla qui un codice JSON di salvataggio e premi Importa:',
    },
    hud: {
      shield: 'SCUDO',
      health: 'SALUTE',
      xp: 'XP',
      radar: 'MOTION TRACKER',
      shieldDepleted: '⚠ SCUDO ESAURITO ⚠',
      shieldRecharging: 'RICARICA SCUDO...',
      levelKills: (level, kills) => `LIVELLO ${level}    UCCISIONI ${kills}`,
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTO  [M]',
      musicOn: 'MUSICA: ON  [N]',
      musicOff: 'MUSICA: OFF  [N]',
      rotateHint: '↻ Ruota in orizzontale per giocare a schermo pieno',
      fullscreen: '⛶ SCHERMO INTERO',
      exitFullscreen: '⛶ ESCI',
      autoMedkitOn: 'AUTO KIT MEDICO: ON',
      custodianBossName: '343 GUILTY SPARK — PROTOCOLLO DI ELIMINAZIONE',
      regretBossName: 'PROFETA DEL RIMPIANTO',
      gravemindName: 'GRAVEMIND — NODI DI TENTACOLI',
      tartarusShieldedName: 'TARTARUS — SCUDO ATTIVO (ATTIRALO DA JOHNSON)',
      tartarusVulnerableName: (sec) => `TARTARUS — VULNERABILE (${sec}s)`,
      johnsonZoneWorld: 'ZONA TIRO JOHNSON',
      scarabWarningWorld: '⚠ SCARAB IN ARRIVO — LIBERA LA CORSIA ⚠',
      cairoBombWorld: 'BOMBA ANTIMATERIA',
      cairoAirlockWorld: 'PORTELLONE APERTO — ESPULSIONE',
      cairoObjPickup: 'STAZIONE CAIRO — RECUPERA LA BOMBA COVENANT',
      cairoObjEscort: 'STAZIONE CAIRO — PORTA LA BOMBA AL PORTELLONE',
      cairoObjLaunching: 'STAZIONE CAIRO — ESPULSIONE IN CORSO!',
      shieldDeflectFloat: 'SCUDO',
      extractionPhaseBadge: 'FASE 4 · FUGA ED ESTRAZIONE',
      extractionArrowLabel: (m) => `ESTRAZIONE · ${m}m`,
      extractionHoldHud: (pct) => `ESTRAZIONE IN CORSO... ${pct}%`,
      extractionZoneWorld: "PUNTO D'ESTRAZIONE",
      preBossWarning: (s) => `⚠ ANOMALIA 343 GUILTY SPARK — ATTACCO TRA ${s}s ⚠`,
      pauseBtn: '⏸ PAUSA',
      camoActive: (sec) => `◈ MIMETIZZAZIONE: ${sec}s`,
      camoReady: '◈ MIMETIZZAZIONE: PRONTA',
      camoCooldown: (sec) => `◈ MIMETIZZAZIONE: ${sec}s CD`,
      menuBtn: 'MENU COLLECTION',
    },
    pause: {
      title: 'IN PAUSA',
      resume: 'RIPRENDI  [ESC / P]',
      resumeTouch: 'RIPRENDI',
      indexBtn: '◈ INDICE  [I]',
      restart: 'RICOMINCIA',
      menuBtn: 'MENU COLLECTION',
      saveBtn: 'SALVATAGGIO',
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTO  [M]',
      musicOn: 'MUSICA: ON  [N]',
      musicOff: 'MUSICA: OFF  [N]',
      quitBtn: 'ESCI DAL GIOCO',
    },
    index: {
      title: '◈ INDICE',
      evoRule: 'ARMA LV 5 + PASSIVO = EVOLUZIONE',
      tabEvolutions: (active, total) => `EVOLUZIONI (${active}/${total})`,
      tabArchetypes: (total) => `SET ARCHETIPO (${total})`,
      badgeEvolved: '★ EVOLUTA',
      badgeReady: '★ PRONTA',
      badgeActive: 'ATTIVO',
      badgeComingSoon: 'IN ARRIVO',
      badgeStep2: 'ATTIVO',
      ownedCount: (n, total) => `IN INVENTARIO: ${n}/${total}`,
      backBtn: '← PAUSA  [ESC]',
      backHubBtn: '← MENU  [ESC]',
      backLevelUpBtn: '← SCELTA  [ESC]',
      tier2Label: '2/3',
      tier3Label: '3/3',
      archetypes: {
        kinetic: {
          name: 'CINETICO',
          tier2: '+10% Probabilità Critico globale e +15% cadenza/velocità armi Cinetiche.',
          tier3: 'Schegge Critiche: ogni colpo critico genera schegge (35% danno) sui nemici adiacenti.',
        },
        plasma: {
          name: 'PLASMA',
          tier2: '+30% danno agli scudi nemici e +15% raggio d’area armi Plasma.',
          tier3: 'Instabilità al Plasma: i nemici colpiti subiscono +20% danno da tutte le fonti per 3s.',
        },
        heavy: {
          name: 'PESANTE',
          tier2: '+18% danno armi Pesanti e +30% forza di knockback.',
          tier3: 'Slancio Distruttivo: ogni kill con arma Pesante riduce di 0.1s il cooldown delle armi Pesanti.',
        },
        tech: {
          name: 'TECH',
          tier2: '+20% durata e portata per Droni, Torrette e Drenaggio Energetico.',
          tier3: 'Rete Tattica: +15% rigenerazione scudo e -10% cooldown globale aggiuntivo.',
        },
      },
      upcomingItems: {
        shotgun: 'FUCILE A POMPA M90',
        sniper: 'FUCILE DI PRECISIONE SRS99',
        rocket: 'LANCIARAZZI M41 SPNKr',
        hammer: 'MARTELLO GRAVITAZIONALE',
        turret: 'TORRETTA AIE-486H',
        powerDrain: 'DRENAGGIO ENERGETICO',
        crit: 'VISORE VISR TATTICO',
        cooldown: 'CONDENSATORE FORERUNNER',
        armor: 'CORAZZA IN TITANIO-A',
        duration: 'NUCLEO A FUSIONE MJOLNIR',
      },
      upcomingEvolutions: {
        shotgun: {
          name: 'SCATTERSHOT Z-180',
          desc: 'IN ARRIVO: schegge di luce solida rimbalzanti (ricochet) ad alto knockback con micro-boost velocità.',
        },
        sniper: {
          name: 'RAGGIO BINARIO Z-750',
          desc: 'IN ARRIVO: doppio raggio perforante a critico garantito con esplosione all’uccisione.',
        },
        rocket: {
          name: 'LANCIAMISSILI MLRS-2 HYDRA',
          desc: 'IN ARRIVO: salva rapida di 4 mini-missili a guida multipla con esplosione ad area e knockback.',
        },
        hammer: {
          name: 'PUGNO DI RUKT',
          desc: 'IN ARRIVO: doppia onda gravitazionale pesante che respinge e rallenta i nemici (scala con Corazza).',
        },
        turret: {
          name: 'TORRETTA GAUSS M68',
          desc: 'IN ARRIVO: torrette Gauss perforanti ad alta cadenza e lunga durata (scala con Nucleo a Fusione).',
        },
        powerDrain: {
          name: 'CAMPO RIGENERATORE',
          desc: 'IN ARRIVO: impulsi EMP rapidi con fulmini ad arco e campo verde rigenerante legato alla Salute Max.',
        },
      },
    },
    messages: {
      survive: "SOPRAVVIVI ALL'ASSALTO COVENANT",
      waveElite: '⚠ ONDATA COVENANT — ELITE IN ARRIVO ⚠',
      waveSuperBrute: '⚠ ONDATA COVENANT — SUPER BRUTE IN ARRIVO ⚠',
      waveJackal: '⚠ ONDATA COVENANT — JACKAL CON SCUDO ⚠',
      waveFlood: '⚠ ORDA FLOOD IN ARRIVO ⚠',
      waveIncoming: '⚠ ONDATA COVENANT IN ARRIVO ⚠',
      waveCairo: '⚠ STAZIONE CAIRO — ABBORDAGGIO COVENANT ⚠',
      waveNewMombasa: '⚠ NUOVA MOMBASA — ONDATA IN ARRIVO ⚠',
      waveDeltaHalo: '⚠ DELTA HALO — ONDATA IN ARRIVO ⚠',
      waveRegret: '⚠ GUARDIE DEL RIMPIANTO IN ARRIVO ⚠',
      waveBrute: '⚠ SCHIERA BRUTE IN ARRIVO ⚠',
      waveHighCharityFlood: '⚠ FLOOD SU ALTA OPERA ⚠',
      hunterIncoming: '⚠ MINI-BOSS IN ARRIVO: HUNTER COVENANT ⚠',
      chestEvo: (name) => `★ CASSA RIFORNIMENTI: ${name} ★`,
      chestUpgrade: (name, lv) => `★ CASSA: ${name} LV${lv} ★`,
      chestBonus: (heal) => `★ CASSA: +${heal} HP & XP BONUS ★`,
      bioGelHud: (hp) => `BIO-GEL  +${hp} HP`,
      shieldFullFloat: 'SCUDO 100%',
      shieldCellHud: 'CELLA SCUDO — 100%',
      magnetFloat: 'MAGNETE XP',
      magnetHud: 'MAGNETE XP ATTIVATO!',
      bossIncoming: '⚠ FASE 4 — TRADIMENTO E FUGA ⚠',
      finalEscapeBanner: '⚠ 343 GUILTY SPARK ABBATTUTO — FUGA DALLA PILLAR OF AUTUMN! ⚠',
      autoMedkitOn: 'AUTO KIT MEDICO ATTIVATO',
      autoMedkitOff: 'AUTO KIT MEDICO DISATTIVATO',
      setActivated: (name, count) => `★ SET ${name} (${count}/3) ATTIVATO ★`,
    },
    archetypes: {
      kinetic: {
        name: 'CINETICO',
        short: 'KIN',
        tier1: '+10% critico globale e +15% cadenza armi Cinetiche.',
        tier2: 'Schegge Critiche: i critici esplodono in schegge sui nemici vicini.',
      },
      plasma: {
        name: 'PLASMA',
        short: 'PLS',
        tier1: '+30% danno agli scudi e +15% raggio d’area Plasma.',
        tier2: 'Instabilità: i colpi Plasma applicano Vulnerabile (+20% danni).',
      },
      heavy: {
        name: 'PESANTE',
        short: 'HVY',
        tier1: '+18% danno armi Pesanti e +30% spinta knockback.',
        tier2: 'Slancio: le kill Pesanti riducono i cooldown Pesanti di 0.1s.',
      },
      tech: {
        name: 'TECH',
        short: 'TCH',
        tier1: '+20% durata e portata per Droni, Torrette e Drenaggio.',
        tier2: 'Rete Tattica: +15% ricarica scudo e -10% cooldown globale.',
      },
    },
    phases: {
      landing: { badge: 'FASE 1 · INSTALLAZIONE 04', banner: 'FASE 1 — SBARCO SU HALO' },
      resistance: { badge: 'FASE 2 · RESISTENZA', banner: 'FASE 2 — STRUTTURA FORERUNNER' },
      flood: { badge: 'FASE 3 · LA BIBLIOTECA · FLOOD', banner: '⚠ LA BIBLIOTECA — ARRIVANO I FLOOD ⚠' },
      betrayal: { badge: 'FASE 4 · PILLAR OF AUTUMN', banner: '⚠ TRADIMENTO — FUGA DALLA AUTUMN ⚠' },
      cairo: { badge: 'FASE 1 · STAZIONE CAIRO', banner: 'FASE 1 — STAZIONE CAIRO' },
      newMombasa: { badge: 'FASE 2 · NUOVA MOMBASA', banner: 'FASE 2 — NUOVA MOMBASA' },
      deltaHalo: { badge: 'FASE 3 · DELTA HALO', banner: 'FASE 3 — DELTA HALO' },
      regret: { badge: 'FASE 4 · RIMPIANTO', banner: '⚠ IL PROFETA DEL RIMPIANTO ⚠' },
      gravemind: { badge: 'FASE 5 · GRAVEMIND', banner: '⚠ FASE 5 — LA GRAVEMIND ⚠' },
      highCharity: { badge: 'FASE 6 · ALTA OPERA', banner: 'FASE 6 — ALTA OPERA · GRANDE SCISMA' },
      highCharityFlood: { badge: 'FASE 7 · FLOOD SU ALTA OPERA', banner: '⚠ FASE 7 — I FLOOD INVADONO ALTA OPERA ⚠' },
      tartarus: { badge: 'FASE 8 · TARTARUS', banner: '⚠ SCONTRO FINALE — TARTARUS ⚠' },
    },
    radio: {
      speakers: {
        ai: 'IA',
        custodian: '343 GUILTY SPARK',
        alarm: 'ALLARME',
        regret: 'RIMPIANTO',
        rebel: 'SEPARATISTI',
        gravemind: 'GRAVEMIND',
        johnson: 'JOHNSON',
        hood: 'LORD HOOD',
        chief: 'MASTER CHIEF',
      },
      lines: {
        landingPatrols: "Rilevate pattuglie ostili. Resisti fino al punto d'incontro.",
        resistanceElites: "Il nemico sta inviando le truppe d'élite. Preparati.",
        floodBioSignal: 'Segnali biologici sconosciuti in avvicinamento...',
        custodianArrive: 'Infestazione rilevata. Proteggo la tua avanzata verso il Nucleo.',
        betrayalAi: 'Aspetta! Non vuole fermare i parassiti, vuole distruggere tutto!',
        betrayalCustodian: 'Protocollo violato. Eliminazione minaccia in corso.',
        reactorCritical: "Reattore critico! Raggiungi il punto d'estrazione!",
        cairoIntro: 'Abbordaggio Covenant sulla Stazione Cairo! Difendi il ponte.',
        cairoBombAlert: 'Bomba antimateria Covenant sul ponte! Recuperala e portala al portellone!',
        cairoHoodAsk: 'Master Chief, mi spieghi cosa ci fa su quella nave?',
        cairoChiefBomb: 'Signore, rimando ai Covenant la loro bomba.',
        newMombasaIntro: 'Nuova Mombasa è sotto attacco. Libera le strade!',
        newMombasaSwarm: "Sciami di Yanme'e in volo! Non farti circondare.",
        scarabIncoming: 'Allarme! Uno Scarab sta attraversando la strada: libera la corsia!',
        deltaHaloIntro: "Siamo su Delta Halo, l'Installazione 05. Il Profeta del Rimpianto è qui.",
        regretArrive: 'Il Grande Viaggio non attenderà nessuno, Demone!',
        regretDefeated: 'Rimpianti eliminato! Qualcosa mi afferra da sotto... il pavimento cede!',
        gravemindArrive: 'Io sono un monumento a tutti i vostri peccati.',
        gravemindHint: 'Non puoi abbatterla! Recidi i nodi di tentacoli, oppure resisti.',
        gravemindBroken: 'Tentacoli recisi! Teletrasporto attivo verso Alta Opera.',
        gravemindSurvived: 'La presa si allenta! Verso Alta Opera!',
        rebelsArrive: 'I Profeti ci hanno traditi! Gli Elite combatteranno al tuo fianco.',
        highCharityFloodArrive: 'In Amber Clad è precipitata su Alta Opera... i Flood dilagano ovunque!',
        rebelsLost: 'Lottate fino alla fine, fratelli...',
        highCharityCleared: 'Alta Opera è nel caos. Tartarus è ancora in fuga con l’Indice!',
        tartarusArrive: 'Attira quel bestione nel cerchio verde: ci penso io al suo scudo!',
        tartarusShieldDown: 'Scudo abbattuto! Adesso, fagli vedere chi comanda!',
        tartarusDefeated: 'Gran bel colpo! Delta Halo è al sicuro... per ora.',
      },
    },
    levelUp: {
      title: 'POTENZIAMENTO DISPONIBILE',
      subtitle: 'Scegli un potenziamento  ·  clic oppure tasti 1 / 2 / 3',
      subtitleTouch: 'Tocca un potenziamento per sceglierlo',
      evolutionBadge: '★ EVOLUZIONE ★',
      consumable: 'CONSUMABILE',
      newBadge: '★ NUOVO ★',
      levelArrow: (prev, next) => `LV ${prev} → ${next}`,
      evolveTag: (weaponName) => `★ EVOLVE ${weaponName}`,
      readyEvo: (partner) => `★ PRONTO PER EVOLUZIONE (${partner})`,
      evoHint: (partner) => `EVO: + ${partner}`,
      synergyEvo: (weapon) => `★ SINERGIA EVOLUZIONE (${weapon})`,
      setUnlock: (name, count) => `★ ATTIVA SET ${name} (${count}/3)`,
      autoMedkitBtn: '[A] ATTIVA SEMPRE KIT MEDICO AUTOMATICAMENTE',
      autoMedkitBtnTouch: 'KIT MEDICO SEMPRE AUTOMATICO',
      indexBtn: '◈ INDICE  [I]',
      indexBtnTouch: '◈ INDICE',
      skipBtn: 'SALTA SCELTA  [X]',
      skipBtnTouch: 'SALTA SCELTA',
      skippedHud: 'SCELTA SALTATA',
      rerollBtn: (left) => `⟳ RISORTEGGIA (${left})  [R]`,
      rerollEmpty: 'RISORTEGGI FINITI',
    },
    gameOver: {
      title: 'SPARTAN CADUTO',
      subtitle: 'MISSIONE FALLITA',
      timeoutSubtitle: 'REATTORE DETONATO — ESTRAZIONE FALLITA',
      stats: (time, level, kills) =>
        `TEMPO SOPRAVVISSUTO   ${time}\nLIVELLO RAGGIUNTO     ${level}\nNEMICI ELIMINATI      ${kills}`,
      restart: 'RESTART  [R]',
      menuBtn: 'MENU COLLECTION',
      creditsEarned: (amount) => `+${amount} CREDITI`,
    },
    victory: {
      title: 'MISSIONE COMPLETATA',
      subtitle: 'ESTRAZIONE RIUSCITA — SPARTAN AL SICURO',
      previewSubtitle: 'CAMPAGNA HALO 2 COMPLETATA (MODALITÀ PROVA)',
      stats: (time, level, kills) =>
        `TEMPO DI MISSIONE     ${time}\nLIVELLO RAGGIUNTO     ${level}\nNEMICI ELIMINATI      ${kills}`,
      replay: 'RIGIOCA  [R]',
      menuBtn: 'MENU COLLECTION',
      creditsEarned: (amount) => `+${amount} CREDITI`,
    },
    items: {
      ma5: {
        name: "MA5 FUCILE D'ASSALTO",
        desc: () => '+12% danno e +10% rateo al fucile MA5.',
      },
      shotgun: {
        name: 'FUCILE A POMPA M90',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: cono ravvicinato di pallettoni ad alto knockback.'
            : '+pallettoni, +danno, -ricarica del cono ravvicinato.',
      },
      sniper: {
        name: 'CECCHINO SRS99',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: mira al nemico con più HP e perfora la linea (+25% crit).'
            : '+danno perforante ad alto critico, -ricarica.',
      },
      grenade: {
        name: 'GRANATA AL PLASMA',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: lancia automaticamente granate al plasma che esplodono ad area.'
            : lvl === 4
              ? 'Lancia 2 granate alla volta. +danno, +raggio.'
              : "+danno, +raggio d'esplosione, -tempo di ricarica.",
      },
      blade: {
        name: 'LAMA ENERGETICA',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: una lama energetica orbita attorno a te tagliando i nemici.'
            : '+1 lama orbitante (max 5), +danno, +velocità di rotazione.',
      },
      needler: {
        name: 'AGHI AL PLASMA',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: lancia aghi a ricerca. A 4 accumuli esplodono in una Supercombinazione!'
            : '+1 ago per salva, +danno, -tempo di ricarica.',
      },
      spartanLaser: {
        name: 'LASER SPARTAN',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: carica e spara un raggio perforante ad alto danno in linea retta.'
            : lvl === 5
              ? 'Spara 2 raggi perforanti simultanei! +danno e spessore.'
              : '+danno perforante, +spessore del raggio, -ricarica.',
      },
      rocket: {
        name: 'LANCIARAZZI M41 SPNKr',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: lancia razzi esplosivi verso il gruppo di nemici più denso.'
            : "+danno, +raggio d'esplosione, -ricarica.",
      },
      hammer: {
        name: 'MARTELLO GRAVITAZIONALE',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: schianto radiale ravvicinato con spinta (scala con armatura).'
            : '+danno gravitazionale, +raggio, -ricarica.',
      },
      drone: {
        name: 'DRONE SENTINELLA',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: schiera un drone autonomo che fulmina i nemici vicini.'
            : lvl === 3 || lvl === 5
              ? '+1 drone sentinella orbitante, +danno, +cadenza.'
              : '+danno e cadenza dei droni sentinella.',
      },
      turret: {
        name: 'TORRETTA AIE-486H',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: piazza una torretta UNSC autonoma a durata limitata.'
            : lvl === 4
              ? 'Fino a 2 torrette attive! +danno e cadenza.'
              : '+danno e cadenza delle torrette schierate.',
      },
      powerDrain: {
        name: 'DRENAGGIO ENERGETICO',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: impulsi EMP che rallentano i nemici e colpiscono x2 gli scudi.'
            : '+danno EMP, +raggio di rallentamento, -ricarica.',
      },
      fireRate: {
        name: 'CARICATORE RAPIDO',
        desc: () => "+20% rateo di fuoco del fucile d'assalto MA5.",
      },
      damage: {
        name: 'MUNIZIONI AP',
        desc: () => '+25% danno a tutte le armi.',
      },
      speed: {
        name: 'SERVOMOTORI MJOLNIR',
        desc: () => '+12% velocità di movimento.',
      },
      shield: {
        name: 'SCUDO POTENZIATO',
        desc: () => '+25 scudo massimo e ricarica più rapida del 20%.',
      },
      health: {
        name: 'PLACCHE RINFORZATE',
        desc: () => '+20 salute massima e cura completa.',
      },
      magnet: {
        name: 'RACCOGLITORE XP',
        desc: () => '+20% raggio di raccolta delle gemme XP.',
      },
      multishot: {
        name: 'RAFFICA MULTIPLA',
        desc: () => '+1 proiettile per ogni colpo del fucile.',
      },
      area: {
        name: "AMPLIFICATORE D'AREA",
        desc: () => "+18% raggio d'esplosione e orbita delle armi.",
      },
      crit: {
        name: 'VISORE VISR TATTICO',
        desc: () => '+7% probabilità critico e +20% danno critico.',
      },
      cooldown: {
        name: 'CONDENSATORE FORERUNNER',
        desc: () => '-9% tempo di ricarica di tutte le armi.',
      },
      armor: {
        name: 'CORAZZA IN TITANIO-A',
        desc: () => '+1.5 armatura piatta e +5% riduzione danni subiti.',
      },
      duration: {
        name: 'NUCLEO A FUSIONE MJOLNIR',
        desc: () => '+18% durata di torrette, effetti, aghi e singolarità.',
      },
      medkit: {
        name: 'KIT MEDICO',
        desc: () => 'Ripristina 50 punti salute.',
      },
    },
    evolutions: {
      ma5: {
        name: 'MINIGUN AL PLASMA',
        desc: 'EVOLUZIONE: raffica al plasma ad altissima cadenza con proiettili perforanti.',
      },
      shotgun: {
        name: 'SCATTERSHOT Z-180',
        desc: 'EVOLUZIONE: schegge di luce solida rimbalzanti con boost di velocità.',
      },
      sniper: {
        name: 'RAGGIO BINARIO Z-750',
        desc: 'EVOLUZIONE: doppio raggio a critico garantito con esplosione all’uccisione.',
      },
      blade: {
        name: 'ANELLO SUPERNOVA',
        desc: 'EVOLUZIONE: anello energetico permanente ad ampio raggio che incenerisce i nemici.',
      },
      grenade: {
        name: 'BOMBA GRAVITAZIONALE',
        desc: 'EVOLUZIONE: genera una singolarità che attira i nemici prima di detonare.',
      },
      needler: {
        name: 'TEMPESTA DI AGHI',
        desc: 'EVOLUZIONE: salve da 5 aghi a ricerca, Supercombinazione a 3 accumuli con raggio ampliato.',
      },
      spartanLaser: {
        name: 'CANNONE MAC ORBITALE',
        desc: 'EVOLUZIONE: triplo raggio perforante ad ampia sezione con +10% danno.',
      },
      rocket: {
        name: 'MLRS-2 HYDRA',
        desc: 'EVOLUZIONE: salva rapida di 4 mini-missili guidati a ricerca multipla.',
      },
      hammer: {
        name: 'PUGNO DI RUKT',
        desc: 'EVOLUZIONE: doppia onda gravitazionale che spinge e rallenta i nemici.',
      },
      drone: {
        name: 'SCIAME SENTINELLA',
        desc: 'EVOLUZIONE: 4 droni con fulmini a catena e rigenerazione passiva dello scudo.',
      },
      turret: {
        name: 'TORRETTA GAUSS M68',
        desc: 'EVOLUZIONE: fino a 3 torrette Gauss perforanti a lunga durata e cadenza.',
      },
      powerDrain: {
        name: 'CAMPO RIGENERATORE',
        desc: 'EVOLUZIONE: impulsi rapidi con fulmini ad arco e micro-cura continua.',
      },
    },
  },
  en: {
    start: {
      subtitle: 'ORBITAL DEFENSE — SURVIVAL MODE',
      controls: 'WASD / ARROWS: Move   ·   1 / 2 / 3: Upgrades   ·   P / ESC: Pause   ·   M: Audio   ·   N: Music',
      controlsTouch: 'DRAG ANYWHERE: Move   ·   TAP: Upgrades & Audio',
      prompt: 'CLICK OR PRESS ANY KEY TO DEPLOY',
      promptTouch: 'TAP ANYWHERE TO DEPLOY',
    },
    collection: {
      campaignsHint: 'HALO 1 · HALO 2 · HALO 3',
      campaignsSubtitle: 'Choose the campaign to play',
      playableBadge: 'PLAY',
      previewBadge: 'PREVIEW',
      completedBadge: '★ COMPLETED',
      comingSoonToast: (name) => `${name} is coming soon: only Halo 1 is playable for now.`,
      backBtn: '← BACK',
      upgradesBtn: 'UPGRADES',
      creditsCount: (n) => `${n} CREDITS`,
      subtitle: 'COLLECTION · ORBITAL DEFENSE',
      campaignsLabel: 'CAMPAIGNS',
      comingSoon: 'COMING SOON',
      indexBtn: '◈ INDEX',
      saveBtn: 'SAVE DATA',
      quitBtn: 'QUIT GAME',
      recordsLine: (credits, bestKills, bestTime) =>
        `CREDITS: ${credits}   ·   BEST KILLS: ${bestKills}   ·   BEST TIME: ${bestTime}`,
      campaigns: {
        halo1: { name: 'HALO 1', subtitle: 'INSTALLATION 04' },
        halo2: { name: 'HALO 2', subtitle: 'NEW MOMBASA' },
        halo3: { name: 'HALO 3', subtitle: 'THE ARK' },
      },
    },
    install: {
      menuBtn: 'INSTALL APP',
      title: 'INSTALL CHIEF SURVIVORS',
      desc: 'Add the game to your Home Screen: it opens full screen and also works offline.',
      descDesktop: 'The game opens in its own window and also works offline. For full screen use the menu button or F11.',
      iosSteps: [
        'Tap Share (the square with an arrow). In Safari it may be inside the ••• menu',
        'Choose “Add to Home Screen” (if you don’t see it, scroll or tap “More”)',
        'Keep “Open as Web App” on and tap “Add”',
      ],
      otherSteps: ['Open the browser menu (⋮)', 'Choose “Install app” or “Add to Home screen”'],
      iosSaveNote: 'The app starts with a new save. To bring your progress: SAVE DATA, export the code here and import it in the app.',
      confirm: 'INSTALL',
      close: 'CLOSE',
    },
    shop: {
      title: 'UPGRADES',
      level: (n, max) => `LV ${n}/${max}`,
      maxed: 'MAX LEVEL',
      buyBtn: (cost) => `BUY · ${cost} CREDITS`,
      missing: (n) => `${n} MORE CREDITS NEEDED`,
      bought: (name, lvl) => `${name} raised to level ${lvl}!`,
      items: {
        health: { name: 'HEALTH', desc: 'Maximum health at mission start.' },
        shield: { name: 'SHIELD', desc: 'Maximum shield at mission start.' },
        damage: { name: 'DAMAGE', desc: 'Damage of every weapon.' },
        speed: { name: 'SPEED', desc: 'Movement speed.' },
        magnet: { name: 'PICKUP', desc: 'XP gem pickup radius.' },
        xp: { name: 'EXPERIENCE', desc: 'Experience gained: level up faster.' },
        reroll: { name: 'REROLLS', desc: 'Extra rerolls per run to swap Level Up cards.' },
      },
    },
    roster: {
      title: 'CHARACTER ROSTER',
      subtitle: 'Choose your operative before deploying',
      unlockedCount: (unlocked, total) => `UNLOCKED ${unlocked}/${total}`,
      selectedBadge: '★ SELECTED',
      availableBadge: 'AVAILABLE',
      lockedBadge: '🔒 LOCKED',
      startingWeapon: 'STARTING WEAPON',
      perkLabel: 'TRAIT',
      requirementPrefix: 'REQUIREMENT',
      unlockReqHalo1: 'Finish the first level (Halo 1)',
      unlockReqHalo2: 'Finish Halo 2 (New Mombasa)',
      backBtn: '← BACK',
      deployBtn: 'DEPLOY MISSION',
      lockedToast: 'Character locked: finish the first level (Halo 1)!',
      lockedToastHalo2: 'Character locked: finish Halo 2!',
      unlockedVictoryBanner: (name) => `★ CHARACTER UNLOCKED: ${name} ★`,
    },
    characters: {
      chief: {
        name: 'MASTER CHIEF',
        title: 'SPARTAN-117',
        perk: "Spartan's Luck: faster shield recharge (-15% delay, +10% speed).",
      },
      arbiter: {
        name: 'ARBITER',
        title: "THEL 'VADAM",
        perk: 'Active Camo: 2.5s cloak (+25% speed, contact immunity) on shield break (CD 14s).',
      },
      johnson: {
        name: 'SGT. JOHNSON',
        title: 'AVERY JOHNSON',
        perk: 'Sharpshooter: starts with SRS99 Sniper (+20% crit, +5% dmg, lower shield).',
      },
    },
    saveModal: {
      title: 'SAVE DATA & RECORDS',
      credits: 'TOTAL CREDITS',
      unlocked: 'CHARACTERS',
      bestKills: 'BEST KILLS',
      bestTime: 'BEST TIME',
      saveLocalBtn: 'SAVE NOW (LOCAL)',
      saveLocalSuccess: 'Progress saved to localStorage!',
      saveLocalError: 'Unable to write to localStorage.',
      exportBtn: 'EXPORT JSON CODE',
      importBtn: 'IMPORT JSON CODE',
      closeBtn: 'CLOSE',
      exportCopied: 'Code copied to clipboard!',
      exportPrompt: 'Copy this JSON code to back up your progress:',
      importPrompt: 'Paste your JSON save code here:',
      importSuccess: 'Save data imported successfully!',
      importInvalid: 'Invalid or corrupted JSON code.',
      copyBtn: 'COPY',
      applyImportBtn: 'IMPORT',
      exportHint: 'Copy this JSON code to back up your progress:',
      importHint: 'Paste a JSON save code below and click Import:',
    },
    hud: {
      shield: 'SHIELD',
      health: 'HEALTH',
      xp: 'XP',
      radar: 'MOTION TRACKER',
      shieldDepleted: '⚠ SHIELD DEPLETED ⚠',
      shieldRecharging: 'RECHARGING SHIELD...',
      levelKills: (level, kills) => `LEVEL ${level}    KILLS ${kills}`,
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTED  [M]',
      musicOn: 'MUSIC: ON  [N]',
      musicOff: 'MUSIC: OFF  [N]',
      rotateHint: '↻ Rotate to landscape for the best experience',
      fullscreen: '⛶ FULLSCREEN',
      exitFullscreen: '⛶ EXIT',
      autoMedkitOn: 'AUTO MEDKIT: ON',
      custodianBossName: '343 GUILTY SPARK — ELIMINATION PROTOCOL',
      regretBossName: 'PROPHET OF REGRET',
      gravemindName: 'GRAVEMIND — TENDRIL NODES',
      tartarusShieldedName: "TARTARUS — SHIELD UP (LURE INTO JOHNSON'S ZONE)",
      tartarusVulnerableName: (sec) => `TARTARUS — VULNERABLE (${sec}s)`,
      johnsonZoneWorld: 'JOHNSON TARGET ZONE',
      scarabWarningWorld: '⚠ SCARAB INCOMING — CLEAR THE LANE ⚠',
      cairoBombWorld: 'ANTIMATTER BOMB',
      cairoAirlockWorld: 'OPEN AIRLOCK — EJECT BOMB',
      cairoObjPickup: 'CAIRO STATION — RETRIEVE THE COVENANT BOMB',
      cairoObjEscort: 'CAIRO STATION — BRING THE BOMB TO THE AIRLOCK',
      cairoObjLaunching: 'CAIRO STATION — EJECTING BOMB!',
      shieldDeflectFloat: 'SHIELD',
      extractionPhaseBadge: 'PHASE 4 · ESCAPE & EXTRACTION',
      extractionArrowLabel: (m) => `EXTRACTION · ${m}m`,
      extractionHoldHud: (pct) => `EXTRACTING... ${pct}%`,
      extractionZoneWorld: 'EXTRACTION POINT',
      preBossWarning: (s) => `⚠ 343 GUILTY SPARK ANOMALY — ENGAGING IN ${s}s ⚠`,
      pauseBtn: '⏸ PAUSE',
      camoActive: (sec) => `◈ ACTIVE CAMO: ${sec}s`,
      camoReady: '◈ ACTIVE CAMO: READY',
      camoCooldown: (sec) => `◈ ACTIVE CAMO: ${sec}s CD`,
      menuBtn: 'COLLECTION MENU',
    },
    pause: {
      title: 'PAUSED',
      resume: 'RESUME  [ESC / P]',
      resumeTouch: 'RESUME',
      indexBtn: '◈ INDEX  [I]',
      restart: 'RESTART',
      menuBtn: 'COLLECTION MENU',
      saveBtn: 'SAVE DATA',
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTED  [M]',
      musicOn: 'MUSIC: ON  [N]',
      musicOff: 'MUSIC: OFF  [N]',
      quitBtn: 'QUIT GAME',
    },
    index: {
      title: '◈ INDEX',
      evoRule: 'WEAPON LV 5 + PASSIVE = EVOLUTION',
      tabEvolutions: (active, total) => `EVOLUTIONS (${active}/${total})`,
      tabArchetypes: (total) => `ARCHETYPE SETS (${total})`,
      badgeEvolved: '★ EVOLVED',
      badgeReady: '★ READY',
      badgeActive: 'ACTIVE',
      badgeComingSoon: 'COMING SOON',
      badgeStep2: 'ACTIVE',
      ownedCount: (n, total) => `EQUIPPED: ${n}/${total}`,
      backBtn: '← PAUSE  [ESC]',
      backHubBtn: '← MENU  [ESC]',
      backLevelUpBtn: '← UPGRADES  [ESC]',
      tier2Label: '2/3',
      tier3Label: '3/3',
      archetypes: {
        kinetic: {
          name: 'KINETIC',
          tier2: '+10% global Crit Chance and +15% Kinetic fire rate/speed.',
          tier3: 'Crit Shrapnel: every critical hit sprays shrapnel (35% dmg) onto nearby enemies.',
        },
        plasma: {
          name: 'PLASMA',
          tier2: '+30% damage to enemy shields and +15% Plasma area radius.',
          tier3: 'Plasma Instability: hit enemies become Vulnerable (+20% dmg from all sources for 3s).',
        },
        heavy: {
          name: 'HEAVY',
          tier2: '+18% Heavy weapon damage and +30% knockback force.',
          tier3: 'Momentum: each Heavy weapon kill shaves 0.1s off Heavy cooldowns.',
        },
        tech: {
          name: 'TECH',
          tier2: '+20% duration and range for Drones, Turrets, and Power Drain.',
          tier3: 'Tactical Network: +15% shield regen and an extra -10% global cooldown.',
        },
      },
      upcomingItems: {
        shotgun: 'M90 SHOTGUN',
        sniper: 'SRS99 SNIPER RIFLE',
        rocket: 'M41 SPNKr ROCKET LAUNCHER',
        hammer: 'GRAVITY HAMMER',
        turret: 'AIE-486H TURRET',
        powerDrain: 'POWER DRAIN',
        crit: 'TACTICAL VISR',
        cooldown: 'FORERUNNER CAPACITOR',
        armor: 'TITANIUM-A ARMOR',
        duration: 'MJOLNIR FUSION CORE',
      },
      upcomingEvolutions: {
        shotgun: {
          name: 'Z-180 SCATTERSHOT',
          desc: 'COMING SOON: ricocheting hardlight shards with heavy knockback and a micro speed boost.',
        },
        sniper: {
          name: 'Z-750 BINARY RIFLE',
          desc: 'COMING SOON: twin piercing beams with guaranteed crits and kill explosions.',
        },
        rocket: {
          name: 'MLRS-2 HYDRA LAUNCHER',
          desc: 'COMING SOON: rapid volley of 4 multi-lock mini-missiles with area blast and knockback.',
        },
        hammer: {
          name: 'FIST OF RUKT',
          desc: 'COMING SOON: double heavy gravity wave that knocks back and slows enemies (scales with Armor).',
        },
        turret: {
          name: 'M68 GAUSS TURRET',
          desc: 'COMING SOON: high-fire-rate piercing Gauss turrets with extended duration (scales with Fusion Core).',
        },
        powerDrain: {
          name: 'REGENERATOR FIELD',
          desc: 'COMING SOON: faster EMP arc-lightning pulses plus a green healing field tied to Max HP.',
        },
      },
    },
    messages: {
      survive: 'SURVIVE THE COVENANT ASSAULT',
      waveElite: '⚠ COVENANT WAVE — ELITES INCOMING ⚠',
      waveSuperBrute: '⚠ COVENANT WAVE — SUPER BRUTES INCOMING ⚠',
      waveJackal: '⚠ COVENANT WAVE — SHIELDED JACKALS ⚠',
      waveFlood: '⚠ FLOOD HORDE INCOMING ⚠',
      waveIncoming: '⚠ COVENANT WAVE INCOMING ⚠',
      waveCairo: '⚠ CAIRO STATION — COVENANT BOARDERS ⚠',
      waveNewMombasa: '⚠ NEW MOMBASA — WAVE INCOMING ⚠',
      waveDeltaHalo: '⚠ DELTA HALO — WAVE INCOMING ⚠',
      waveRegret: '⚠ REGRET HONOR GUARD INCOMING ⚠',
      waveBrute: '⚠ BRUTE PACK INCOMING ⚠',
      waveHighCharityFlood: '⚠ FLOOD IN HIGH CHARITY ⚠',
      hunterIncoming: '⚠ MINI-BOSS INCOMING: COVENANT HUNTER ⚠',
      chestEvo: (name) => `★ SUPPLY CHEST: ${name} ★`,
      chestUpgrade: (name, lv) => `★ CHEST: ${name} LV${lv} ★`,
      chestBonus: (heal) => `★ CHEST: +${heal} HP & BONUS XP ★`,
      bioGelHud: (hp) => `BIO-GEL  +${hp} HP`,
      shieldFullFloat: 'SHIELD 100%',
      shieldCellHud: 'SHIELD CELL — 100%',
      magnetFloat: 'XP MAGNET',
      magnetHud: 'XP MAGNET ACTIVATED!',
      bossIncoming: '⚠ PHASE 4 — BETRAYAL & ESCAPE ⚠',
      finalEscapeBanner: '⚠ 343 GUILTY SPARK DOWN — ESCAPE THE PILLAR OF AUTUMN! ⚠',
      autoMedkitOn: 'AUTO MEDKIT ENABLED',
      autoMedkitOff: 'AUTO MEDKIT DISABLED',
      setActivated: (name, count) => `★ ${name} SET (${count}/3) ACTIVATED ★`,
    },
    archetypes: {
      kinetic: {
        name: 'KINETIC',
        short: 'KIN',
        tier1: '+10% global crit chance and +15% Kinetic weapon cadence.',
        tier2: 'Crit Shrapnel: crits splash shrapnel damage to nearby enemies.',
      },
      plasma: {
        name: 'PLASMA',
        short: 'PLS',
        tier1: '+30% damage to enemy shields and +15% Plasma area radius.',
        tier2: 'Instability: Plasma hits apply Vulnerable (+20% damage taken).',
      },
      heavy: {
        name: 'HEAVY',
        short: 'HVY',
        tier1: '+18% Heavy weapon damage and +30% knockback force.',
        tier2: 'Momentum: Heavy kills reduce Heavy cooldowns by 0.1s.',
      },
      tech: {
        name: 'TECH',
        short: 'TCH',
        tier1: '+20% duration and range for Drones, Turrets & Power Drain.',
        tier2: 'Tactical Net: +15% shield regen and -10% global cooldown.',
      },
    },
    phases: {
      landing: { badge: 'PHASE 1 · INSTALLATION 04', banner: 'PHASE 1 — LANDING ON HALO' },
      resistance: { badge: 'PHASE 2 · RESISTANCE', banner: 'PHASE 2 — FORERUNNER STRUCTURE' },
      flood: { badge: 'PHASE 3 · THE LIBRARY · FLOOD', banner: '⚠ THE LIBRARY — THE FLOOD ⚠' },
      betrayal: { badge: 'PHASE 4 · PILLAR OF AUTUMN', banner: '⚠ BETRAYAL — ESCAPE THE AUTUMN ⚠' },
      cairo: { badge: 'PHASE 1 · CAIRO STATION', banner: 'PHASE 1 — CAIRO STATION' },
      newMombasa: { badge: 'PHASE 2 · NEW MOMBASA', banner: 'PHASE 2 — NEW MOMBASA' },
      deltaHalo: { badge: 'PHASE 3 · DELTA HALO', banner: 'PHASE 3 — DELTA HALO' },
      regret: { badge: 'PHASE 4 · REGRET', banner: '⚠ PROPHET OF REGRET ⚠' },
      gravemind: { badge: 'PHASE 5 · GRAVEMIND', banner: '⚠ PHASE 5 — THE GRAVEMIND ⚠' },
      highCharity: { badge: 'PHASE 6 · HIGH CHARITY', banner: 'PHASE 6 — HIGH CHARITY · GREAT SCHISM' },
      highCharityFlood: { badge: 'PHASE 7 · HIGH CHARITY FLOOD', banner: '⚠ PHASE 7 — FLOOD INVADE HIGH CHARITY ⚠' },
      tartarus: { badge: 'PHASE 8 · TARTARUS', banner: '⚠ FINAL BOSS — TARTARUS ⚠' },
    },
    radio: {
      speakers: {
        ai: 'AI',
        custodian: '343 GUILTY SPARK',
        alarm: 'ALERT',
        regret: 'REGRET',
        rebel: 'SEPARATISTS',
        gravemind: 'GRAVEMIND',
        johnson: 'JOHNSON',
        hood: 'LORD HOOD',
        chief: 'MASTER CHIEF',
      },
      lines: {
        landingPatrols: 'Hostile patrols detected. Hold out until the rally point.',
        resistanceElites: 'The enemy is deploying elite troops. Get ready.',
        floodBioSignal: 'Unknown biological signals approaching...',
        custodianArrive: 'Infestation detected. I will protect your advance toward the Core.',
        betrayalAi: "Wait! It doesn't want to stop the parasites, it wants to destroy everything!",
        betrayalCustodian: 'Protocol breached. Threat elimination in progress.',
        reactorCritical: 'Reactor critical! Reach the extraction point!',
        cairoIntro: 'Covenant boarding parties on Cairo Station! Defend the deck.',
        cairoBombAlert: 'Covenant antimatter bomb on deck! Grab it and get it to the airlock!',
        cairoHoodAsk: "Master Chief, you mind telling me what you're doing on that ship?",
        cairoChiefBomb: 'Sir, giving the Covenant back their bomb.',
        newMombasaIntro: 'New Mombasa is under attack. Clear the streets!',
        newMombasaSwarm: "Yanme'e swarms inbound! Don't get surrounded.",
        scarabIncoming: 'Alert! A Scarab is crossing the street — clear the lane!',
        deltaHaloIntro: 'We are on Delta Halo, Installation 05. The Prophet of Regret is here.',
        regretArrive: 'The Great Journey waits for no one, Demon!',
        regretDefeated: 'Regret is down! Something is dragging me under... the floor is giving way!',
        gravemindArrive: 'I am a monument to all your sins.',
        gravemindHint: 'You cannot kill it! Sever the tendril nodes, or hold out.',
        gravemindBroken: 'Tendrils severed! Teleporting out to High Charity.',
        gravemindSurvived: 'Its grip is slipping! Break out to High Charity!',
        rebelsArrive: 'The Prophets betrayed us! The Elites stand with you.',
        highCharityFloodArrive: 'In Amber Clad just crashed into High Charity... Flood are everywhere!',
        rebelsLost: 'Fight to the end, brothers...',
        highCharityCleared: 'High Charity is falling. Tartarus still has the Index!',
        tartarusArrive: "Lure that big ugly into the green zone — I'll crack his shield!",
        tartarusShieldDown: "Shield's down! Light him up!",
        tartarusDefeated: 'Outstanding! Delta Halo is safe... for now.',
      },
    },
    levelUp: {
      title: 'UPGRADE AVAILABLE',
      subtitle: 'Choose an upgrade  ·  click or press 1 / 2 / 3',
      subtitleTouch: 'Tap an upgrade card to choose',
      evolutionBadge: '★ EVOLUTION ★',
      consumable: 'CONSUMABLE',
      newBadge: '★ NEW ★',
      levelArrow: (prev, next) => `LV ${prev} → ${next}`,
      evolveTag: (weaponName) => `★ EVOLVES ${weaponName}`,
      readyEvo: (partner) => `★ READY TO EVOLVE (${partner})`,
      evoHint: (partner) => `EVO: + ${partner}`,
      synergyEvo: (weapon) => `★ EVOLUTION SYNERGY (${weapon})`,
      setUnlock: (name, count) => `★ UNLOCKS ${name} SET (${count}/3)`,
      autoMedkitBtn: '[A] ALWAYS AUTO-PICK MEDKIT',
      autoMedkitBtnTouch: 'ALWAYS AUTO-USE MEDKIT',
      indexBtn: '◈ INDEX  [I]',
      indexBtnTouch: '◈ INDEX',
      skipBtn: 'SKIP CHOICE  [X]',
      skipBtnTouch: 'SKIP CHOICE',
      skippedHud: 'UPGRADE SKIPPED',
      rerollBtn: (left) => `⟳ REROLL (${left})  [R]`,
      rerollEmpty: 'NO REROLLS LEFT',
    },
    gameOver: {
      title: 'SPARTAN DOWN',
      subtitle: 'MISSION FAILED',
      timeoutSubtitle: 'REACTOR DETONATED — EXTRACTION FAILED',
      stats: (time, level, kills) =>
        `TIME SURVIVED   ${time}\nLEVEL REACHED   ${level}\nENEMIES KILLED  ${kills}`,
      restart: 'RESTART  [R]',
      menuBtn: 'COLLECTION MENU',
      creditsEarned: (amount) => `+${amount} CREDITS`,
    },
    victory: {
      title: 'MISSION COMPLETE',
      subtitle: 'EXTRACTION SUCCESSFUL — SPARTAN SECURED',
      previewSubtitle: 'HALO 2 CAMPAIGN COMPLETED (PREVIEW MODE)',
      stats: (time, level, kills) =>
        `MISSION TIME    ${time}\nLEVEL REACHED   ${level}\nENEMIES KILLED  ${kills}`,
      replay: 'PLAY AGAIN  [R]',
      menuBtn: 'COLLECTION MENU',
      creditsEarned: (amount) => `+${amount} CREDITS`,
    },
    items: {
      ma5: {
        name: 'MA5 ASSAULT RIFLE',
        desc: () => '+12% damage and +10% fire rate for the MA5 rifle.',
      },
      shotgun: {
        name: 'M90 SHOTGUN',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: close-range pellet cone with heavy knockback.'
            : '+pellets, +damage, -cooldown.',
      },
      sniper: {
        name: 'SRS99 SNIPER',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: targets highest-HP enemy with a piercing shot (+25% crit).'
            : '+piercing high-crit damage, -cooldown.',
      },
      grenade: {
        name: 'PLASMA GRENADE',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: automatically throws plasma grenades that explode in an area.'
            : lvl === 4
              ? 'Throws 2 grenades at once. +damage, +blast radius.'
              : '+damage, +blast radius, -cooldown.',
      },
      blade: {
        name: 'ENERGY SWORD',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: an energy blade orbits around you slicing enemies.'
            : '+1 orbiting blade (max 5), +damage, +spin speed.',
      },
      needler: {
        name: 'NEEDLER',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: fires homing needles. At 4 stacks they trigger a Supercombine blast!'
            : '+1 needle per volley, +damage, -cooldown.',
      },
      spartanLaser: {
        name: 'SPARTAN LASER',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: charges and fires a high-damage piercing beam in a line.'
            : lvl === 5
              ? 'Fires 2 piercing beams simultaneously! +damage and width.'
              : '+piercing damage, +beam width, -cooldown.',
      },
      rocket: {
        name: 'M41 SPNKr ROCKET',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: fires explosive rockets at the densest enemy cluster.'
            : '+damage, +blast radius, -cooldown.',
      },
      hammer: {
        name: 'GRAVITY HAMMER',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: close radial slam with knockback (scales with armor).'
            : '+slam damage, +radius, -cooldown.',
      },
      drone: {
        name: 'SENTINEL DRONE',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: deploys an autonomous drone that zaps nearby enemies.'
            : lvl === 3 || lvl === 5
              ? '+1 orbiting sentinel drone, +damage, +fire rate.'
              : '+damage and fire rate for sentinel drones.',
      },
      turret: {
        name: 'AIE-486H TURRET',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: deploys a temporary autonomous UNSC turret.'
            : lvl === 4
              ? 'Up to 2 active turrets! +damage and fire rate.'
              : '+turret damage and fire rate.',
      },
      powerDrain: {
        name: 'POWER DRAIN',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: EMP pulses that slow enemies and deal 2x shield damage.'
            : '+EMP damage, +radius, -cooldown.',
      },
      fireRate: {
        name: 'RAPID MAG',
        desc: () => '+20% fire rate for the MA5 assault rifle.',
      },
      damage: {
        name: 'AP ROUNDS',
        desc: () => '+25% damage for all weapons.',
      },
      speed: {
        name: 'MJOLNIR SERVOS',
        desc: () => '+12% movement speed.',
      },
      shield: {
        name: 'BOOSTED SHIELD',
        desc: () => '+25 max shield and 20% faster recharge.',
      },
      health: {
        name: 'REINFORCED PLATES',
        desc: () => '+20 max health and full heal.',
      },
      magnet: {
        name: 'XP COLLECTOR',
        desc: () => '+20% XP gem pickup radius.',
      },
      multishot: {
        name: 'MULTISHOT',
        desc: () => '+1 projectile per rifle shot.',
      },
      area: {
        name: 'AREA AMPLIFIER',
        desc: () => '+18% explosion and orbit radius for weapons.',
      },
      crit: {
        name: 'VISR TACTICAL OPTICS',
        desc: () => '+7% crit chance and +20% crit damage.',
      },
      cooldown: {
        name: 'FORERUNNER CAPACITOR',
        desc: () => '-9% cooldown for all weapons.',
      },
      armor: {
        name: 'TITANIUM-A PLATING',
        desc: () => '+1.5 flat armor and +5% damage reduction.',
      },
      duration: {
        name: 'MJOLNIR FUSION CORE',
        desc: () => '+18% duration for turrets, effects, needles & wells.',
      },
      medkit: {
        name: 'MEDKIT',
        desc: () => 'Restores 50 health points.',
      },
    },
    evolutions: {
      ma5: {
        name: 'PLASMA MINIGUN',
        desc: 'EVOLUTION: ultra-fast plasma volley with piercing rounds.',
      },
      shotgun: {
        name: 'Z-180 SCATTERSHOT',
        desc: 'EVOLUTION: ricocheting hardlight pellets with a brief speed boost.',
      },
      sniper: {
        name: 'Z-750 BINARY RIFLE',
        desc: 'EVOLUTION: twin guaranteed-crit beams that explode on kill.',
      },
      blade: {
        name: 'SUPERNOVA RING',
        desc: 'EVOLUTION: permanent wide energy ring that burns nearby enemies.',
      },
      grenade: {
        name: 'GRAVITY BOMB',
        desc: 'EVOLUTION: creates a singularity that pulls enemies in before detonating.',
      },
      needler: {
        name: 'NEEDLE STORM',
        desc: 'EVOLUTION: 5 homing needles per volley, Supercombine at 3 stacks with wider blast.',
      },
      spartanLaser: {
        name: 'ORBITAL MAC CANNON',
        desc: 'EVOLUTION: triple wide piercing beam with +10% damage.',
      },
      rocket: {
        name: 'MLRS-2 HYDRA',
        desc: 'EVOLUTION: rapid salvo of 4 homing micro-missiles.',
      },
      hammer: {
        name: 'FIST OF RUKT',
        desc: 'EVOLUTION: double gravity shockwave that pushes and slows enemies.',
      },
      drone: {
        name: 'SENTINEL SWARM',
        desc: 'EVOLUTION: 4 drones with chain lightning and passive shield regeneration.',
      },
      turret: {
        name: 'M68 GAUSS TURRET',
        desc: 'EVOLUTION: up to 3 long-lasting piercing Gauss turrets.',
      },
      powerDrain: {
        name: 'REGENERATOR FIELD',
        desc: 'EVOLUTION: faster EMP arcs with periodic micro-healing.',
      },
    },
  },
};

export function detectLanguage(): Lang {
  if (typeof navigator === 'undefined') return 'en';
  const candidates =
    navigator.languages && navigator.languages.length > 0
      ? navigator.languages
      : navigator.language
        ? [navigator.language]
        : [];
  for (const raw of candidates) {
    const code = raw.toLowerCase();
    if (code.startsWith('it')) return 'it';
    if (code.startsWith('en')) return 'en';
  }
  return 'en';
}

let currentLang: Lang = detectLanguage();
if (typeof document !== 'undefined') {
  document.documentElement.lang = currentLang;
}

export function getLang(): Lang {
  return currentLang;
}

export function setLang(lang: Lang): void {
  currentLang = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang;
  }
}

export function t(): Strings {
  return STRINGS[currentLang];
}
