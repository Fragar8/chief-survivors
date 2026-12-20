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
    rotateHint: string;
    fullscreen: string;
    exitFullscreen: string;
    autoMedkitOn: string;
  };
  messages: {
    survive: string;
    waveElite: string;
    waveSuperBrute: string;
    waveIncoming: string;
    chestEvo: (name: string) => string;
    chestUpgrade: (name: string, lv: number) => string;
    chestBonus: (heal: number) => string;
    bioGelHud: (hp: number) => string;
    shieldFullFloat: string;
    shieldCellHud: string;
    magnetFloat: string;
    magnetHud: string;
    bossIncoming: string;
    autoMedkitOn: string;
    autoMedkitOff: string;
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
    stats: (time: string, level: number, kills: number) => string;
    restart: string;
  };
  items: Record<ItemKey, ItemStrings>;
  evolutions: Record<EvoKey, { name: string; desc: string }>;
}

const STRINGS: Record<Lang, Strings> = {
  it: {
    start: {
      subtitle: 'DIFESA ORBITALE — MODALITÀ SOPRAVVIVENZA',
      controls: 'WASD / FRECCE: Muovi   ·   1 / 2 / 3: Potenziamenti   ·   M: Audio',
      controlsTouch: 'TRASCINA OVUNQUE: Muovi   ·   TOCCA: Potenziamenti e Audio',
      prompt: 'CLICCA O PREMI UN TASTO PER INIZIARE',
      promptTouch: 'TOCCA LO SCHERMO PER INIZIARE',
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
      rotateHint: '↻ Ruota in orizzontale per giocare a schermo pieno',
      fullscreen: '⛶ SCHERMO INTERO',
      exitFullscreen: '⛶ ESCI',
      autoMedkitOn: 'AUTO KIT MEDICO: ON',
    },
    messages: {
      survive: "SOPRAVVIVI ALL'ASSALTO COVENANT",
      waveElite: '⚠ ONDATA COVENANT — ELITE IN ARRIVO ⚠',
      waveSuperBrute: '⚠ ONDATA COVENANT — SUPER BRUTE IN ARRIVO ⚠',
      waveIncoming: '⚠ ONDATA COVENANT IN ARRIVO ⚠',
      chestEvo: (name) => `★ CASSA RIFORNIMENTI: ${name} ★`,
      chestUpgrade: (name, lv) => `★ CASSA: ${name} LV${lv} ★`,
      chestBonus: (heal) => `★ CASSA: +${heal} HP & XP BONUS ★`,
      bioGelHud: (hp) => `BIO-GEL  +${hp} HP`,
      shieldFullFloat: 'SCUDO 100%',
      shieldCellHud: 'CELLA SCUDO — 100%',
      magnetFloat: 'MAGNETE XP',
      magnetHud: 'MAGNETE XP ATTIVATO!',
      bossIncoming: '⚠ ANOMALIA RILEVATA — BOSS FINALE IN ARRIVO ⚠',
      autoMedkitOn: 'AUTO KIT MEDICO ATTIVATO',
      autoMedkitOff: 'AUTO KIT MEDICO DISATTIVATO',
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
      stats: (time, level, kills) =>
        `TEMPO SOPRAVVISSUTO   ${time}\nLIVELLO RAGGIUNTO     ${level}\nNEMICI ELIMINATI      ${kills}`,
      restart: 'RESTART  [R]',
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
      controls: 'WASD / ARROWS: Move   ·   1 / 2 / 3: Upgrades   ·   M: Audio',
      controlsTouch: 'DRAG ANYWHERE: Move   ·   TAP: Upgrades & Audio',
      prompt: 'CLICK OR PRESS ANY KEY TO DEPLOY',
      promptTouch: 'TAP ANYWHERE TO DEPLOY',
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
      rotateHint: '↻ Rotate to landscape for the best experience',
      fullscreen: '⛶ FULLSCREEN',
      exitFullscreen: '⛶ EXIT',
      autoMedkitOn: 'AUTO MEDKIT: ON',
    },
    messages: {
      survive: 'SURVIVE THE COVENANT ASSAULT',
      waveElite: '⚠ COVENANT WAVE — ELITES INCOMING ⚠',
      waveSuperBrute: '⚠ COVENANT WAVE — SUPER BRUTES INCOMING ⚠',
      waveIncoming: '⚠ COVENANT WAVE INCOMING ⚠',
      chestEvo: (name) => `★ SUPPLY CHEST: ${name} ★`,
      chestUpgrade: (name, lv) => `★ CHEST: ${name} LV${lv} ★`,
      chestBonus: (heal) => `★ CHEST: +${heal} HP & BONUS XP ★`,
      bioGelHud: (hp) => `BIO-GEL  +${hp} HP`,
      shieldFullFloat: 'SHIELD 100%',
      shieldCellHud: 'SHIELD CELL — 100%',
      magnetFloat: 'XP MAGNET',
      magnetHud: 'XP MAGNET ACTIVATED!',
      bossIncoming: '⚠ ANOMALY DETECTED — FINAL BOSS INCOMING ⚠',
      autoMedkitOn: 'AUTO MEDKIT ENABLED',
      autoMedkitOff: 'AUTO MEDKIT DISABLED',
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
      stats: (time, level, kills) =>
        `TIME SURVIVED   ${time}\nLEVEL REACHED   ${level}\nENEMIES KILLED  ${kills}`,
      restart: 'RESTART  [R]',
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
