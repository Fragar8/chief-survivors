/**
 * Configurazione centralizzata di tutti i parametri di bilanciamento del gioco.
 * Modifica i valori qui sotto per tarare difficoltà, drop, curva XP, armi ed evoluzioni
 * senza dover cercare nei singoli file sorgente.
 */
export const BALANCE = {
  // -------------------------------------------------------------------- Partita
  match: {
    durationMs: 8 * 60 * 1000, // durata partita prima della bossfight finale (08:00)
  },

  // ------------------------------------------------------------------ Display
  display: {
    mobileCameraZoom: 1.35, // zoom camera su telefono (1 = desktop, >1 = più vicino/grande)
  },

  // ------------------------------------------------------------------ Giocatore
  player: {
    maxHp: 100, // salute iniziale massima
    maxShield: 100, // scudo energetico iniziale massimo
    shieldRegen: 50, // punti scudo ricaricati al secondo
    shieldDelayMs: 2700, // ms senza subire danni prima della ricarica scudo
    touchCooldownMs: 850, // ms minimi tra due colpi subiti dallo stesso nemico
    speed: 240, // velocità movimento (px/s)
    accelRate: 14, // morbidezza accelerazione (più basso = più morbido)
    decelRate: 12, // morbidezza frenata al rilascio dei tasti
    cameraLerp: 0.14, // morbidezza inseguimento camera (0..1)
    fireRate: 2.7, // rateo di fuoco iniziale del fucile MA5 (colpi/s)
    damageMul: 1, // moltiplicatore globale danno iniziale
    projectiles: 1, // proiettili iniziali per raffica del fucile MA5
    magnet: 110, // raggio iniziale raccolta gemme XP (px)
    areaMul: 1, // moltiplicatore globale raggio d'area iniziale
    hitboxRadius: 15, // raggio hitbox circolare del giocatore (px)
    displayHeight: 60, // altezza visiva dello sprite del giocatore (px)
  },

  // --------------------------------------------------------------------- Nemici
  enemies: {
    maxActive: 680, // numero massimo di nemici attivi contemporaneamente
    spawnRadius: 790, // distanza media di spawn fuori dallo schermo (px)
    despawnRadius: 1500, // distanza oltre la quale nemici/casse vengono riposizionati (px)
    hpScaleSeconds: 180, // secondi per raddoppiare gli HP base: hp * (1 + t / hpScaleSeconds)
    speedScaleSeconds: 600, // denominatore scaling velocità nel tempo
    speedScaleMaxBonus: 0.28, // bonus massimo velocità (+28%)
    damageScaleSeconds: 480, // secondi per raddoppiare il danno da contatto
    types: {
      grunt: {
        hp: 11,
        speed: 110,
        damage: 5,
        xp: 1,
        radius: 13,
        displayH: 40,
        color: 0x76ff3b,
        gemDropChance: 0.7, // probabilità drop gemma XP
        pickupDropChance: 0.018, // probabilità drop pickup
      },
      elite: {
        hp: 33,
        speed: 95,
        damage: 9,
        xp: 3,
        radius: 17,
        displayH: 56,
        color: 0xb85cff,
        gemDropChance: 0.75,
        pickupDropChance: 0.06,
      },
      brute: {
        hp: 75,
        speed: 58,
        damage: 15,
        xp: 6,
        radius: 26,
        displayH: 78,
        color: 0xff6a3d,
        gemDropChance: 1, // drop gemma XP garantito (valore più alto: 6 XP)
        pickupDropChance: 0.13,
        chestDropChance: 0.18, // probabilità drop Cassa Rifornimenti (18%)
      },
      superBrute: {
        hp: 190,
        speed: 64,
        damage: 24,
        xp: 12,
        radius: 32,
        displayH: 96,
        color: 0xff2e3d,
        gemDropChance: 1, // drop gemma XP garantito (12 XP)
        pickupDropChance: 0.2,
        chestDropChance: 0.32, // probabilità drop Cassa Rifornimenti (32%)
      },
    },
  },

  // ---------------------------------------------------------------------- Spawn
  spawning: {
    initialDelayMs: 600, // attesa prima del primo spawn
    baseIntervalMs: 1350, // intervallo iniziale tra spawn continui (ms)
    minIntervalMs: 95, // intervallo minimo a partita avanzata (ms)
    intervalDecayPerSec: 2.5, // riduzione intervallo base per ogni secondo trascorso (ms)
    batchGrowthSeconds: 60, // +1 nemico base ogni 60s
    rampStartSec: 180, // prima accelerazione da 3:00
    rampIntervalBonusDecay: 4.5, // calo extra intervallo (ms/s) dopo rampStartSec
    rampExtraBatchEverySec: 30, // +1 nemico extra ogni 30s dopo rampStartSec
    surgeStartSec: 300, // seconda ondata di escalation da 5:00 in poi
    surgeExtraBatchEverySec: 30, // +1 nemico extra ulteriore ogni 30s dopo surgeStartSec
    maxBatchSize: 26, // limite massimo nemici per singolo tick
    bruteStartSec: 90, // secondo di ingresso dei Brute nello spawn continuo
    eliteStartSec: 45, // secondo di ingresso degli Elite nello spawn continuo
    superBruteStartSec: 210, // secondo di ingresso dei Super Brute nello spawn continuo (3:30)
    superBruteMaxChance: 0.14, // probabilità massima Super Brute a partita avanzata
    bruteMaxChance: 0.34, // probabilità massima Brute a partita avanzata
    eliteMaxChance: 0.45, // probabilità massima Elite a partita avanzata
    waveIntervalMs: 60000, // intervallo tra le ondate circolari (ms)
    waveBaseCount: 14, // numero base nemici nella prima ondata
    waveCountPerMinute: 8, // nemici extra per ogni minuto di gioco
    waveMaxCount: 115, // limite massimo nemici per singola ondata circolare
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
    maxCrates: 6, // massimo casse distruttibili sulla mappa
    initialCrates: 1, // casse spawnate vicino al player all'inizio
    crateSpawnIntervalMs: 17000, // intervallo spawn casse (ms)
    crateOpenRadius: 32, // distanza di apertura cassa camminandoci sopra (px)
    cratePickupChance: 0.26, // probabilità pickup all'apertura (altrimenti gemme XP)
    crateFallbackGems: 2, // gemme XP droppate se la cassa non rilascia un pickup
    maxChests: 3, // massimo casse rifornimenti dorate attive sulla mappa
    maxActivePickups: 6, // massimo pickup (cure/scudi/magneti) contemporaneamente a terra
    enemyPickupMinIntervalMs: 4800, // intervallo minimo (ms) tra due pickup droppati dai nemici
    xpMagnetCooldownMs: 30000, // attesa minima (ms) tra due drop di Magnete XP
    lateGameDropScaleStartSec: 180, // secondo oltre il quale la % di drop dei nemici inizia a ridursi
    lateGameDropMinMul: 0.25, // moltiplicatore minimo della % drop nemici a partita avanzata
    pickupMagnetRadius: 75, // distanza di attrazione magnetica dei pickup (px)
    medkitHealRatio: 0.3, // cura Bio-Gel (% di maxHp)
    pickupWeights: { medkit: 0.52, shieldCell: 0.41, xpMagnet: 0.07 }, // pesi pickup quando HP >= 60%
    pickupWeightsInjured: { medkit: 0.7, shieldCell: 0.25, xpMagnet: 0.05 }, // pesi pickup quando HP < 60%
    chestEvolutionHealRatio: 0.2, // cura extra quando una cassa attiva un'evoluzione (% maxHp)
    chestFallbackHealRatio: 0.35, // cura quando non ci sono evoluzioni né upgrade (% maxHp)
    chestFallbackXpRatio: 0.5, // bonus XP quando non ci sono evoluzioni né upgrade (% xpToNext)
  },

  // -------------------------------------------------------- Slot e Potenziamenti
  upgrades: {
    maxWeaponSlots: 6, // massimo armi attive nell'inventario
    maxPassiveSlots: 6, // massimo passivi nell'inventario
    maxLevels: {
      ma5: 5,
      grenade: 5,
      blade: 5,
      needler: 5,
      spartanLaser: 5,
      drone: 5,
      fireRate: 5,
      damage: 5,
      speed: 5,
      shield: 5,
      health: 5,
      magnet: 4,
      multishot: 4,
      area: 5,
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
      medkitHealFlat: 50, // HP ripristinati dal Kit Medico del Level Up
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
  },
} as const;
