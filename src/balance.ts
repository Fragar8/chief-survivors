/**
 * Configurazione centralizzata di tutti i parametri di bilanciamento del gioco.
 * Modifica i valori qui sotto per tarare difficoltà, nemici, fasi, atmosfera, drop,
 * curva XP, armi ed evoluzioni senza dover cercare nei singoli file sorgente.
 */
export type PhaseKey = 'landing' | 'resistance' | 'flood' | 'betrayal' | 'cairo' | 'newMombasa' | 'deltaHalo' | 'regret' | 'gravemind' | 'highCharity' | 'highCharityFlood' | 'tartarus';
export type FloorKey = 'haloRing' | 'deck' | 'deckFlood' | 'autumn' | 'cairo' | 'city' | 'ruins' | 'chamber' | 'citadel';
/** Fazioni che si combattono tra loro (vedi `FactionSystem`). */
export type FactionKey = 'loyalist' | 'flood';
export type AmbientParticleMode = 'none' | 'dust' | 'spores' | 'embers';
export type RadioSpeaker = 'ai' | 'custodian' | 'alarm' | 'regret' | 'rebel' | 'gravemind' | 'johnson' | 'hood' | 'chief';
export type RadioMessageKey =
  | 'landingPatrols'
  | 'resistanceElites'
  | 'floodBioSignal'
  | 'custodianArrive'
  | 'betrayalAi'
  | 'betrayalCustodian'
  | 'reactorCritical'
  | 'cairoIntro'
  | 'cairoBombAlert'
  | 'cairoHoodAsk'
  | 'cairoChiefBomb'
  | 'newMombasaIntro'
  | 'newMombasaSwarm'
  | 'scarabIncoming'
  | 'deltaHaloIntro'
  | 'regretArrive'
  | 'regretDefeated'
  | 'gravemindArrive'
  | 'gravemindHint'
  | 'gravemindBroken'
  | 'gravemindSurvived'
  | 'rebelsArrive'
  | 'highCharityFloodArrive'
  | 'rebelsLost'
  | 'highCharityCleared'
  | 'tartarusArrive'
  | 'tartarusShieldDown'
  | 'tartarusDefeated';

export interface AtmosphereConfig {
  tintColor: number; // colore overlay a schermo intero
  tintAlpha: number; // opacità overlay (0..1)
  fogColor: number; // colore nebbia/vignetta ai bordi
  fogAlpha: number; // opacità nebbia ai bordi (0..1)
  particles: AmbientParticleMode; // particelle ambientali fisse su schermo
}

export interface EnemyTypeConfig {
  tex: string;
  hp: number;
  speed: number;
  damage: number;
  xp: number;
  radius: number;
  displayH: number;
  color: number;
  gemDropChance: number;
  pickupDropChance: number;
  shieldHp?: number; // scudo energetico frontale (es. Jackal / Drone)
  unshieldedTex?: string; // sprite mostrato dopo la rottura dello scudo
  chestDropChance?: number; // probabilità drop Cassa Rifornimenti
  maxActive?: number; // limite massimo simultaneo per spawn naturale di fase
  minSpawnIntervalMs?: number; // attesa minima tra spawn naturali di questo tipo
  isMiniBoss?: boolean; // mini-boss con barra HP e cassa garantita
  isCustomBoss?: boolean; // boss gestito da IA dedicata (es. Custode)
  splitCount?: number; // parassiti rilasciati all'esplosione (es. Flood Carrier)
  splitBlastRadius?: number; // raggio esplosione visiva alla morte del Carrier
  faction?: FactionKey;
  swarmCount?: number; // nemici generati insieme nello stesso punto (es. sciame di Yanme'e)
  weave?: number; // ampiezza del volo a zig-zag rispetto alla velocità
  facesLeft?: boolean; // true se lo sprite originale guarda a sinistra
}

export interface PhaseEnemyEntry {
  kind: EnemyTypeKey;
  startSec: number; // secondo di ingresso nella fase
  weightStart: number; // peso relativo all'inizio della fase
  weightEnd: number; // peso relativo alla fine della fase
}

export interface PhaseEventConfig {
  id: string;
  atSec: number;
  type: 'miniBoss' | 'betrayalTwist' | 'radio' | 'custodianArrive' | 'cairoBombArrive' | 'regretArrive' | 'gravemindArrive' | 'rebelsArrive' | 'rebelsStop' | 'tartarusArrive' | 'scarabPass';
  kind?: EnemyTypeKey;
  speaker?: RadioSpeaker;
  radioKey?: RadioMessageKey;
  durationMs?: number;
}

export interface PhaseConfig {
  key: PhaseKey;
  startSec: number;
  endSec: number;
  spawnPauseMs: number; // pausa spawn all'inizio della fase (es. 5000ms prima dei Flood)
  transitionMs: number; // durata tween atmosfera (ms)
  hudColor: string; // colore badge fase nell'HUD
  untilBoss?: boolean; // l'orologio di missione si ferma a fine fase finché il boss o la prova non sono conclusi
  floor?: FloorKey; // pavimento della fase (predefinito: 'deck')
  hpMul?: number; // moltiplicatore HP applicato ai nemici generati in questa fase (predefinito: 1)
  atmosphere: AtmosphereConfig;
  spawning: {
    baseIntervalMs: number;
    minIntervalMs: number;
    batchStart: number;
    batchEnd: number;
    waveCount: number;
  };
  enemies: readonly PhaseEnemyEntry[];
  events: readonly PhaseEventConfig[];
}

export type EnemyTypeKey =
  | 'grunt'
  | 'jackal'
  | 'eliteRifle'
  | 'eliteSword'
  | 'hunter'
  | 'floodInfection'
  | 'floodHuman'
  | 'floodCovenant'
  | 'floodCarrier'
  | 'sentinel'
  | 'custodian'
  | 'yanmee'
  | 'regret'
  | 'brute'
  | 'bruteHonorGuard'
  | 'hcFloodInfection'
  | 'floodBrute'
  | 'gravemindTendril'
  | 'tartarus';

const ENEMY_TYPES: Record<EnemyTypeKey, EnemyTypeConfig> = {
  grunt: {
    tex: 'grunt2',
    hp: 11,
    speed: 112,
    damage: 5,
    xp: 1,
    radius: 14,
    displayH: 44,
    color: 0xffa63b,
    gemDropChance: 0.7,
    pickupDropChance: 0.04,
  },
  jackal: {
    tex: 'jackal2',
    hp: 20,
    shieldHp: 18, // scudo energetico azzurro da infrangere prima degli HP
    speed: 102,
    damage: 7,
    xp: 2,
    radius: 15,
    displayH: 50,
    color: 0x4fd8ff,
    gemDropChance: 0.75,
    pickupDropChance: 0.068,
  },
  eliteRifle: {
    tex: 'elite2fucile',
    hp: 38,
    speed: 96,
    damage: 10,
    xp: 3,
    radius: 18,
    displayH: 60,
    color: 0xff4a5a,
    gemDropChance: 0.8,
    pickupDropChance: 0.13,
    chestDropChance: 0.025,
  },
  eliteSword: {
    tex: 'elite2spada',
    hp: 48,
    speed: 118,
    damage: 13,
    xp: 5,
    radius: 18,
    displayH: 62,
    color: 0xffd35a,
    gemDropChance: 0.9,
    pickupDropChance: 0.16,
    chestDropChance: 0.05,
  },
  hunter: {
    tex: 'hunter2',
    hp: 520,
    speed: 62,
    damage: 24,
    xp: 25,
    radius: 36,
    displayH: 108,
    color: 0x42e858,
    gemDropChance: 1,
    pickupDropChance: 0.5,
    chestDropChance: 0.5,
    maxActive: 2,
    minSpawnIntervalMs: 24000,
    isMiniBoss: true,
  },
  floodInfection: {
    tex: 'flood2',
    hp: 22,
    speed: 160,
    damage: 4,
    xp: 2,
    radius: 10,
    displayH: 30,
    color: 0xb8d45a,
    gemDropChance: 0.45,
    pickupDropChance: 0.036,
    facesLeft: true,
  },
  floodHuman: {
    tex: 'flood2umano',
    hp: 130,
    speed: 120,
    damage: 11,
    xp: 6,
    radius: 16,
    displayH: 56,
    color: 0x9ec450,
    gemDropChance: 0.78,
    pickupDropChance: 0.19,
  },
  floodCovenant: {
    tex: 'flood2covenant',
    hp: 220,
    speed: 113,
    damage: 14,
    xp: 10,
    radius: 19,
    displayH: 64,
    color: 0x8ad448,
    gemDropChance: 0.85,
    pickupDropChance: 0.26,
  },
  floodCarrier: {
    tex: 'flood2grosso',
    hp: 330,
    speed: 72,
    damage: 16,
    xp: 14,
    radius: 26,
    displayH: 76,
    color: 0xc8e842,
    gemDropChance: 1,
    pickupDropChance: 0.56,
    chestDropChance: 0.36,
    splitCount: 4, // rilascia 4 parassiti piccoli quando esplode
    splitBlastRadius: 68,
  },
  sentinel: {
    tex: 'drone2shield',
    unshieldedTex: 'drone2',
    hp: 32,
    shieldHp: 28,
    speed: 144,
    damage: 9,
    xp: 2,
    radius: 15,
    displayH: 52,
    color: 0x4fd8ff,
    gemDropChance: 0.6,
    pickupDropChance: 0.065,
  },
  custodian: {
    tex: 'custodianHostile',
    hp: 75000,
    speed: 125,
    damage: 18,
    xp: 40,
    radius: 28,
    displayH: 64,
    color: 0xff3b4a,
    gemDropChance: 1,
    pickupDropChance: 0.5,
    chestDropChance: 1,
    isMiniBoss: true,
    isCustomBoss: true,
  },
  yanmee: {
    tex: 'yanmee',
    hp: 8,
    speed: 150,
    damage: 4,
    xp: 1,
    radius: 12,
    displayH: 38,
    color: 0x76e08c,
    gemDropChance: 0.5,
    pickupDropChance: 0.02,
    swarmCount: 6,
    weave: 0.85,
  },
  regret: {
    tex: 'regret',
    hp: 10500,
    speed: 135,
    damage: 16,
    xp: 40,
    radius: 34,
    displayH: 102,
    color: 0xffcc4d,
    gemDropChance: 1,
    pickupDropChance: 0.5,
    chestDropChance: 1,
    isMiniBoss: true,
    isCustomBoss: true,
  },
  brute: {
    tex: 'brute2',
    hp: 70,
    speed: 98,
    damage: 12,
    xp: 7,
    radius: 18,
    displayH: 60,
    color: 0x8f98c7,
    gemDropChance: 0.85,
    pickupDropChance: 0.13,
    chestDropChance: 0.02,
    faction: 'loyalist',
  },
  bruteHonorGuard: {
    tex: 'bruteHonorGuard',
    hp: 330,
    speed: 72,
    damage: 22,
    xp: 20,
    radius: 30,
    displayH: 94,
    color: 0xff6b52,
    gemDropChance: 1,
    pickupDropChance: 0.35,
    chestDropChance: 0.12,
    maxActive: 6,
    faction: 'loyalist',
  },
  hcFloodInfection: {
    tex: 'flood2',
    hp: 32,
    speed: 150,
    damage: 6,
    xp: 2,
    radius: 13,
    displayH: 34,
    color: 0xb5d65c,
    gemDropChance: 0.7,
    pickupDropChance: 0.03,
    swarmCount: 4,
    faction: 'flood',
    facesLeft: true,
  },
  floodBrute: {
    tex: 'floodBrute',
    hp: 260,
    speed: 90,
    damage: 18,
    xp: 12,
    radius: 25,
    displayH: 78,
    color: 0x9ec948,
    gemDropChance: 1,
    pickupDropChance: 0.22,
    chestDropChance: 0.06,
    maxActive: 14,
    faction: 'flood',
  },
  gravemindTendril: {
    tex: 'gravemindTendril',
    hp: 5000,
    speed: 0,
    damage: 5,
    xp: 24,
    radius: 24,
    displayH: 78,
    color: 0xa4d94e,
    gemDropChance: 1,
    pickupDropChance: 1,
    isCustomBoss: true,
  },
  tartarus: {
    tex: 'tartarus',
    hp: 56000,
    speed: 128,
    damage: 20,
    xp: 80,
    radius: 36,
    displayH: 112,
    color: 0xff7a52,
    gemDropChance: 1,
    pickupDropChance: 1,
    chestDropChance: 1,
    isMiniBoss: true,
    isCustomBoss: true,
  },
};

const PHASES: readonly PhaseConfig[] = [
  {
    // Fase 1 (0:00 - 3:00): Sbarco sull'Installazione 04 — prato/pietra Forerunner luminoso
    key: 'landing',
    startSec: 0,
    endSec: 180,
    spawnPauseMs: 0,
    transitionMs: 0,
    hudColor: '#8fd6f0',
    floor: 'haloRing',
    atmosphere: { tintColor: 0x163042, tintAlpha: 0.05, fogColor: 0x6ec8f0, fogAlpha: 0.11, particles: 'none' },
    spawning: { baseIntervalMs: 1350, minIntervalMs: 850, batchStart: 1, batchEnd: 3, waveCount: 18 },
    enemies: [
      { kind: 'grunt', startSec: 0, weightStart: 1.0, weightEnd: 0.65 },
      { kind: 'jackal', startSec: 90, weightStart: 0.25, weightEnd: 0.35 },
    ],
    events: [
      { id: 'radio_landing_005', atSec: 5, type: 'radio', speaker: 'ai', radioKey: 'landingPatrols', durationMs: 4500 },
    ],
  },
  {
    // Fase 2 (3:00 - 6:00): Resistenza — struttura Forerunner, overlay blu/viola, pulviscolo, Elite e Hunter a 4:30
    key: 'resistance',
    startSec: 180,
    endSec: 360,
    spawnPauseMs: 0,
    transitionMs: 3000,
    hudColor: '#b99cff',
    floor: 'deck',
    atmosphere: { tintColor: 0x1b2668, tintAlpha: 0.14, fogColor: 0x2c1b58, fogAlpha: 0.24, particles: 'dust' },
    spawning: { baseIntervalMs: 720, minIntervalMs: 260, batchStart: 4, batchEnd: 8, waveCount: 32 },
    enemies: [
      { kind: 'grunt', startSec: 180, weightStart: 0.36, weightEnd: 0.18 },
      { kind: 'jackal', startSec: 180, weightStart: 0.26, weightEnd: 0.22 },
      { kind: 'eliteRifle', startSec: 180, weightStart: 0.3, weightEnd: 0.35 },
      { kind: 'eliteSword', startSec: 225, weightStart: 0.12, weightEnd: 0.25 },
      { kind: 'hunter', startSec: 210, weightStart: 0.02, weightEnd: 0.04 },
    ],
    events: [
      { id: 'radio_resistance_300', atSec: 180, type: 'radio', speaker: 'ai', radioKey: 'resistanceElites', durationMs: 4500 },
      { id: 'hunter_miniboss', atSec: 270, type: 'miniBoss', kind: 'hunter' },
    ],
  },
  {
    // Fase 3 (6:00 - 8:30): Flood — struttura infestata, pausa 5s, nebbia verde/gialla, spore e orda Flood
    key: 'flood',
    startSec: 360,
    endSec: 510,
    spawnPauseMs: 5000,
    transitionMs: 3000,
    hudColor: '#c8f05a',
    floor: 'deckFlood',
    atmosphere: { tintColor: 0x3f5212, tintAlpha: 0.14, fogColor: 0x738e1a, fogAlpha: 0.44, particles: 'spores' },
    spawning: { baseIntervalMs: 420, minIntervalMs: 85, batchStart: 6, batchEnd: 12, waveCount: 40 },
    enemies: [
      { kind: 'floodInfection', startSec: 360, weightStart: 0.44, weightEnd: 0.36 },
      { kind: 'floodHuman', startSec: 360, weightStart: 0.32, weightEnd: 0.28 },
      { kind: 'floodCovenant', startSec: 375, weightStart: 0.16, weightEnd: 0.24 },
      { kind: 'floodCarrier', startSec: 390, weightStart: 0.08, weightEnd: 0.12 },
    ],
    events: [
      { id: 'radio_flood_600', atSec: 360, type: 'radio', speaker: 'alarm', radioKey: 'floodBioSignal', durationMs: 3200 },
      { id: 'custodian_arrive', atSec: 360, type: 'custodianArrive' },
    ],
  },
  {
    // Fase 4 (8:30+): Tradimento e Fuga sulla Pillar of Autumn
    key: 'betrayal',
    startSec: 510,
    endSec: Infinity,
    spawnPauseMs: 0,
    transitionMs: 3000,
    hudColor: '#ff5a4a',
    floor: 'autumn',
    atmosphere: { tintColor: 0x4a1218, tintAlpha: 0.18, fogColor: 0x7a1a22, fogAlpha: 0.38, particles: 'embers' },
    spawning: { baseIntervalMs: 999999, minIntervalMs: 999999, batchStart: 0, batchEnd: 0, waveCount: 0 },
    enemies: [],
    events: [{ id: 'betrayal_trigger', atSec: 510, type: 'betrayalTwist' }],
  },
];

export const BALANCE = {
  // -------------------------------------------------------------------- Partita
  match: {
    durationMs: 510 * 1000, // 08:30: avvio Fase 4 (Tradimento e Fuga)
  },

  // ------------------------------------------------------------------ Display
  display: {
    mobileCameraZoom: 1.35, // zoom camera su telefono (1 = desktop, >1 = più vicino/grande)
    maxDamageNumbersPerFrame: 16, // tetto ai numeri di danno creati in un frame (esplosioni su grandi orde)
    enemySeparationMargin: 96, // i nemici si separano tra loro solo entro questo margine fuori schermo (px)
  },

  // ------------------------------------------------------------------ Custode
  custodian: {
    allyArriveSec: 360, // 6:00 — arrivo come alleato
    betrayalSec: 510, // 8:30 — tradimento
    preBossPauseMs: 6000, // pausa di tensione prima dell'inizio della bossfight
    allyOrbitRadius: 92,
    allyOrbitSpeed: 2.1,
    allyRange: 440,
    allyFireIntervalMs: 720,
    allyDamage: 24,
    bossPreferredDist: 250,
    laserCooldownMs: 2300,
    laserChargeSec: 0.65,
    laserLockSec: 0.18,
    laserLength: 620,
    laserHalfWidth: 13,
    laserDamage: 18,
    summonCooldownMs: 2200,
    summonMinCount: 5,
    summonMaxCount: 8,
    maxSummonedSentinels: 26,
  },

  // ---------------------------------------- Profeta del Rimpianto (Halo 2)
  regret: {
    preferredDist: 270,
    maxDist: 620, // oltre questa distanza si teletrasporta subito vicino al giocatore
    fireCooldownMs: 2600,
    chargeSec: 0.85,
    lockSec: 0.28, // direzione bloccata: tempo per schivare
    beamCount: 3,
    beamSpreadRad: 0.34,
    beamLength: 640,
    beamHalfWidth: 13,
    beamDamage: 20,
    teleportCooldownMs: 7500,
  },

  // ------------------------------------------ Prova della Gravemind (Halo 2)
  gravemind: {
    tendrils: 5,
    tendrilRadius: 330,
    arenaRadius: 500,
    gravemindRadius: 105, // il giocatore non può entrarci
    gravemindDisplayH: 250,
    startOffset: 210, // la Gravemind appare sopra il giocatore
    firstAttackMs: 1800,
    tendrilEveryMs: 2300,
    tendrilEveryMinMs: 1450, // con quasi tutti i nodi di tentacoli distrutti
    tendrilCount: 3,
    tendrilWarnSec: 0.95,
    tendrilLength: 1500,
    tendrilHalfWidth: 15,
    tendrilDamage: 22,
    sporeEveryMs: 8000,
    sporeWarnSec: 1.4,
    sporeSpeed: 260,
    sporeGapRad: 1.35,
    sporeGapMaxOffset: 1.3,
    sporeDamage: 32,
  },

  // ----------------------------------------- Stazione Cairo · Bomba (Halo 2)
  cairoBomb: {
    spawnDist: 240,
    pickupRadius: 68,
    airlockDist: 420,
    airlockRadius: 110,
    holdMs: 1500,
    relocatePickupDist: 850,
    relocateAirlockDist: 900,
    launchDurationSec: 0.95,
  },

  // ------------------------------------------------ Scarab (Halo 2)
  scarab: {
    passes: 2,
    warnSec: 2.0,
    pauseBetweenPassesMs: 2400,
    laneHalfWidth: 86,
    travelHalfSpan: 1180,
    speed: 760,
    displayH: 190,
    bodyHalfLen: 130,
    trampleHalfLen: 145,
    trampleHalfWidth: 94,
    playerDamage: 32,
    stepShakeIntervalMs: 280,
  },

  // ------------------------------------------------ Tartarus (Halo 2)
  tartarus: {
    spawnDist: 280,
    zoneRadius: 130,
    zoneHoldMs: 1500,
    zoneMinDist: 260,
    zoneMaxDist: 340,
    zoneRelocatePlayerDist: 660,
    zoneIdleRelocateMs: 18000,
    vulnerableMs: 7000,
    staggerMs: 900,
    enrageHpRatio: 0.5,
    enrageSpeedMul: 1.15,
    attackCooldownMs: 2200,
    chargeWarnSec: 0.9,
    secondChargeWarnSec: 0.68,
    chargeDurationSec: 0.62,
    chargeSpeed: 540,
    chargeLength: 420,
    chargeHalfWidth: 40,
    chargeDamage: 24,
    chargeRecoveryMs: 750,
    slamRange: 210,
    slamWarnSec: 0.95,
    slamRadius: 175,
    slamDamage: 28,
    slamRecoveryMs: 650,
  },

  // ------------------------------------------ Guerra tra fazioni (Halo 2)
  factions: {
    maxAllies: 6,
    reinforceMs: 6000,
    allyHp: 750,
    allySpeed: 210,
    allyDamage: 38,
    allyAttackMs: 600,
    allyDisplayH: 54,
    patrolRadius: 130,
    leashRadius: 460, // oltre questa distanza i ribelli tornano dal giocatore
    allySightRadius: 340,
    tickMs: 250,
    activeRadius: 800,
    contactMargin: 26,
    allyDamageTakenMul: 0.5,
    factionDamageMul: 2.2,
    victoryDelayMs: 3500, // attesa tra la fine della missione e la schermata finale
  },

  // ------------------------------------------------------- Fuga ed Estrazione
  escape: {
    durationMs: 45 * 1000, // 45s countdown
    extractDistance: 2400, // distance from player to extraction circle (px)
    extractRadius: 115, // glowing green extraction circle radius (px)
    holdDurationMs: 2000, // stay inside for 2s to extract
    spawnIntervalMs: 130, // super dense spawn interval during escape (ms)
    spawnBatch: 6, // enemies per spawn tick
    initialBurst: 18, // immediate Flood + Sentinel burst on escape start
    enemies: [
      { kind: 'floodInfection' as EnemyTypeKey, weight: 0.34 },
      { kind: 'floodHuman' as EnemyTypeKey, weight: 0.24 },
      { kind: 'floodCovenant' as EnemyTypeKey, weight: 0.16 },
      { kind: 'floodCarrier' as EnemyTypeKey, weight: 0.1 },
      { kind: 'sentinel' as EnemyTypeKey, weight: 0.16 },
    ],
  },

  // -------------------------------------------------------------------- Audio
  audio: {
    sfxMasterVolume: 0.38,
    musicVolume: 0.2,
    musicFadeInSec: 0.45,
    musicFadeOutSec: 0.55,
    musicDuckVolumeMul: 0.35,
    musicDuckFilterHz: 650,
    musicNormalFilterHz: 20000,
    // Per ogni brano si usa il primo file trovato: 'home' nel menu, gli altri in missione (`musicTrack` della campagna)
    musicTracks: {
      home: ['assets/music/home_theme.mp3'] as readonly string[],
      battle: [
        'assets/music/theme.mp3',
        'assets/music/theme.ogg',
        'assets/music/theme.wav',
        'assets/music/bgm.mp3',
        'assets/music/bgm.ogg',
        'assets/music/bgm.wav',
      ] as readonly string[],
      halo2: ['assets/music/halo2_theme.mp3'] as readonly string[],
    },
    // Secondi di sfumatura in coda ai brani che finiscono di netto, così il loop non stacca (0 = brano intero com'è).
    // Con la sfumatura si salta anche l'eventuale silenzio finale del file
    musicEndFadeSec: { home: 0, battle: 0, halo2: 5 },
    // Volume del singolo brano, moltiplicato per `musicVolume`
    musicTrackVolumeMul: { home: 1, battle: 1, halo2: 2.6 },
  },

  // ------------------------------------------------------------------ Giocatore
  player: {
    maxHp: 100, // salute iniziale massima
    maxShield: 100, // scudo energetico iniziale massimo
    shieldRegen: 60, // punti scudo ricaricati al secondo
    shieldDelayMs: 2300, // ms senza subire danni prima della ricarica scudo
    touchCooldownMs: 850, // ms minimi tra due colpi subiti dallo stesso nemico
    speed: 240, // velocità movimento (px/s)
    accelRate: 14, // morbidezza accelerazione (più basso = più morbido)
    decelRate: 12, // morbidezza frenata al rilascio dei tasti
    cameraLerp: 0.14, // morbidezza inseguimento camera (0..1)
    fireRate: 2.95, // rateo di fuoco iniziale del fucile MA5 (colpi/s)
    damageMul: 1, // moltiplicatore globale danno iniziale
    projectiles: 1, // proiettili iniziali per raffica del fucile MA5
    magnet: 110, // raggio iniziale raccolta gemme XP (px)
    areaMul: 1, // moltiplicatore globale raggio d'area iniziale
    critChance: 0.05, // probabilità critico base (5%)
    critMul: 1.6, // moltiplicatore danno critico base
    cooldownMul: 1, // moltiplicatore cooldown globale iniziale
    minCooldownMul: 0.45, // limite inferiore di sicurezza per cooldown
    armorFlat: 0, // riduzione danno piatta iniziale
    armorPct: 0, // riduzione danno percentuale iniziale
    durationMul: 1, // moltiplicatore durata effetti/torrette/proiettili iniziale
    hitboxRadius: 15, // raggio hitbox circolare del giocatore (px)
    displayHeight: 60, // altezza visiva dello sprite del giocatore (px)
  },

  // --------------------------------------------------------------------- Nemici
  enemies: {
    maxActive: 450, // numero massimo di nemici attivi (pesa sul frame rate mobile; i mini-boss lo ignorano)
    spawnRadius: 790, // distanza media di spawn fuori dallo schermo (px)
    despawnRadius: 1500, // distanza oltre la quale nemici/casse vengono riposizionati (px)
    hpScaleSeconds: 225, // secondi per raddoppiare gli HP base: hp * (1 + t / hpScaleSeconds)
    speedScaleSeconds: 600, // denominatore scaling velocità nel tempo
    speedScaleMaxBonus: 0.28, // bonus massimo velocità (+28%)
    damageScaleSeconds: 600, // secondi per raddoppiare il danno da contatto
    types: ENEMY_TYPES,
  },

  // --------------------------------------------------------------------- Fasi
  phases: PHASES,

  // ---------------------------------------------------------------------- Spawn
  spawning: {
    initialDelayMs: 600, // attesa prima del primo spawn
    waveIntervalMs: 60000, // intervallo tra le ondate circolari (ms)
    waveRingRadius: 720, // raggio dell'anello dell'ondata attorno al player (px)
  },

  // ------------------------------------------------------------------------- XP
  xp: {
    base: 5, // XP richiesta per il primo passaggio di livello
    perLevelLinear: 6, // crescita lineare per livello
    exponent: 1.6, // esponente crescita: base + (l - 1) * perLevelLinear + (l - 1)^exponent
  },

  // ------------------------------------------------------------ Casse e Pickup
  drops: {
    maxCrates: 7, // massimo casse distruttibili sulla mappa
    initialCrates: 1, // casse spawnate vicino al player all'inizio
    crateSpawnIntervalMs: 14500, // intervallo spawn casse (ms)
    crateOpenRadius: 32, // distanza di apertura cassa camminandoci sopra (px)
    cratePickupChance: 0.6, // probabilità pickup all'apertura (altrimenti gemme XP)
    crateFallbackGems: 2, // gemme XP droppate se la cassa non rilascia un pickup
    maxChests: 4, // massimo casse rifornimenti dorate attive sulla mappa
    maxActivePickups: 12, // massimo pickup (cure/scudi/magneti) contemporaneamente a terra
    enemyPickupMinIntervalMs: 1900, // intervallo minimo (ms) tra due pickup droppati dai nemici
    xpMagnetCooldownMs: 30000, // attesa minima (ms) tra due drop di Magnete XP
    lateGameDropScaleStartSec: 180, // secondo oltre il quale la % di drop dei nemici inizia a ridursi
    lateGameDropMinMul: 0.55, // moltiplicatore minimo della % drop nemici a partita avanzata
    pickupMagnetRadius: 75, // distanza di attrazione magnetica dei pickup (px)
    medkitHealRatio: 0.45, // cura Bio-Gel (% di maxHp)
    pickupWeights: { medkit: 0.72, shieldCell: 0.22, xpMagnet: 0.06 }, // pesi pickup quando HP >= 60%
    pickupWeightsInjured: { medkit: 0.85, shieldCell: 0.11, xpMagnet: 0.04 }, // pesi pickup quando HP < 60%
    chestEvolutionHealRatio: 0.2, // cura extra quando una cassa attiva un'evoluzione (% maxHp)
    chestFallbackHealRatio: 0.35, // cura quando non ci sono evoluzioni né upgrade (% maxHp)
    chestFallbackXpRatio: 0.5, // bonus XP quando non ci sono evoluzioni né upgrade (% xpToNext)
  },

  // -------------------------------------------------------- Slot e Potenziamenti
  upgrades: {
    maxWeaponSlots: 6, // massimo armi attive nell'inventario
    maxPassiveSlots: 6, // massimo passivi nell'inventario
    baseRerolls: 3, // risorteggi del Level Up gratis a ogni partita
    maxLevels: {
      ma5: 5,
      shotgun: 5,
      sniper: 5,
      grenade: 5,
      blade: 5,
      needler: 5,
      spartanLaser: 5,
      rocket: 5,
      hammer: 5,
      drone: 5,
      turret: 5,
      powerDrain: 5,
      fireRate: 5,
      damage: 5,
      speed: 5,
      shield: 5,
      health: 5,
      magnet: 4,
      multishot: 4,
      area: 5,
      crit: 5,
      cooldown: 5,
      armor: 5,
      duration: 5,
    },
    evolutionRequirements: {
      weaponLevel: 5, // livello arma richiesto per l'evoluzione
      passiveLevel: 1, // livello minimo del passivo abbinato richiesto
    },
    perLevelBonus: {
      ma5DamageAdd: 0.12, // +12% danno per livello MA5
      ma5FireRateMul: 1.1, // +10% rateo per livello MA5
      fireRateMul: 1.2, // +20% rateo (Caricatore Rapido)
      damageAdd: 0.25, // +25% danno (Munizioni AP)
      speedMul: 1.12, // +12% velocità (Servomotori Mjolnir)
      shieldMaxAdd: 25, // +25 scudo massimo (Scudo Potenziato)
      shieldRegenMul: 1.2, // +20% velocità ricarica scudo
      healthMaxAdd: 20, // +20 salute massima (Placche Rinforzate)
      magnetMul: 1.2, // +20% raggio raccolta XP
      multishotAdd: 1, // +1 proiettile (Raffica Multipla)
      areaMul: 1.18, // +18% raggio d'area (Amplificatore d'Area)
      critChanceAdd: 0.07, // +7% probabilità critico (Visore VISR Tattico)
      critMulAdd: 0.2, // +0.2x moltiplicatore danno critico
      cooldownStepMul: 0.91, // -9% cooldown moltiplicativo (Condensatore Forerunner)
      armorFlatAdd: 1.5, // +1.5 armatura piatta (Corazza in Titanio-A)
      armorPctAdd: 0.05, // +5% riduzione danno percentuale
      durationMul: 1.18, // +18% durata effetti/torrette/proiettili (Nucleo a Fusione MJOLNIR)
      medkitHealFlat: 50, // HP ripristinati dal Kit Medico del Level Up
    },
  },

  // ------------------------------------------------ Potenziamenti permanenti
  metaUpgrades: {
    costs: [50, 100, 175, 275, 400], // crediti per i livelli 1..5
    perLevel: {
      health: 5, // +5 salute massima
      shield: 5, // +5 scudo massimo
      damage: 0.04, // +4% danno
      speed: 0.02, // +2% velocità
      magnet: 0.08, // +8% raggio raccolta XP
      xp: 0.04, // +4% esperienza
      reroll: 1, // +1 risorteggio a partita
    },
  },

  // ------------------------------------------------------- Set di Archetipo
  archetypes: {
    kinetic: {
      tier1CritAdd: 0.1, // +10% critico globale (2/3)
      tier1CadenceMul: 1.15, // +15% cadenza armi Cinetiche (2/3)
      tier2SplinterRadius: 78, // raggio micro-scoppio Schegge Critiche (3/3)
      tier2SplinterDmgMul: 0.35, // danno schegge critiche rispetto al colpo critico (3/3)
    },
    plasma: {
      tier1ShieldDmgMul: 1.3, // +30% danno agli scudi nemici con armi Plasma (2/3)
      tier1AreaMul: 1.15, // +15% raggio d'area armi Plasma (2/3)
      tier2VulnerableMul: 1.2, // +20% danno subito dai nemici Vulnerabili (3/3)
      tier2VulnerableMs: 3000, // durata stato Vulnerabile (ms, scala con duration)
    },
    heavy: {
      tier1DamageMul: 1.18, // +18% danno armi Pesanti (2/3)
      tier1KnockbackMul: 1.3, // +30% forza di knockback (2/3)
      tier2KillCdrMs: 100, // riduzione cooldown residuo armi Pesanti per kill (3/3)
      tier2KillCdrMinGapMs: 250, // rate-limit di sicurezza per evitare azzeramenti istantanei
    },
    tech: {
      tier1DurationMul: 1.2, // +20% durata torrette/droni/EMP (2/3)
      tier1RangeMul: 1.2, // +20% portata torrette/droni/EMP (2/3)
      tier2ShieldRegenMul: 1.15, // +15% rigenerazione scudo (3/3)
      tier2GlobalCdrMul: 0.9, // -10% cooldown globale aggiuntivo (3/3)
    },
  },

  // ---------------------------------------------------------------------- Armi
  weapons: {
    ma5: {
      bulletDamage: 10, // danno base per proiettile
      bulletSpeed: 760, // velocità proiettile base (px/s)
      bulletLifeMs: 800, // durata massima proiettile (ms)
      fireRange: 560, // raggio d'aggancio nemici (px)
      evolvedFireRateMul: 1.15, // bonus rateo evoluzione Minigun al Plasma
      evolvedProjectilesAdd: 0, // proiettili extra evoluzione
      evolvedDamageAdd: 0, // bonus danno globale evoluzione
      evolvedBulletSpeed: 920, // velocità proiettile perforante al plasma (px/s)
      evolvedBulletLifeMs: 950, // durata proiettile al plasma (ms)
      evolvedBulletDamageMul: 0.85, // moltiplicatore danno del singolo colpo al plasma
      evolvedPierce: 2, // numero bersagli perforati da ogni colpo al plasma
    },
    grenade: {
      range: 430, // raggio di lancio (px)
      flightMs: 520, // durata del volo parabolico (ms)
      cooldownBaseMs: 2600,
      cooldownPerLvlMs: 250,
      cooldownMinMs: 900,
      doubleThrowLevel: 4, // livello da cui lancia 2 granate alla volta
      radiusBase: 70,
      radiusPerLvl: 10,
      damageBase: 24,
      damagePerLvl: 8,
      evolvedThrowCount: 1, // bombe gravitazionali per lancio (evita doppia bomba da evoluta)
      evolvedCooldownBaseMs: 3600,
      evolvedCooldownPerLvlMs: 120,
      evolvedCooldownMinMs: 2600,
      gravityDurationSec: 0.7, // durata della singolarità gravitazionale (s)
      gravityPullRadiusMul: 1.2, // moltiplicatore raggio d'attrazione
      gravityExplodeRadiusMul: 0.95, // moltiplicatore raggio esplosione finale
      gravityDamageMul: 1.05, // moltiplicatore danno finale
      gravityPullSpeed: 125, // forza d'attrazione base verso il centro (px/s)
    },
    blade: {
      radiusBase: 85,
      radiusPerLvl: 4,
      speedBase: 3.2, // velocità rotazione (rad/s)
      speedPerLvl: 0.25,
      damageBase: 14,
      damagePerLvl: 5,
      hitCooldownMs: 300, // ms tra due colpi della stessa lama sul medesimo nemico
      hitRadius: 28,
      evolvedCount: 5, // numero lame Anello Supernova
      evolvedRadius: 102,
      evolvedSpeed: 3.9,
      evolvedDamageMul: 1.0,
      supernovaTickMs: 480, // intervallo tick danno continuo dell'anello (ms)
      supernovaRingDamageMul: 0.2, // danno tick dell'anello rispetto alla lama
    },
    needler: {
      range: 520,
      cooldownBaseMs: 2100,
      cooldownPerLvlMs: 180,
      cooldownMinMs: 1150,
      speed: 420,
      homingSpeed: 440,
      turnRate: 6.8, // velocità di sterzata verso il bersaglio (rad/s)
      lifeSec: 1.5,
      damageBase: 9,
      damagePerLvl: 3.5,
      stacksToExplode: 4, // accumuli per innescare Supercombinazione
      supercombineRadius: 68,
      supercombineDamageMul: 3.2,
      evolvedCooldownMs: 1550,
      evolvedCount: 5, // aghi per salva (Tempesta di Aghi)
      evolvedSpeed: 460,
      evolvedHomingSpeed: 480,
      evolvedTurnRate: 8.0,
      evolvedDamageMul: 0.9,
      evolvedStacksToExplode: 3,
      evolvedSupercombineRadius: 68,
      evolvedSupercombineDamageMul: 2.0,
    },
    spartanLaser: {
      range: 600,
      beamLength: 720,
      chargeSec: 0.35, // tempo di carica del puntatore laser (s)
      cooldownBaseMs: 4200,
      cooldownPerLvlMs: 320,
      cooldownMinMs: 2500,
      halfWidthBase: 12,
      halfWidthPerLvl: 2,
      damageBase: 42,
      damagePerLvl: 16,
      doubleBeamLevel: 5, // livello da cui spara 2 raggi simultanei
      evolvedChargeSec: 0.3,
      evolvedCooldownMs: 3400,
      evolvedHalfWidth: 16,
      evolvedDamageMul: 1.1,
      evolvedSpreadRad: 0.16, // apertura angolare del triplo raggio evoluto
    },
    drone: {
      orbitRadius: 68,
      orbitSpeed: 1.9, // rad/s
      range: 320,
      cooldownBaseMs: 920,
      cooldownPerLvlMs: 80,
      cooldownMinMs: 520,
      damageBase: 14,
      damagePerLvl: 5,
      evolvedCount: 4, // droni dello Sciame Sentinella
      evolvedOrbitSpeed: 2.3,
      evolvedRange: 350,
      evolvedCooldownMs: 700,
      evolvedDamageMul: 0.95,
      evolvedChainTargets: 1, // bersagli extra colpiti dal fulmine a catena
      evolvedChainRange: 105, // raggio di rimbalzo della catena (px)
      evolvedChainDamageMul: 0.4, // danno dei rimbalzi rispetto al colpo iniziale
      evolvedShieldRegenPerSec: 0.45, // rigenerazione passiva scudo/s da evoluto
    },
    shotgun: {
      range: 295,
      cooldownBaseMs: 1650,
      cooldownPerLvlMs: 130,
      cooldownMinMs: 920,
      pelletsBase: 4,
      pelletsPerLvl: 0.75,
      spreadRad: 0.56,
      speed: 690,
      lifeSec: 0.42,
      damageBase: 10,
      damagePerLvl: 3.5,
      knockback: 95,
      evolvedCooldownMs: 980,
      evolvedPellets: 7,
      evolvedDamageMul: 1.05,
      evolvedBounces: 2,
      evolvedBounceRange: 190,
      evolvedSpeedBoostMul: 1.18,
      evolvedSpeedBoostMs: 900,
    },
    sniper: {
      range: 640,
      beamLength: 820,
      cooldownBaseMs: 2550,
      cooldownPerLvlMs: 180,
      cooldownMinMs: 1500,
      halfWidth: 9,
      damageBase: 36,
      damagePerLvl: 14,
      bonusCritChance: 0.25,
      evolvedCooldownMs: 1650,
      evolvedHalfWidth: 13,
      evolvedDamageMul: 1.15,
      evolvedSpreadRad: 0.06,
      evolvedKillBlastRadius: 72,
      evolvedKillBlastDmgMul: 0.45,
    },
    rocket: {
      range: 540,
      cooldownBaseMs: 3200,
      cooldownPerLvlMs: 240,
      cooldownMinMs: 1900,
      speed: 460,
      lifeSec: 1.7,
      blastRadiusBase: 88,
      blastRadiusPerLvl: 11,
      damageBase: 34,
      damagePerLvl: 12,
      knockback: 115,
      evolvedCooldownMs: 2250,
      evolvedCount: 4,
      evolvedSpeed: 520,
      evolvedTurnRate: 5.5,
      evolvedBlastRadius: 74,
      evolvedDamageMul: 0.62,
    },
    hammer: {
      triggerRange: 145,
      cooldownBaseMs: 2450,
      cooldownPerLvlMs: 190,
      cooldownMinMs: 1350,
      radiusBase: 128,
      radiusPerLvl: 12,
      damageBase: 28,
      damagePerLvl: 10,
      armorBonusPerFlat: 3.5,
      knockback: 165,
      evolvedCooldownMs: 1550,
      evolvedRadiusMul: 1.18,
      evolvedEchoDelayMs: 280,
      evolvedEchoRadiusMul: 1.32,
      evolvedEchoDamageMul: 0.65,
      evolvedSlowFactor: 0.55,
      evolvedSlowMs: 2200,
    },
    turret: {
      deployCooldownBaseMs: 7500,
      deployCooldownPerLvlMs: 550,
      deployCooldownMinMs: 4800,
      durationSec: 10,
      maxActiveBase: 1,
      maxActiveLvl4: 2,
      range: 360,
      fireIntervalBaseMs: 420,
      fireIntervalPerLvlMs: 35,
      fireIntervalMinMs: 220,
      damageBase: 10,
      damagePerLvl: 3.5,
      bulletSpeed: 740,
      bulletLifeSec: 0.75,
      evolvedMaxActive: 3,
      evolvedDurationSec: 14,
      evolvedRange: 440,
      evolvedFireIntervalMs: 240,
      evolvedDamageMul: 1.25,
      evolvedPierce: 2,
    },
    powerDrain: {
      cooldownBaseMs: 2900,
      cooldownPerLvlMs: 220,
      cooldownMinMs: 1650,
      radiusBase: 142,
      radiusPerLvl: 14,
      damageBase: 15,
      damagePerLvl: 6,
      shieldDmgMul: 2.0,
      slowFactor: 0.65,
      slowMs: 2000,
      evolvedCooldownMs: 1800,
      evolvedRadiusMul: 1.2,
      evolvedDamageMul: 1.15,
      evolvedArcTargets: 3,
      evolvedArcRange: 145,
      evolvedArcDmgMul: 0.6,
      evolvedHealRatio: 0.025,
      evolvedHealMaxFlat: 5,
    },
  },
} as const;
