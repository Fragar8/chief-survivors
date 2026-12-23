import type { PhaseKey, RadioMessageKey, RadioSpeaker } from './balance';
import type { CampaignId } from './campaigns/types';
import type { CharacterId } from './characters';
import type { ArchetypeId, UpcomingPassiveId, UpcomingWeaponId } from './grimoire';

export type Lang = 'it' | 'en';

export type ItemKey =
  | 'ma5'
  | 'grenade'
  | 'blade'
  | 'needler'
  | 'spartanLaser'
  | 'drone'
  | 'fireRate'
  | 'damage'
  | 'speed'
  | 'shield'
  | 'health'
  | 'magnet'
  | 'multishot'
  | 'area'
  | 'medkit';

export type EvoKey = 'ma5' | 'blade' | 'grenade' | 'needler' | 'spartanLaser' | 'drone';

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
    charactersBtn: (unlocked: number, total: number) => string;
    indexBtn: string;
    saveBtn: string;
    deployBtn: string;
    recordsLine: (credits: number, bestKills: number, bestTime: string) => string;
    equippedLabel: string;
    campaigns: Record<CampaignId, { name: string; subtitle: string }>;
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
    backBtn: string;
    deployBtn: string;
    lockedToast: string;
    unlockedVictoryBanner: (name: string) => string;
  };
  characters: Record<CharacterId, { name: string; title: string; perk: string }>;
  saveModal: {
    title: string;
    credits: string;
    unlocked: string;
    bestKills: string;
    bestTime: string;
    exportBtn: string;
    importBtn: string;
    closeBtn: string;
    exportCopied: string;
    exportPrompt: string;
    importPrompt: string;
    importSuccess: string;
    importInvalid: string;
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
  };
  index: {
    title: string;
    subtitle: string;
    tabEvolutions: (active: number, total: number) => string;
    tabArchetypes: (total: number) => string;
    badgeEvolved: string;
    badgeReady: string;
    badgeComingSoon: string;
    badgeStep2: string;
    ownedCount: (n: number, total: number) => string;
    detailHint: string;
    backBtn: string;
    backHubBtn: string;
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
  };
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
    autoMedkitBtn: string;
    autoMedkitBtnTouch: string;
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
      subtitle: 'COLLECTION · DIFESA ORBITALE',
      campaignsLabel: 'CAMPAGNE',
      comingSoon: 'IN ARRIVO',
      charactersBtn: (unlocked, total) => `PERSONAGGI (${unlocked}/${total})`,
      indexBtn: '◈ INDICE',
      saveBtn: 'SALVATAGGIO',
      deployBtn: 'INIZIA MISSIONE',
      recordsLine: (credits, bestKills, bestTime) =>
        `CREDITI: ${credits}   ·   RECORD UCCISIONI: ${bestKills}   ·   MIGLIOR TEMPO: ${bestTime}`,
      equippedLabel: 'OPERATIVO',
      campaigns: {
        halo1: { name: 'HALO 1', subtitle: 'INSTALLAZIONE 04' },
        halo2: { name: 'HALO 2', subtitle: 'NUOVA MOMBASA' },
        halo3: { name: 'HALO 3', subtitle: "L'ARCA" },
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
      backBtn: '← HUB',
      deployBtn: 'INIZIA MISSIONE',
      lockedToast: 'Personaggio bloccato: finisci il primo livello (Halo 1)!',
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
    },
    saveModal: {
      title: 'SALVATAGGIO & RECORD',
      credits: 'CREDITI TOTALI',
      unlocked: 'PERSONAGGI',
      bestKills: 'RECORD UCCISIONI',
      bestTime: 'MIGLIOR TEMPO',
      exportBtn: 'ESPORTA CODICE JSON',
      importBtn: 'IMPORTA CODICE JSON',
      closeBtn: 'CHIUDI',
      exportCopied: 'Codice copiato negli appunti!',
      exportPrompt: 'Copia questo codice JSON per salvare i tuoi progressi:',
      importPrompt: 'Incolla qui il codice JSON di salvataggio:',
      importSuccess: 'Salvataggio importato con successo!',
      importInvalid: 'Codice JSON non valido o corrotto.',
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
      custodianBossName: 'CUSTODE — PROTOCOLLO DI ELIMINAZIONE',
      extractionPhaseBadge: 'FASE 4 · FUGA ED ESTRAZIONE',
      extractionArrowLabel: (m) => `ESTRAZIONE · ${m}m`,
      extractionHoldHud: (pct) => `ESTRAZIONE IN CORSO... ${pct}%`,
      extractionZoneWorld: "PUNTO D'ESTRAZIONE",
      preBossWarning: (s) => `⚠ ANOMALIA CUSTODE — ATTACCO TRA ${s}s ⚠`,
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
      saveBtn: 'SALVATAGGIO JSON',
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTO  [M]',
      musicOn: 'MUSICA: ON  [N]',
      musicOff: 'MUSICA: OFF  [N]',
    },
    index: {
      title: '◈ INDICE',
      subtitle: 'SINERGIE DI EVOLUZIONE (ARMA LV 5 + PASSIVO) & SET DI ARCHETIPO',
      tabEvolutions: (active, total) => `EVOLUZIONI (${active}/${total})`,
      tabArchetypes: (total) => `SET ARCHETIPO (${total})`,
      badgeEvolved: '★ EVOLUTA',
      badgeReady: '★ PRONTA',
      badgeComingSoon: 'IN ARRIVO',
      badgeStep2: 'IN ARRIVO · STEP 2',
      ownedCount: (n, total) => `IN INVENTARIO: ${n}/${total}`,
      detailHint: "Passa il mouse o tocca una sinergia per vedere l'effetto completo dell'evoluzione.",
      backBtn: '← PAUSA  [ESC]',
      backHubBtn: '← HUB  [ESC]',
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
          tier3: 'Slancio Distruttivo: ogni kill con arma Pesante riduce di 0.2s il cooldown delle armi Pesanti.',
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
      finalEscapeBanner: '⚠ CUSTODE DISTRUTTO — FASE 4: FUGA FINALE! ⚠',
      autoMedkitOn: 'AUTO KIT MEDICO ATTIVATO',
      autoMedkitOff: 'AUTO KIT MEDICO DISATTIVATO',
    },
    phases: {
      landing: { badge: 'FASE 1 · SBARCO', banner: 'FASE 1 — SBARCO' },
      resistance: { badge: 'FASE 2 · RESISTENZA', banner: 'FASE 2 — RESISTENZA' },
      flood: { badge: 'FASE 3 · FLOOD', banner: '⚠ SEGNALE BIOLOGICO — ARRIVANO I FLOOD ⚠' },
      betrayal: { badge: 'FASE 4 · TRADIMENTO E FUGA', banner: '⚠ FASE 4 — TRADIMENTO E FUGA ⚠' },
    },
    radio: {
      speakers: {
        ai: 'IA',
        custodian: 'CUSTODE',
        alarm: 'ALLARME',
      },
      lines: {
        landingPatrols: "Rilevate pattuglie ostili. Resisti fino al punto d'incontro.",
        resistanceElites: "Il nemico sta inviando le truppe d'élite. Preparati.",
        floodBioSignal: 'Segnali biologici sconosciuti in avvicinamento...',
        custodianArrive: 'Infestazione rilevata. Proteggo la tua avanzata verso il Nucleo.',
        betrayalAi: 'Aspetta! Non vuole fermare i parassiti, vuole distruggere tutto!',
        betrayalCustodian: 'Protocollo violato. Eliminazione minaccia in corso.',
        reactorCritical: "Reattore critico! Raggiungi il punto d'estrazione!",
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
      autoMedkitBtn: '[A] ATTIVA SEMPRE KIT MEDICO AUTOMATICAMENTE',
      autoMedkitBtnTouch: 'ATTIVA SEMPRE KIT MEDICO AUTOMATICAMENTE',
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
      drone: {
        name: 'DRONE SENTINELLA',
        desc: (lvl) =>
          lvl === 1
            ? 'SBLOCCA: schiera un drone autonomo che fulmina i nemici vicini.'
            : lvl === 3 || lvl === 5
              ? '+1 drone sentinella orbitante, +danno, +cadenza.'
              : '+danno e cadenza dei droni sentinella.',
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
      drone: {
        name: 'SCIAME SENTINELLA',
        desc: 'EVOLUZIONE: 4 droni con fulmini a catena e rigenerazione passiva dello scudo.',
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
      subtitle: 'COLLECTION · ORBITAL DEFENSE',
      campaignsLabel: 'CAMPAIGNS',
      comingSoon: 'COMING SOON',
      charactersBtn: (unlocked, total) => `CHARACTERS (${unlocked}/${total})`,
      indexBtn: '◈ INDEX',
      saveBtn: 'SAVE DATA',
      deployBtn: 'DEPLOY MISSION',
      recordsLine: (credits, bestKills, bestTime) =>
        `CREDITS: ${credits}   ·   BEST KILLS: ${bestKills}   ·   BEST TIME: ${bestTime}`,
      equippedLabel: 'OPERATIVE',
      campaigns: {
        halo1: { name: 'HALO 1', subtitle: 'INSTALLATION 04' },
        halo2: { name: 'HALO 2', subtitle: 'NEW MOMBASA' },
        halo3: { name: 'HALO 3', subtitle: 'THE ARK' },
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
      backBtn: '← HUB',
      deployBtn: 'DEPLOY MISSION',
      lockedToast: 'Character locked: finish the first level (Halo 1)!',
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
    },
    saveModal: {
      title: 'SAVE DATA & RECORDS',
      credits: 'TOTAL CREDITS',
      unlocked: 'CHARACTERS',
      bestKills: 'BEST KILLS',
      bestTime: 'BEST TIME',
      exportBtn: 'EXPORT JSON CODE',
      importBtn: 'IMPORT JSON CODE',
      closeBtn: 'CLOSE',
      exportCopied: 'Code copied to clipboard!',
      exportPrompt: 'Copy this JSON code to back up your progress:',
      importPrompt: 'Paste your JSON save code here:',
      importSuccess: 'Save data imported successfully!',
      importInvalid: 'Invalid or corrupted JSON code.',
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
      custodianBossName: 'CUSTODIAN — ELIMINATION PROTOCOL',
      extractionPhaseBadge: 'PHASE 4 · ESCAPE & EXTRACTION',
      extractionArrowLabel: (m) => `EXTRACTION · ${m}m`,
      extractionHoldHud: (pct) => `EXTRACTING... ${pct}%`,
      extractionZoneWorld: 'EXTRACTION POINT',
      preBossWarning: (s) => `⚠ CUSTODIAN ANOMALY — ENGAGING IN ${s}s ⚠`,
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
      saveBtn: 'JSON SAVE DATA',
      audioOn: 'AUDIO: ON  [M]',
      audioMuted: 'AUDIO: MUTED  [M]',
      musicOn: 'MUSIC: ON  [N]',
      musicOff: 'MUSIC: OFF  [N]',
    },
    index: {
      title: '◈ INDEX',
      subtitle: 'EVOLUTION SYNERGIES (WEAPON LV 5 + PASSIVE) & ARCHETYPE SETS',
      tabEvolutions: (active, total) => `EVOLUTIONS (${active}/${total})`,
      tabArchetypes: (total) => `ARCHETYPE SETS (${total})`,
      badgeEvolved: '★ EVOLVED',
      badgeReady: '★ READY',
      badgeComingSoon: 'COMING SOON',
      badgeStep2: 'COMING SOON · STEP 2',
      ownedCount: (n, total) => `EQUIPPED: ${n}/${total}`,
      detailHint: 'Hover or tap any synergy to inspect the full evolution effect.',
      backBtn: '← PAUSE  [ESC]',
      backHubBtn: '← HUB  [ESC]',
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
          tier3: 'Momentum: each Heavy weapon kill shaves 0.2s off Heavy cooldowns.',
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
      finalEscapeBanner: '⚠ CUSTODIAN DESTROYED — PHASE 4: FINAL ESCAPE! ⚠',
      autoMedkitOn: 'AUTO MEDKIT ENABLED',
      autoMedkitOff: 'AUTO MEDKIT DISABLED',
    },
    phases: {
      landing: { badge: 'PHASE 1 · LANDING', banner: 'PHASE 1 — LANDING' },
      resistance: { badge: 'PHASE 2 · RESISTANCE', banner: 'PHASE 2 — RESISTANCE' },
      flood: { badge: 'PHASE 3 · THE FLOOD', banner: '⚠ BIOLOGICAL ANOMALY — THE FLOOD ⚠' },
      betrayal: { badge: 'PHASE 4 · BETRAYAL & ESCAPE', banner: '⚠ PHASE 4 — BETRAYAL & ESCAPE ⚠' },
    },
    radio: {
      speakers: {
        ai: 'AI',
        custodian: 'CUSTODIAN',
        alarm: 'ALERT',
      },
      lines: {
        landingPatrols: 'Hostile patrols detected. Hold out until the rally point.',
        resistanceElites: 'The enemy is deploying elite troops. Get ready.',
        floodBioSignal: 'Unknown biological signals approaching...',
        custodianArrive: 'Infestation detected. I will protect your advance toward the Core.',
        betrayalAi: "Wait! It doesn't want to stop the parasites, it wants to destroy everything!",
        betrayalCustodian: 'Protocol breached. Threat elimination in progress.',
        reactorCritical: 'Reactor critical! Reach the extraction point!',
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
      autoMedkitBtn: '[A] ALWAYS AUTO-PICK MEDKIT',
      autoMedkitBtnTouch: 'ALWAYS AUTO-PICK MEDKIT',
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
      drone: {
        name: 'SENTINEL DRONE',
        desc: (lvl) =>
          lvl === 1
            ? 'UNLOCKS: deploys an autonomous drone that zaps nearby enemies.'
            : lvl === 3 || lvl === 5
              ? '+1 orbiting sentinel drone, +damage, +fire rate.'
              : '+damage and fire rate for sentinel drones.',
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
      drone: {
        name: 'SENTINEL SWARM',
        desc: 'EVOLUTION: 4 drones with chain lightning and passive shield regeneration.',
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
