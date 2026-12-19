/**
 * Configurazione centralizzata di tutti i parametri di bilanciamento del gioco.
 * Modifica i valori qui sotto per tarare difficoltà, drop, curva XP, armi ed evoluzioni
 * senza dover cercare nei singoli file sorgente.
 */
export const BALANCE = {
  // -------------------------------------------------------------------- Partita
  match: {
    durationMs: 12 * 60 * 1000, // durata partita prima della bossfight finale (12:00)
  },

  // ------------------------------------------------------------------ Giocatore
  player: {
    maxHp: 100, // salute iniziale massima
    maxShield: 100, // scudo energetico iniziale massimo
    shieldRegen: 45, // punti scudo ricaricati al secondo
    shieldDelayMs: 3000, // ms senza subire danni prima della ricarica scudo
    touchCooldownMs: 850, // ms minimi tra due colpi subiti dallo stesso nemico
    speed: 230, // velocità movimento (px/s)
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
    maxActive: 520, // numero massimo di nemici attivi contemporaneamente
    spawnRadius: 790, // distanza media di spawn fuori dallo schermo (px)
    despawnRadius: 1500, // distanza oltre la quale nemici/casse vengono riposizionati (px)
    hpScaleSeconds: 140, // secondi per raddoppiare gli HP base: hp * (1 + t / hpScaleSeconds)
    speedScaleSeconds: 600, // denominatore scaling velocità nel tempo
    speedScaleMaxBonus: 0.35, // bonus massimo velocità (+35%)
    damageScaleSeconds: 420, // secondi per raddoppiare il danno da contatto
    types: {
      grunt: {
        hp: 14,
        speed: 110,
        damage: 6,
        xp: 1,
        radius: 13,
        displayH: 40,
        color: 0x76ff3b,
        gemDropChance: 0.7, // probabilità drop gemma XP
        pickupDropChance: 0.007, // probabilità drop pickup
      },
      elite: {
        hp: 42,
        speed: 95,
        damage: 11,
        xp: 3,
        radius: 17,
        displayH: 56,
        color: 0xb85cff,
        gemDropChance: 0.75,
        pickupDropChance: 0.025,
      },
      brute: {
        hp: 95,
        speed: 58,
        damage: 18,
        xp: 6,
        radius: 26,
        displayH: 78,
        color: 0xff6a3d,
        gemDropChance: 0.9,
        pickupDropChance: 0.06,
        chestDropChance: 0.28, // probabilità drop Cassa Rifornimenti (28%)
      },
    },
  },

  // ---------------------------------------------------------------------- Spawn
  spawning: {
    initialDelayMs: 600, // attesa prima del primo spawn
    baseIntervalMs: 1100, // intervallo iniziale tra spawn continui (ms)
    minIntervalMs: 140, // intervallo minimo a partita avanzata (ms)
    intervalDecayPerSec: 3.5, // riduzione intervallo base per ogni secondo trascorso (ms)
    batchGrowthSeconds: 50, // ogni quanti secondi aumenta di +1 il lotto base di nemici
    rampStartSec: 120, // secondo oltre il quale l'escalation di numero e frequenza accelera
    rampIntervalBonusDecay: 1.5, // riduzione extra intervallo (ms/s) dopo rampStartSec
    rampExtraBatchEverySec: 65, // ogni quanti secondi dopo rampStartSec aggiunge +1 nemico extra al lotto
    maxBatchSize: 16, // limite massimo di nemici per singolo tick di spawn
    bruteStartSec: 90, // secondo di ingresso dei Brute nello spawn continuo
    eliteStartSec: 45, // secondo di ingresso degli Elite nello spawn continuo
    bruteMaxChance: 0.28, // probabilità massima Brute a partita avanzata
    eliteMaxChance: 0.4, // probabilità massima Elite a partita avanzata
    waveIntervalMs: 60000, // intervallo tra le ondate circolari (ms)
    waveBaseCount: 16, // numero base nemici nella prima ondata
    waveCountPerMinute: 7, // nemici extra per ogni minuto di gioco
    waveMaxCount: 95, // limite massimo nemici per singola ondata circolare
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
    crateSpawnIntervalMs: 22000, // intervallo spawn casse (ms)
    crateOpenRadius: 32, // distanza di apertura cassa camminandoci sopra (px)
    cratePickupChance: 0.16, // probabilità pickup all'apertura (altrimenti gemme XP)
    crateFallbackGems: 2, // gemme XP droppate se la cassa non rilascia un pickup
    maxChests: 3, // massimo casse rifornimenti dorate attive sulla mappa
    pickupMagnetRadius: 75, // distanza di attrazione magnetica dei pickup (px)
    medkitHealRatio: 0.25, // cura Bio-Gel (% di maxHp)
    pickupWeights: { medkit: 0.2, shieldCell: 0.65, xpMagnet: 0.15 }, // pesi pickup quando HP >= 60%
    pickupWeightsInjured: { medkit: 0.3, shieldCell: 0.58, xpMagnet: 0.12 }, // pesi pickup quando HP < 60%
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
      magnetMul: 1.4, // +40% raggio raccolta XP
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
      evolvedFireRateMul: 1.25, // bonus rateo evoluzione Minigun al Plasma
      evolvedProjectilesAdd: 0, // proiettili extra evoluzione
      evolvedDamageAdd: 0, // bonus danno globale evoluzione
      evolvedBulletSpeed: 920, // velocità proiettile perforante al plasma (px/s)
      evolvedBulletLifeMs: 950, // durata proiettile al plasma (ms)
      evolvedBulletDamageMul: 0.95, // moltiplicatore danno del singolo colpo al plasma
      evolvedPierce: 3, // numero bersagli perforati da ogni colpo al plasma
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
      evolvedCooldownBaseMs: 2500,
      evolvedCooldownPerLvlMs: 200,
      evolvedCooldownMinMs: 1250,
      gravityDurationSec: 0.85, // durata della singolarità gravitazionale (s)
      gravityPullRadiusMul: 1.4, // moltiplicatore raggio d'attrazione
      gravityExplodeRadiusMul: 1.08, // moltiplicatore raggio esplosione finale
      gravityDamageMul: 1.25, // moltiplicatore danno finale
      gravityPullSpeed: 155, // forza d'attrazione base verso il centro (px/s)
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
      evolvedRadius: 110,
      evolvedSpeed: 4.3,
      evolvedDamageMul: 1.12,
      supernovaTickMs: 380, // intervallo tick danno continuo dell'anello (ms)
      supernovaRingDamageMul: 0.28, // danno tick dell'anello rispetto alla lama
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
      evolvedCooldownMs: 1300,
      evolvedCount: 6, // aghi per salva (Tempesta di Aghi)
      evolvedSpeed: 460,
      evolvedHomingSpeed: 480,
      evolvedTurnRate: 8.0,
      evolvedDamageMul: 1.0,
      evolvedStacksToExplode: 3,
      evolvedSupercombineRadius: 78,
      evolvedSupercombineDamageMul: 2.4,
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
      evolvedCooldownMs: 2900,
      evolvedHalfWidth: 19,
      evolvedDamageMul: 1.25,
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
      evolvedCooldownMs: 580,
      evolvedDamageMul: 1.08,
      evolvedChainTargets: 1, // bersagli extra colpiti dal fulmine a catena
      evolvedChainRange: 105, // raggio di rimbalzo della catena (px)
      evolvedChainDamageMul: 0.5, // danno dei rimbalzi rispetto al colpo iniziale
      evolvedShieldRegenPerSec: 0.7, // rigenerazione passiva scudo/s da evoluto
    },
  },
} as const;
