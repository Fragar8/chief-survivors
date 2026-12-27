import Phaser from 'phaser';
import {
  UPGRADES,
  MEDKIT,
  EVOLUTIONS,
  ARCHETYPE_COLORS,
  ARCHETYPE_ORDER,
  getItemColor,
  getItemName,
  getWeaponArchetype,
  type ArchetypeId,
  type EvolutionRecipe,
  type InventoryItemId,
  type PassiveId,
  type UpgradeChoice,
  type UpgradeDef,
  type UpgradeId,
  type WeaponId,
} from '../upgrades';
import { BALANCE, type EnemyTypeConfig, type EnemyTypeKey, type FloorKey, type PhaseConfig } from '../balance';
import { getMoveVector, isTouchDevice } from '../input';
import { VIEW_MAX_H, VIEW_MAX_W } from '../viewport';
import { getLang, t } from '../i18n';
import { sfx } from '../sfx';
import { music } from '../music';
import { getTestPreset, type TestPresetId } from '../testPresets';
import { getCampaign, type CampaignConfig, type CampaignId } from '../campaigns/index';
import { getCharacter, type CharacterConfig, type CharacterId } from '../characters';
import { isCharacterUnlocked, recordMatchEnd } from '../saveManager';
import { getMetaBonuses } from '../metaUpgrades';
import { WorldDrops } from '../systems/WorldDrops';
import { ExtraWeapons } from '../systems/ExtraWeapons';
import { ArsenalWeapons } from '../systems/ArsenalWeapons';
import { WeaponFx } from '../systems/WeaponFx';
import {
  computeArchetypeStatus,
  computeSynergyModifiers,
  previewWeaponSetUnlock,
  type SynergyModifiers,
  type SynergyStatus,
} from '../systems/SynergySystem';
import { AtmosphereManager } from '../systems/AtmosphereManager';
import { CustodianSystem } from '../systems/CustodianSystem';
import { RegretSystem } from '../systems/RegretSystem';
import { GravemindSystem } from '../systems/GravemindSystem';
import { TartarusSystem } from '../systems/TartarusSystem';
import { ScarabSystem } from '../systems/ScarabSystem';
import { CairoBombSystem } from '../systems/CairoBombSystem';
import { FactionSystem } from '../systems/FactionSystem';
import { EscapeSystem } from '../systems/EscapeSystem';
import type { HudScene } from './HudScene';

export interface InventorySlotData {
  id: InventoryItemId;
  level: number;
  evolved: boolean;
  color: number;
}


type Sprite = Phaser.Physics.Arcade.Sprite;
type Body = Phaser.Physics.Arcade.Body;
type Image = Phaser.GameObjects.Image;

export type EnemyKind = EnemyTypeKey;
export type DamageSource =
  | 'bullet'
  | 'plasma'
  | 'blade'
  | 'needler'
  | 'laser'
  | 'drone'
  | 'shotgun'
  | 'sniper'
  | 'rocket'
  | 'hammer'
  | 'turret'
  | 'emp';

export interface DamageOptions {
  forceCrit?: boolean;
  bonusCritChance?: number;
  weaponArchetype?: ArchetypeId;
  noSplinter?: boolean;
  shieldDmgMul?: number;
}

interface GravityWell {
  x: number;
  y: number;
  pullRadius: number;
  explodeRadius: number;
  dmg: number;
  age: number;
  duration: number;
  gfx: Phaser.GameObjects.Graphics;
}

interface DamagePopup {
  text: Phaser.GameObjects.BitmapText;
  vx: number;
  vy: number;
  age: number;
  life: number;
  peakScale: number;
  active: boolean;
}

interface EnemyDef extends EnemyTypeConfig {
  kind: EnemyKind;
}

const ENEMY_DEFS: Record<EnemyKind, EnemyDef> = (Object.keys(BALANCE.enemies.types) as EnemyKind[]).reduce(
  (acc, kind) => {
    acc[kind] = { kind, ...BALANCE.enemies.types[kind] };
    return acc;
  },
  {} as Record<EnemyKind, EnemyDef>,
);

const FLOOR_TEXTURES: Record<FloorKey, { small: string; big: string }> = {
  haloRing: { small: 'floorHaloRing', big: 'floorHaloRingBig' },
  deck: { small: 'tile', big: 'tileBig' },
  deckFlood: { small: 'floorDeckFlood', big: 'floorDeckFloodBig' },
  autumn: { small: 'floorAutumn', big: 'floorAutumnBig' },
  cairo: { small: 'floorCairo', big: 'floorCairoBig' },
  city: { small: 'floorCity', big: 'floorCityBig' },
  ruins: { small: 'floorRuins', big: 'floorRuinsBig' },
  chamber: { small: 'floorChamber', big: 'floorChamberBig' },
  citadel: { small: 'floorCitadel', big: 'floorCitadelBig' },
};

const SHIELD_DELAY = BALANCE.player.shieldDelayMs;
const BULLET_DAMAGE = BALANCE.weapons.ma5.bulletDamage;
const BULLET_SPEED = BALANCE.weapons.ma5.bulletSpeed;
const BULLET_LIFE = BALANCE.weapons.ma5.bulletLifeMs;
const FIRE_RANGE = BALANCE.weapons.ma5.fireRange;
const MAX_ENEMIES = BALANCE.enemies.maxActive;
const SPAWN_RADIUS = BALANCE.enemies.spawnRadius;
const DESPAWN_RADIUS = BALANCE.enemies.despawnRadius;
const PLAYER_DISPLAY_H = BALANCE.player.displayHeight;

/**
 * Scena principale di gameplay (`Game`).
 *
 * Responsabilità:
 * - Movimento giocatore (smooth acceleration/deceleration), animazione bobbing, scudo rigenerante.
 * - Progressione a 4 fasi legata a `this.elapsed` (`BALANCE.phases`): Sbarco -> Resistenza -> Flood -> Tradimento/Bossfight -> Fuga.
 * - Spawn, IA inseguimento, scudi nemici con swap sprite (`unshieldedTex`), split dei Flood Carrier.
 * - Armi base (MA5, Granata al Plasma / Bomba Gravitazionale, Lama Energetica / Anello Supernova) + delega a `ExtraWeapons`.
 * - Pool gemme XP (con fusione in "Super-Gemme" se il pool da 600 è pieno, mai XP gratis) e menu di Level Up.
 * - Delega di atmosfera (`AtmosphereManager`), drop (`WorldDrops`), boss Custode (`CustodianSystem`) e Fuga (`EscapeSystem`).
 *
 * Nota importante: Phaser riutilizza l'istanza di `GameScene` su `scene.restart()`,
 * quindi ogni proprietà mutabile va sempre azzerata dentro `init()`.
 */
export class GameScene extends Phaser.Scene {
  player!: Sprite;
  playerVisual!: Image;
  enemies!: Phaser.Physics.Arcade.Group;
  gems!: Phaser.GameObjects.Group;
  worldDrops!: WorldDrops;
  extraWeapons!: ExtraWeapons;
  arsenal!: ArsenalWeapons;
  atmosphere!: AtmosphereManager;
  custodian!: CustodianSystem;
  regret!: RegretSystem;
  gravemind!: GravemindSystem;
  tartarus!: TartarusSystem;
  scarab!: ScarabSystem;
  cairoBomb!: CairoBombSystem;
  factions!: FactionSystem;
  escape!: EscapeSystem;
  private miniBossHpGfx!: Phaser.GameObjects.Graphics;
  supernovaRing?: Phaser.GameObjects.Graphics;
  gravityWells: GravityWell[] = [];
  private playerShadow!: Phaser.GameObjects.Ellipse;
  private playerBaseScale = 1;
  private walkPhase = 0;
  private walkBlend = 0;
  private bullets!: Phaser.Physics.Arcade.Group;
  private bg!: Phaser.GameObjects.TileSprite;
  private bgBig!: Phaser.GameObjects.TileSprite;
  private shieldBubble!: Image;
  private blades: Image[] = [];
  private deathFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hitFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private shardFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private ringFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trailFx!: Phaser.GameObjects.Particles.ParticleEmitter;
  private damagePopups: DamagePopup[] = [];
  private damagePopupCursor = 0;
  private damageNumbersThisFrame = 0;
  private enemySeparationDue = true;
  private static deployedOnce = false;

  // Player state (read by the HUD)
  hp = 0;
  maxHp = 0;
  shield = 0;
  maxShield = 0;
  shieldRegen = 0;
  shieldDelayMs: number = SHIELD_DELAY;
  lastDamageAt = 0;
  elapsed = 0;
  /** Orologio di missione (fasi ed eventi): come `elapsed`, ma si ferma nelle fasi `untilBoss`. */
  missionMs = 0;
  xp = 0;
  xpToNext = 0;
  level = 1;
  kills = 0;
  isGameOver = false;
  isVictory = false;
  bossPhaseTriggered = false;
  finalEscapeStarted = false;
  autoMedkit = false;
  currentPhaseIndex = 0;
  spawnPauseRemaining = 0;
  preBossPauseRemaining = 0;
  private lastEnemySpawnAt: Partial<Record<EnemyKind, number>> = {};
  activeCampaignId: CampaignId = 'halo1';
  activeCharacterId: CharacterId = 'chief';
  campaign: CampaignConfig = getCampaign('halo1');
  character: CharacterConfig = getCharacter('chief');
  camoRemainingMs = 0;
  camoCooldownMs = 0;
  private forceShowStart = false;
  private playerHitFlashUntil = 0;
  activePresetId: TestPresetId = 'normal';
  godMode = false;
  private freezeTimer = false;
  private triggeredEvents = new Set<string>();
  upgradeLevels: Partial<Record<UpgradeId, number>> = {};
  weaponOrder: WeaponId[] = ['ma5'];
  passiveOrder: PassiveId[] = [];
  evolvedWeapons: Partial<Record<WeaponId, boolean>> = {};
  inventoryVersion = 0;
  lastChangedItemId: InventoryItemId | null = null;
  synergyStatus: SynergyStatus = computeArchetypeStatus(['ma5']);
  synergyMods: SynergyModifiers = computeSynergyModifiers(computeArchetypeStatus(['ma5']));
  stats = {
    speed: 0,
    fireRate: 0,
    damageMul: 0,
    projectiles: 0,
    magnet: 0,
    areaMul: 1,
    critChance: 0.05,
    critMul: 1.6,
    cooldownMul: 1,
    armorFlat: 0,
    armorPct: 0,
    durationMul: 1,
  };
  private xpMul = 1;
  private speedBoostMul = 1;
  private speedBoostUntil = 0;
  private lastHeavyCdrAt = -9999;

  private fireCd = 0;
  private spawnCd = 0;
  private grenadeCd = 0;
  private bladeAngle = 0;
  private supernovaTick = 0;
  weaponFx!: WeaponFx;
  private pendingLevelUps = 0;
  private rerollsLeft = 0;
  private nextWave = 0;
  private bubbleFlash = 0;
  private moveVx = 0;
  private moveVy = 0;
  private wasRecharging = false;
  private lowShieldBeepCd = 0;

  constructor() {
    super('Game');
  }

  /** Chiamato a ogni avvio/restart: gli inizializzatori dei campi di classe girano solo una volta! */
  init(data?: {
    presetId?: TestPresetId;
    godMode?: boolean;
    campaignId?: CampaignId;
    characterId?: CharacterId;
    showStart?: boolean;
  }): void {
    this.activeCampaignId = data?.campaignId ?? 'halo1';
    this.campaign = getCampaign(this.activeCampaignId);
    const requestedChar: CharacterId = data?.characterId ?? 'chief';
    this.activeCharacterId = isCharacterUnlocked(requestedChar) ? requestedChar : 'chief';
    this.character = getCharacter(this.activeCharacterId);
    this.forceShowStart = Boolean(data?.showStart);

    const cs = this.character.baseStats;
    this.shieldDelayMs = Math.round(SHIELD_DELAY * cs.shieldDelayMul);
    this.lastDamageAt = -this.shieldDelayMs;
    this.camoRemainingMs = 0;
    this.camoCooldownMs = 0;
    this.playerHitFlashUntil = 0;
    this.elapsed = 0;
    this.missionMs = 0;
    this.xp = 0;
    this.level = 1;
    this.xpToNext = this.xpForLevel(1);
    this.kills = 0;
    this.isGameOver = false;
    this.isVictory = false;
    this.bossPhaseTriggered = false;
    this.finalEscapeStarted = false;
    this.autoMedkit = false;
    this.currentPhaseIndex = 0;
    this.spawnPauseRemaining = 0;
    this.preBossPauseRemaining = 0;
    this.lastEnemySpawnAt = {};
    this.activePresetId = data?.presetId ?? 'normal';
    this.godMode = Boolean(data?.godMode);
    this.freezeTimer = false;
    this.triggeredEvents.clear();
    this.moveVx = 0;
    this.moveVy = 0;
    const startW = this.character.startingWeapon;
    this.upgradeLevels = { [startW]: 1 };
    this.weaponOrder = [startW];
    this.passiveOrder = [];
    this.evolvedWeapons = {};
    this.lastChangedItemId = null;
    this.inventoryVersion++;
    this.resetBaseStats();
    this.speedBoostMul = 1;
    this.speedBoostUntil = 0;
    this.lastHeavyCdrAt = -9999;
    this.refreshSynergies(false);
    this.fireCd = 0;
    this.spawnCd = BALANCE.spawning.initialDelayMs;
    this.grenadeCd = 0;
    this.bladeAngle = 0;
    this.supernovaTick = 0;
    this.supernovaRing = undefined;
    this.gravityWells = [];
    this.pendingLevelUps = 0;
    this.nextWave = BALANCE.spawning.waveIntervalMs;
    this.bubbleFlash = 0;
    this.walkPhase = 0;
    this.walkBlend = 0;
    this.blades = [];
    this.damagePopups = [];
    this.damagePopupCursor = 0;
    this.damageNumbersThisFrame = 0;
    this.enemySeparationDue = true;
    this.wasRecharging = false;
    this.lowShieldBeepCd = 0;
    sfx.stopShieldRecharge();
  }

  /**
   * Statistiche di partenza = personaggio + potenziamenti permanenti.
   * I preset di test ignorano i potenziamenti, così restano riproducibili.
   */
  private resetBaseStats(): void {
    const cs = this.character.baseStats;
    const meta =
      this.activePresetId === 'normal'
        ? getMetaBonuses()
        : { health: 0, shield: 0, damage: 0, speed: 0, magnet: 0, xp: 0, reroll: 0 };
    this.maxHp = cs.maxHp + meta.health;
    this.hp = this.maxHp;
    this.maxShield = cs.maxShield + meta.shield;
    this.shield = this.maxShield;
    this.shieldRegen = BALANCE.player.shieldRegen * cs.shieldRegenMul;
    this.xpMul = 1 + meta.xp;
    this.rerollsLeft = BALANCE.upgrades.baseRerolls + meta.reroll;
    this.stats = {
      speed: BALANCE.player.speed * cs.speedMul * (1 + meta.speed),
      fireRate: BALANCE.player.fireRate,
      damageMul: BALANCE.player.damageMul + cs.damageMulBonus + meta.damage,
      projectiles: BALANCE.player.projectiles,
      magnet: BALANCE.player.magnet * (1 + meta.magnet),
      areaMul: BALANCE.player.areaMul,
      critChance: BALANCE.player.critChance + cs.critChanceBonus,
      critMul: BALANCE.player.critMul,
      cooldownMul: BALANCE.player.cooldownMul,
      armorFlat: BALANCE.player.armorFlat,
      armorPct: BALANCE.player.armorPct,
      durationMul: BALANCE.player.durationMul,
    };
  }

  create(): void {
    this.physics.resume();

    // Infinite scrolling floor: screen-fixed tile sprites whose texture offset follows the camera
    this.bg = this.add.tileSprite(0, 0, VIEW_MAX_W, VIEW_MAX_H, 'tile').setOrigin(0).setScrollFactor(0).setDepth(-10);
    this.bgBig = this.add.tileSprite(0, 0, VIEW_MAX_W, VIEW_MAX_H, 'tileBig').setOrigin(0).setScrollFactor(0).setDepth(-9);

    this.player = this.physics.add.sprite(0, 0, 'playerHitbox').setDepth(10);
    this.player.setCircle(BALANCE.player.hitboxRadius, 16 - BALANCE.player.hitboxRadius, 16 - BALANCE.player.hitboxRadius);

    const spriteKey = this.textures.exists(this.character.spriteKey) ? this.character.spriteKey : 'player';
    const srcImg = this.textures.get(spriteKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    this.playerBaseScale = PLAYER_DISPLAY_H / srcImg.height;
    this.playerShadow = this.add.ellipse(0, 24, 34, 12, 0x000000, 0.42).setDepth(9);
    this.playerVisual = this.add.image(0, -4, spriteKey).setDepth(10).setScale(this.playerBaseScale);

    this.shieldBubble = this.add.image(0, 0, 'bubble').setDepth(11).setAlpha(0).setScale(1.12).setBlendMode(Phaser.BlendModes.ADD);

    this.enemies = this.physics.add.group();
    this.bullets = this.physics.add.group({ defaultKey: 'bullet', maxSize: 250 });
    this.gems = this.add.group({ classType: Phaser.GameObjects.Image, defaultKey: 'gem', maxSize: 600 });

    this.deathFx = this.add.particles(0, 0, 'hexPart', {
      speed: { min: 70, max: 240 },
      lifespan: { min: 260, max: 520 },
      scale: { start: 1.0, end: 0 },
      rotate: { min: 0, max: 360 },
      alpha: { start: 1, end: 0 },
      blendMode: 'ADD',
      emitting: false,
    });
    this.deathFx.setDepth(8);
    this.hitFx = this.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 120 },
      lifespan: 180,
      scale: { start: 0.5, end: 0 },
      tint: 0xffe9a0,
      blendMode: 'ADD',
      emitting: false,
    });
    this.hitFx.setDepth(8);
    this.shardFx = this.add.particles(0, 0, 'shard', {
      speed: { min: 110, max: 310 },
      lifespan: { min: 160, max: 340 },
      scale: { start: 1.0, end: 0.1 },
      alpha: { start: 1, end: 0 },
      rotate: {
        onEmit: (p) => (p ? Phaser.Math.RadToDeg(Math.atan2(p.velocityY, p.velocityX)) : 0),
      },
      blendMode: 'ADD',
      emitting: false,
    });
    this.shardFx.setDepth(9);
    this.ringFx = this.add.particles(0, 0, 'ringPart', {
      speed: 0,
      lifespan: 300,
      scale: { start: 0.35, end: 2.8 },
      alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD',
      emitting: false,
    });
    this.ringFx.setDepth(9);
    this.trailFx = this.add.particles(0, 0, 'hexPart', {
      speed: { min: 15, max: 75 },
      lifespan: { min: 140, max: 260 },
      scale: { start: 0.65, end: 0 },
      alpha: { start: 0.9, end: 0 },
      blendMode: 'ADD',
      emitting: false,
    });
    this.trailFx.setDepth(7);
    this.initDamagePopups();
    this.worldDrops = new WorldDrops(this);
    this.weaponFx = new WeaponFx(this);
    this.extraWeapons = new ExtraWeapons(this);
    this.arsenal = new ArsenalWeapons(this);
    this.atmosphere = new AtmosphereManager(this);
    this.custodian = new CustodianSystem(this);
    this.regret = new RegretSystem(this);
    this.gravemind = new GravemindSystem(this);
    this.tartarus = new TartarusSystem(this);
    this.scarab = new ScarabSystem(this);
    this.cairoBomb = new CairoBombSystem(this);
    this.factions = new FactionSystem(this);
    this.escape = new EscapeSystem(this);
    this.miniBossHpGfx = this.add.graphics().setDepth(15);
    if (this.activePresetId !== 'normal') {
      this.applyTestPreset(this.activePresetId);
    } else {
      this.atmosphere.transitionTo(this.campaign.phases[0].atmosphere, 0);
      this.applyFloor(this.campaign.phases[0]);
    }

    this.physics.add.overlap(this.bullets, this.enemies, (b, e) =>
      this.onBulletHit(b as unknown as Sprite, e as unknown as Sprite),
    );
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.onPlayerTouch(e as unknown as Sprite));
    this.physics.world.on(Phaser.Physics.Arcade.Events.WORLD_STEP, this.separateEnemies, this);

    const cam = this.cameras.main;
    cam.setZoom(isTouchDevice() ? BALANCE.display.mobileCameraZoom : 1);
    cam.startFollow(this.player, true, BALANCE.player.cameraLerp, BALANCE.player.cameraLerp);
    cam.on(Phaser.Cameras.Scene2D.Events.FOLLOW_UPDATE, () => this.syncBackground());
    this.syncBackground();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => sfx.stopShieldRecharge());

    const showStart = !GameScene.deployedOnce || this.forceShowStart;
    this.scene.launch('Hud', { showStart });
    if (showStart) {
      music.play({ track: 'home' });
      this.scene.pause();
    } else if (this.activePresetId !== 'normal') {
      music.play({ restart: true, track: this.campaign.musicTrack });
      const p = getTestPreset(this.activePresetId);
      if (p) {
        const label = getLang() === 'it' ? p.labelIt : p.labelEn;
        this.time.delayedCall(250, () => this.hud().showMessage(`TEST: ${label}`, p.color));
      }
    } else {
      music.play({ restart: true, track: this.campaign.musicTrack });
      this.time.delayedCall(300, () => this.hud().showMessage(t().messages.survive));
    }
  }

  beginMission(opts?: { presetId?: TestPresetId; campaignId?: CampaignId; characterId?: CharacterId }): void {
    GameScene.deployedOnce = true;
    const nextCampaignId = this.presetCampaign(opts?.presetId) ?? opts?.campaignId ?? this.activeCampaignId;
    const nextCharReq = opts?.characterId ?? this.activeCharacterId;
    const nextCharId: CharacterId = isCharacterUnlocked(nextCharReq) ? nextCharReq : 'chief';
    const nextPreset = opts?.presetId ?? this.activePresetId;

    if (nextCampaignId !== this.activeCampaignId || nextCharId !== this.activeCharacterId) {
      this.scene.restart({
        presetId: nextPreset,
        campaignId: nextCampaignId,
        characterId: nextCharId,
        godMode: this.godMode,
        showStart: false,
      });
      return;
    }

    if (nextPreset && nextPreset !== 'normal') {
      this.activePresetId = nextPreset;
      this.applyTestPreset(nextPreset);
    } else {
      // init() è girato prima del menu: rileggi i potenziamenti comprati nel frattempo
      this.resetBaseStats();
    }
    music.play({ restart: true, track: this.campaign.musicTrack });
    this.scene.resume();
    if (this.activePresetId !== 'normal') {
      const p = getTestPreset(this.activePresetId);
      if (p) {
        const label = getLang() === 'it' ? p.labelIt : p.labelEn;
        this.time.delayedCall(200, () => this.hud().showMessage(`TEST: ${label}`, p.color));
      }
    } else {
      this.time.delayedCall(200, () => this.hud().showMessage(t().messages.survive));
    }
  }

  returnToMenu(): void {
    sfx.stopShieldRecharge();
    music.stop(0.25);
    this.scene.restart({
      presetId: 'normal',
      campaignId: this.activeCampaignId,
      characterId: this.activeCharacterId,
      godMode: this.godMode,
      showStart: true,
    });
  }

  /**
   * Applica uno degli ambienti di test di `src/testPresets.ts`:
   * porta timer/fase/atmosfera al secondo scelto, segna gli eventi precedenti come già avvenuti
   * e costruisce l'equipaggiamento richiesto (armi, passivi, evoluzioni e nemici iniziali).
   */
  private applyTestPreset(id: TestPresetId): void {
    const preset = getTestPreset(id);
    if (!preset) return;
    this.elapsed = preset.startSec * 1000;
    this.missionMs = this.elapsed;
    this.freezeTimer = Boolean(preset.freezeTimer);

    // Activate matching phase & atmosphere immediately
    let pIdx = 0;
    for (let i = 0; i < this.campaign.phases.length; i++) {
      if (preset.startSec >= this.campaign.phases[i].startSec) pIdx = i;
    }
    this.currentPhaseIndex = pIdx;
    this.spawnPauseRemaining = 0;
    this.atmosphere.transitionTo(this.campaign.phases[pIdx].atmosphere, 0);
    this.applyFloor(this.campaign.phases[pIdx]);

    // Align periodic wave & mark earlier scripted events already done
    this.nextWave = (Math.floor(this.elapsed / BALANCE.spawning.waveIntervalMs) + 1) * BALANCE.spawning.waveIntervalMs;
    this.triggeredEvents.clear();
    for (const ph of this.campaign.phases) {
      for (const ev of ph.events) {
        if (ev.atSec >= preset.startSec) continue;
        this.triggeredEvents.add(ev.id);
        if (ev.type === 'rebelsArrive') this.factions.start();
      }
    }

    // Reset loadout before applying preset weapons & passives cleanly
    this.upgradeLevels = {};
    this.weaponOrder = [];
    this.passiveOrder = [];
    this.evolvedWeapons = {};
    this.blades.forEach((b) => b.destroy());
    this.blades = [];
    this.supernovaRing?.destroy();
    this.supernovaRing = undefined;
    this.resetBaseStats();

    // Set player level
    this.level = preset.playerLevel;
    this.xp = 0;
    this.xpToNext = this.xpForLevel(this.level);

    // Apply pre-built weapons & passives cleanly
    for (const w of preset.weapons) {
      const def = UPGRADES.find((u) => u.id === w.id);
      if (!def) continue;
      const startLv = this.upgradeLevels[w.id] ?? 0;
      for (let lv = startLv + 1; lv <= w.level; lv++) {
        this.applyUpgrade({ def, nextLevel: lv });
      }
      if (w.evolved) {
        const recipe = EVOLUTIONS.find((r) => r.weaponId === w.id);
        if (recipe) this.evolveWeapon(recipe);
      }
    }
    for (const p of preset.passives) {
      const def = UPGRADES.find((u) => u.id === p.id);
      if (!def) continue;
      const startLv = this.upgradeLevels[p.id] ?? 0;
      for (let lv = startLv + 1; lv <= p.level; lv++) {
        this.applyUpgrade({ def, nextLevel: lv });
      }
    }

    this.hp = this.maxHp;
    this.shield = this.maxShield;
    this.refreshSynergies(false);
    this.inventoryVersion++;

    // Spawn Custodian as ally immediately if preset starts during Phase 3 (before 8:30 betrayal)
    if (this.campaign.hasCustodian && preset.startSec >= BALANCE.custodian.allyArriveSec && preset.startSec < BALANCE.custodian.betrayalSec) {
      this.custodian.spawnAsAlly(true);
    }

    // Spawn preset initial enemies in rings around player
    if (preset.initialEnemies) {
      const total = preset.initialEnemies.reduce((sum, item) => sum + item.count, 0);
      let idx = 0;
      for (const item of preset.initialEnemies) {
        const r = item.radius ?? 320;
        for (let k = 0; k < item.count; k++) {
          const a = (idx / Math.max(1, total)) * Math.PI * 2;
          this.spawnEnemy(item.kind, this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r);
          idx++;
        }
      }
    }
  }

  /** Campagna richiesta da un preset di test; `undefined` per la partita normale. */
  private presetCampaign(id?: TestPresetId): CampaignId | undefined {
    if (!id || id === 'normal') return undefined;
    return getTestPreset(id)?.campaignId ?? 'halo1';
  }

  startPreset(presetId: TestPresetId): void {
    GameScene.deployedOnce = true;
    this.scene.restart({
      presetId,
      godMode: this.godMode,
      campaignId: this.presetCampaign(presetId) ?? this.activeCampaignId,
      characterId: this.activeCharacterId,
      showStart: false,
    });
  }

  devSkipTime(seconds: number): void {
    this.elapsed += seconds * 1000;
    this.advanceMission(seconds * 1000);
    this.nextWave = (Math.floor(this.elapsed / BALANCE.spawning.waveIntervalMs) + 1) * BALANCE.spawning.waveIntervalMs;
    this.updatePhases(0);
  }

  devTriggerLevelUp(): void {
    this.pendingLevelUps++;
  }

  devSpawnEnemy(kind: EnemyKind, count = 1): void {
    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.4;
      const r = count === 1 ? 300 : Phaser.Math.FloatBetween(260, 340);
      this.spawnEnemy(kind, this.player.x + Math.cos(a) * r, this.player.y + Math.sin(a) * r);
    }
  }

  devSpawnChest(): void {
    this.worldDrops.spawnSupplyChest(this.player.x + 90, this.player.y, true);
  }

  devToggleGodMode(): boolean {
    this.godMode = !this.godMode;
    if (this.godMode) {
      this.hp = this.maxHp;
      this.shield = this.maxShield;
    }
    return this.godMode;
  }

  hud(): HudScene {
    return this.scene.get('Hud') as HudScene;
  }

  private applyFloor(phase: PhaseConfig): void {
    const { small, big } = FLOOR_TEXTURES[phase.floor ?? 'deck'];
    this.bg.setTexture(small);
    this.bgBig.setTexture(big);
  }

  /** Vita del boss in corso, con il nome da mostrare nella barra in alto. */
  getBossHealth(): { hp: number; maxHp: number; name: string; shielded?: boolean } | null {
    const custodian = this.custodian?.getBossHealth();
    if (custodian) return { ...custodian, name: t().hud.custodianBossName };
    const cairoObj = this.cairoBomb?.getObjectiveBar();
    if (cairoObj) return cairoObj;
    const regret = this.regret?.getBossHealth();
    if (regret) return { ...regret, name: this.regret.getName() };
    const gravemind = this.gravemind?.getBossHealth();
    if (gravemind) return { ...gravemind, name: this.gravemind.getName() };
    return this.tartarus?.getBossHealth() ?? null;
  }

  private syncBackground(): void {
    const cam = this.cameras.main;
    this.bg.tilePositionX = cam.scrollX;
    this.bg.tilePositionY = cam.scrollY;
    this.bgBig.tilePositionX = cam.scrollX;
    this.bgBig.tilePositionY = cam.scrollY;
  }

  update(_time: number, delta: number): void {
    if (this.isGameOver) return;
    const dt = Math.min(delta, 50) / 1000;
    const dms = dt * 1000;
    if (!this.freezeTimer) {
      this.elapsed += dms;
      this.advanceMission(dms);
    }
    if (this.camoRemainingMs > 0) this.camoRemainingMs = Math.max(0, this.camoRemainingMs - dms);
    if (this.camoCooldownMs > 0) this.camoCooldownMs = Math.max(0, this.camoCooldownMs - dms);

    this.updatePlayer(dt);
    this.updateShield(dt);
    this.updateEnemies();
    if (!this.freezeTimer) {
      this.updatePhases(dms);
      this.updateSpawning(dms);
    }
    this.updateWeapon(dms);
    this.updateGrenades(dms);
    this.updateGravityWells(dt);
    this.updateBlades(dt);
    this.extraWeapons.update(dt, dms);
    this.arsenal.update(dt, dms);
    this.weaponFx.update(dt);
    this.custodian.update(dt, dms);
    this.regret.update(dt, dms);
    this.gravemind.update(dt, dms);
    this.tartarus.update(dt, dms);
    this.scarab.update(dt, dms);
    this.cairoBomb.update(dt, dms);
    this.factions.update(dt, dms);
    this.escape.update(dt, dms);
    this.updateBullets(dms);
    this.updateGems(dt);
    this.worldDrops.update(dt, dms);
    this.updateDamagePopups(dt);
    this.enemySeparationDue = true;

    if (this.pendingLevelUps > 0 && !this.isGameOver) this.openLevelUp();
  }

  // ---------------------------------------------------------------- player
  private updatePlayer(dt: number): void {
    const { vx, vy, len } = getMoveVector();
    const camoSpeedMul =
      this.camoRemainingMs > 0 && this.character.activeCamo ? this.character.activeCamo.speedMul : 1;
    const boostMul = this.elapsed < this.speedBoostUntil ? this.speedBoostMul : 1;
    const speed = this.stats.speed * camoSpeedMul * boostMul;
    const targetVx = vx * speed;
    const targetVy = vy * speed;
    const rate = len > 0 ? BALANCE.player.accelRate : BALANCE.player.decelRate;
    const k = 1 - Math.exp(-rate * dt);
    this.moveVx = Phaser.Math.Linear(this.moveVx, targetVx, k);
    this.moveVy = Phaser.Math.Linear(this.moveVy, targetVy, k);
    if (len === 0 && Math.hypot(this.moveVx, this.moveVy) < 4) {
      this.moveVx = 0;
      this.moveVy = 0;
    }
    this.player.setVelocity(this.moveVx, this.moveVy);

    if (vx < -0.01) this.playerVisual.setFlipX(true);
    else if (vx > 0.01) this.playerVisual.setFlipX(false);

    const moving = len > 0 || Math.hypot(this.moveVx, this.moveVy) > 25;
    this.walkBlend = Phaser.Math.Linear(this.walkBlend, moving ? 1 : 0, Math.min(1, dt * 14));
    if (moving) this.walkPhase += dt * 13;

    const step = Math.abs(Math.sin(this.walkPhase));
    const bobY = -step * 4.5 * this.walkBlend;
    const tilt = Math.sin(this.walkPhase) * 0.075 * this.walkBlend;
    const idleBreath = Math.sin(this.elapsed / 420) * 0.015 * (1 - this.walkBlend);
    const scaleX = this.playerBaseScale * (1 - step * 0.03 * this.walkBlend);
    const scaleY = this.playerBaseScale * (1 + step * 0.045 * this.walkBlend + idleBreath);

    this.playerVisual
      .setPosition(this.player.x, this.player.y + bobY - 4)
      .setRotation(tilt)
      .setScale(scaleX, scaleY);

    const shadowScale = 1 - step * 0.16 * this.walkBlend;
    this.playerShadow.setPosition(this.player.x, this.player.y + 24).setScale(shadowScale, shadowScale);
    this.shieldBubble.setPosition(this.player.x, this.player.y);

    if (this.camoRemainingMs > 0) {
      const shimmer = 0.28 + 0.14 * Math.sin(this.elapsed / 55);
      this.playerVisual.setAlpha(shimmer);
      this.playerShadow.setAlpha(0.18);
      if (this.elapsed >= this.playerHitFlashUntil) {
        this.playerVisual.setTint(0xb59cff);
      }
    } else {
      this.playerVisual.setAlpha(1);
      this.playerShadow.setAlpha(0.42);
      if (this.elapsed >= this.playerHitFlashUntil && this.playerVisual.isTinted) {
        this.playerVisual.clearTint();
      }
    }
  }

  private updateShield(dt: number): void {
    const recharging = this.isShieldRecharging();
    if (recharging) {
      this.shield = Math.min(this.maxShield, this.shield + this.shieldRegen * this.synergyMods.techShieldRegenMul * dt);
      if (this.shield >= this.maxShield) {
        sfx.stopShieldRecharge();
        sfx.playShieldFull();
        this.wasRecharging = false;
      } else {
        sfx.updateShieldRecharge(this.shield / this.maxShield);
        this.wasRecharging = true;
      }
      this.lowShieldBeepCd = 0;
    } else {
      if (this.wasRecharging) {
        sfx.stopShieldRecharge();
        this.wasRecharging = false;
      }
      if (this.shield <= 0) {
        this.lowShieldBeepCd -= dt * 1000;
        if (this.lowShieldBeepCd <= 0) {
          this.lowShieldBeepCd = 460;
          sfx.playShieldLowBeep();
        }
      } else {
        this.lowShieldBeepCd = 0;
      }
    }
    this.bubbleFlash = Math.max(0, this.bubbleFlash - dt * 3);
    const pulse = recharging ? 0.25 + 0.15 * Math.sin(this.elapsed / 90) : 0;
    this.shieldBubble.setAlpha(Math.max(this.bubbleFlash, pulse));
  }

  isShieldRecharging(): boolean {
    return this.shield < this.maxShield && this.elapsed - this.lastDamageAt >= this.shieldDelayMs;
  }

  damagePlayer(dmg: number): void {
    if (this.godMode) return;
    this.lastDamageAt = this.elapsed;
    sfx.stopShieldRecharge();
    this.wasRecharging = false;
    let amount = Math.max(1, dmg * (1 - Math.min(0.65, this.stats.armorPct)) - this.stats.armorFlat);
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, amount);
      this.shield -= absorbed;
      amount -= absorbed;
      this.bubbleFlash = 1;
      this.shardFx.setParticleTint([this.character.visorColor, 0xbef5ff]);
      this.shardFx.explode(8, this.player.x, this.player.y);
      if (this.shield <= 0) {
        this.shield = 0;
        this.lowShieldBeepCd = 380;
        sfx.playShieldBreak();
        this.ringFx.setParticleTint(this.character.visorColor);
        this.ringFx.explode(2, this.player.x, this.player.y);
        this.cameras.main.flash(120, 40, 120, 200);
        if (this.character.activeCamo && this.camoCooldownMs <= 0) {
          this.camoRemainingMs = this.character.activeCamo.durationMs;
          this.camoCooldownMs = this.character.activeCamo.cooldownMs;
          sfx.playActiveCamo();
          this.ringFx.setParticleTint(0xc27bff);
          this.ringFx.explode(2, this.player.x, this.player.y);
          this.spawnFloatingText(this.player.x, this.player.y - 40, 'CAMO', '#d9b3ff');
        }
      }
    }
    if (amount > 0) {
      this.hp -= amount;
      this.playerHitFlashUntil = this.elapsed + 85;
      this.playerVisual.setTintFill(0xff3030);
      this.time.delayedCall(85, () => {
        if (this.elapsed >= this.playerHitFlashUntil) {
          if (this.camoRemainingMs > 0) this.playerVisual.setTint(0xb59cff);
          else this.playerVisual.clearTint();
        }
      });
      this.cameras.main.shake(100, 0.006);
    }
    if (this.hp <= 0) {
      this.hp = 0;
      this.gameOver();
    }
  }

  private onPlayerTouch(e: Sprite): void {
    if (this.isGameOver || !e.active || this.camoRemainingMs > 0) return;
    if (this.elapsed - (e.getData('lastHit') as number) < BALANCE.player.touchCooldownMs) return;
    e.setData('lastHit', this.elapsed);
    const def = e.getData('def') as EnemyDef;
    this.damagePlayer(def.damage * (1 + this.elapsed / 1000 / BALANCE.enemies.damageScaleSeconds));
  }

  // --------------------------------------------------------------- enemies
  private ringPoint(dist = SPAWN_RADIUS + Math.random() * 120): Phaser.Math.Vector2 {
    const a = Math.random() * Math.PI * 2;
    return new Phaser.Math.Vector2(this.player.x + Math.cos(a) * dist, this.player.y + Math.sin(a) * dist);
  }

  spawnEnemy(kind: EnemyKind, x?: number, y?: number): void {
    const def = ENEMY_DEFS[kind];
    // I mini-boss ignorano il tetto: l'Hunter garantito deve apparire anche con l'orda al massimo
    if (!def.isMiniBoss && this.enemies.countActive() >= MAX_ENEMIES) return;
    this.lastEnemySpawnAt[kind] = this.elapsed;
    if (x === undefined || y === undefined) {
      const p = this.ringPoint();
      x = p.x;
      y = p.y;
    }
    const e = this.enemies.create(x, y, def.tex) as Sprite;
    const src = this.textures.get(def.tex).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const baseScale = def.displayH / src.height;
    e.setScale(baseScale);
    const unscaledR = def.radius / baseScale;
    e.setCircle(unscaledR, src.width / 2 - unscaledR, src.height / 2 - unscaledR);
    e.setDepth(def.isMiniBoss ? 8 : def.radius >= 24 ? 6 : 5);
    const sec = this.elapsed / 1000;
    const hpScale = 1 + sec / BALANCE.enemies.hpScaleSeconds;
    const maxHp = def.hp * hpScale * (this.getCurrentPhase().hpMul ?? 1);
    const shieldHp = (def.shieldHp ?? 0) * hpScale;
    e.setData({
      def,
      baseScale,
      wobblePhase: Math.random() * Math.PI * 2,
      hp: maxHp,
      maxHp,
      shieldHp,
      speed:
        def.speed *
        (1 + Math.min(BALANCE.enemies.speedScaleMaxBonus, sec / BALANCE.enemies.speedScaleSeconds)) *
        Phaser.Math.FloatBetween(0.9, 1.1),
      lastHit: -9999,
      bladeHit: -9999,
      flashUntil: 0,
    });
  }

  spawnBossEnemy(kind: EnemyKind, x: number, y: number): Sprite {
    const def = ENEMY_DEFS[kind];
    const e = this.enemies.create(x, y, def.tex) as Sprite;
    const src = this.textures.get(def.tex).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const baseScale = def.displayH / src.height;
    e.setScale(baseScale);
    const unscaledR = def.radius / baseScale;
    e.setCircle(unscaledR, src.width / 2 - unscaledR, src.height / 2 - unscaledR);
    e.setDepth(11);
    e.setData({
      def,
      baseScale,
      wobblePhase: 0,
      hp: def.hp,
      maxHp: def.hp,
      shieldHp: 0,
      speed: def.speed,
      lastHit: -9999,
      bladeHit: -9999,
      flashUntil: 0,
    });
    return e;
  }

  private updateEnemies(): void {
    const px = this.player.x;
    const py = this.player.y;
    this.miniBossHpGfx.clear();
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const def = e.getData('def') as EnemyDef;
      if (def.isCustomBoss) {
        if (e.isTinted && this.elapsed >= (e.getData('flashUntil') as number)) {
          e.clearTint();
          e.setScale(e.getData('baseScale') as number);
        }
        continue;
      }
      const dx = px - e.x;
      const dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > DESPAWN_RADIUS) {
        // Too far behind: relocate on the spawn ring instead of despawning
        const p = this.ringPoint();
        e.setPosition(p.x, p.y);
        continue;
      }
      const baseSp = e.getData('speed') as number;
      const slowUntil = (e.getData('slowUntil') as number) ?? 0;
      const slowMul = this.elapsed < slowUntil ? ((e.getData('slowFactor') as number) ?? 1) : 1;
      const sp = baseSp * slowMul;
      if (def.weave) {
        const side = Math.sin(this.elapsed * 0.004 + (e.getData('wobblePhase') as number)) * def.weave;
        e.setVelocity(((dx - dy * side) / d) * sp, ((dy + dx * side) / d) * sp);
      } else {
        e.setVelocity((dx / d) * sp, (dy / d) * sp);
      }
      if (dx < -4) e.setFlipX(!def.facesLeft);
      else if (dx > 4) e.setFlipX(Boolean(def.facesLeft));
      const wobbleFreq = def.isMiniBoss ? 0.005 : def.radius >= 24 ? 0.0065 : 0.012;
      const phase = e.getData('wobblePhase') as number;
      e.setRotation(Math.sin(this.elapsed * wobbleFreq + phase) * 0.055);
      if (e.isTinted && this.elapsed >= (e.getData('flashUntil') as number)) {
        e.clearTint();
        e.setScale(e.getData('baseScale') as number);
      }
      if (def.isMiniBoss) {
        const hpRatio = Phaser.Math.Clamp((e.getData('hp') as number) / (e.getData('maxHp') as number), 0, 1);
        const bw = 90;
        const bh = 8;
        const bx = e.x - bw / 2;
        const by = e.y - def.displayH * 0.6 - 10;
        this.miniBossHpGfx.fillStyle(0x050a10, 0.85);
        this.miniBossHpGfx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        this.miniBossHpGfx.fillStyle(0x42e858, 1);
        this.miniBossHpGfx.fillRect(bx, by, bw * hpRatio, bh);
        this.miniBossHpGfx.lineStyle(1, 0xdff8ff, 0.8);
        this.miniBossHpGfx.strokeRect(bx - 1, by - 1, bw + 2, bh + 2);
      }
    }
  }

  /**
   * Separa i nemici sovrapposti, al posto di un collider gruppo contro gruppo.
   * Gira una sola volta per frame (sotto i 60 fps la fisica fa più passi per frame e ripeterebbe tutto)
   * e solo per i nemici vicini allo schermo.
   */
  private separateEnemies(): void {
    if (!this.enemySeparationDue) return;
    this.enemySeparationDue = false;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Sprite;
      if (e.active && this.isEnemyOnScreen(e, -BALANCE.display.enemySeparationMargin)) {
        this.physics.world.collide(e, this.enemies);
      }
    }
  }

  /**
   * Scatta all'inizio della Fase 4 (`8:30`): elimina tutti i nemici normali con onda d'urto,
   * ricarica lo scudo al 100%, avvia la pausa di tensione di 6s (`preBossPauseMs`) e prepara il Custode.
   */
  private triggerBossPhase(): void {
    this.bossPhaseTriggered = true;
    this.clearHordeWithShockwave();
    this.refillShieldFull();
    this.preBossPauseRemaining = BALANCE.custodian.preBossPauseMs;
    this.custodian.beginBetrayalPause();
  }

  /** Onda d'urto che elimina tutti i nemici in campo. */
  private clearHordeWithShockwave(): void {
    sfx.playExplosion();
    sfx.playLaserBeam();
    this.cameras.main.flash(320, 140, 220, 255);
    this.cameras.main.shake(420, 0.011);

    const wave = this.add
      .circle(this.player.x, this.player.y, 40, 0x4fd8ff, 0.25)
      .setStrokeStyle(5, 0xffd35a, 0.95)
      .setDepth(12)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({
      targets: wave,
      scale: 32,
      alpha: 0,
      duration: 650,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy(),
    });

    const list = this.enemies.getChildren().slice() as Sprite[];
    list.forEach((e, idx) => {
      if (!e.active) return;
      const def = e.getData('def') as EnemyDef;
      if (!def.kind.startsWith('flood')) {
        this.deathFx.setParticleTint(def.color);
        this.deathFx.explode(def.isMiniBoss ? 26 : def.radius >= 24 ? 18 : def.radius >= 17 ? 12 : 8, e.x, e.y);
        this.shardFx.setParticleTint([def.color, 0xffd35a, 0xffffff]);
        this.shardFx.explode(def.isMiniBoss ? 18 : def.radius >= 24 ? 12 : 6, e.x, e.y);
        if (def.isMiniBoss || def.radius >= 17) {
          this.ringFx.setParticleTint(def.color);
          this.ringFx.explode(1, e.x, e.y);
        }
        if (idx < 24) {
          const blast = this.add
            .circle(e.x, e.y, def.radius * 1.8, 0xffd35a, 0.45)
            .setDepth(10)
            .setBlendMode(Phaser.BlendModes.ADD);
          this.tweens.add({
            targets: blast,
            scale: 1.5,
            alpha: 0,
            duration: 280,
            ease: 'Cubic.easeOut',
            onComplete: () => blast.destroy(),
          });
        }
      }
      this.kills++;
      e.destroy();
    });
  }

  /** Chiamato da `CairoBombSystem` dopo l'espulsione e l'esplosione orbitale della bomba Covenant. */
  onCairoBombDetonated(): void {
    this.clearHordeWithShockwave();
    this.worldDrops.spawnSupplyChest(this.player.x + 64, this.player.y, false);
    this.openMissionGate();
  }

  /** Chiamato da `RegretSystem`: libera l'arena e fa ripartire l'orologio dalla fase successiva. */
  onRegretDefeated(): void {
    this.clearHordeWithShockwave();
    this.hud().showRadioMessage('ai', t().radio.lines.regretDefeated, 3200, false);
    this.openMissionGate();
  }

  /** Chiamato da `GravemindSystem` quando i nodi di tentacoli sono distrutti o il tempo della prova è scaduto. */
  onGravemindFinished(broken: boolean): void {
    this.clearHordeWithShockwave();
    if (broken) this.worldDrops.spawnSupplyChest(this.player.x + 70, this.player.y, true);
    this.hud().showRadioMessage('ai', broken ? t().radio.lines.gravemindBroken : t().radio.lines.gravemindSurvived, 3200, false);
    this.openMissionGate();
  }

  /** L'orologio è fermo alla fine di una fase `untilBoss`. */
  isMissionGateReached(): boolean {
    const phase = this.getCurrentPhase();
    return Boolean(phase.untilBoss) && this.missionMs >= phase.endSec * 1000 - 1;
  }

  /** Chiude la fase `untilBoss` in corso e passa subito alla successiva, prima che l'orologio si blocchi di nuovo. */
  private openMissionGate(): void {
    this.missionMs = this.getCurrentPhase().endSec * 1000;
    this.updatePhases(0);
  }

  /** Chiamato da `TartarusSystem` alla sconfitta del boss finale di Halo 2. */
  onTartarusDefeated(): void {
    this.clearHordeWithShockwave();
    this.hud().showRadioMessage('johnson', t().radio.lines.tartarusDefeated, 4500, false);
    this.time.delayedCall(2200, () => this.triggerVictory());
  }

  /** Chiamato da `CustodianSystem` alla morte del boss: avvia subito i 45s di Fuga ed Estrazione. */
  onCustodianDefeated(): void {
    this.finalEscapeStarted = true;
    this.escape.start(this.player.x, this.player.y);
    this.events.emit('finalEscapeStarted');
    this.events.emit('bossPhaseReady');
  }

  /** Vittoria: ferma emergenza/fisica, avvia FX di celebrazione e apre la schermata `MISSIONE COMPLETATA`. */
  triggerVictory(): void {
    if (this.isGameOver || this.isVictory) return;
    this.isVictory = true;
    this.isGameOver = true;
    sfx.stopShieldRecharge();
    music.stop(0.6);
    this.wasRecharging = false;
    this.atmosphere.setEmergencyPulse(false);
    this.physics.pause();
    sfx.playVictory();
    this.cameras.main.flash(280, 90, 255, 150);
    this.spawnRingBurst(this.player.x, this.player.y, 0x5dff7a, 3);
    this.spawnDeathBurst(this.player.x, this.player.y, 0x5dff7a, 24);
    this.spawnDeathBurst(this.player.x, this.player.y, 0x4fd8ff, 20);
    this.extraWeapons.hideOnGameOver();
    this.arsenal.hideOnGameOver();
    this.weaponFx.clear();
    this.custodian.hideOnGameOver();
    this.regret.hideOnGameOver();
    this.gravemind.hideOnEnd();
    this.tartarus.hideOnEnd();
    this.scarab.hideOnEnd();
    this.cairoBomb.hideOnEnd();
    this.factions.hideOnEnd();
    const saveRes = recordMatchEnd({
      kills: this.kills,
      survivalMs: this.elapsed,
      victory: true,
      campaignId: this.campaign.status === 'playable' ? this.activeCampaignId : undefined,
    });
    this.time.delayedCall(700, () =>
      this.hud().showVictory({
        time: this.elapsed,
        level: this.level,
        kills: this.kills,
        creditsEarned: saveRes.creditsEarned,
        newlyUnlockedCharacters: saveRes.newlyUnlockedCharacters,
      }),
    );
  }

  /** Sconfitta per scadenza dei 45s della fuga: esplosione del reattore e Game Over con sottotitolo dedicato. */
  triggerEscapeTimeout(): void {
    if (this.isGameOver || this.isVictory) return;
    sfx.playExplosion();
    this.cameras.main.flash(420, 255, 65, 45);
    this.cameras.main.shake(480, 0.016);
    this.gameOver(t().gameOver.timeoutSubtitle);
  }

  getCurrentPhase(): PhaseConfig {
    return this.campaign.phases[this.currentPhaseIndex] ?? this.campaign.phases[0];
  }

  /** Fa avanzare l'orologio di missione senza superare la fine di una fase `untilBoss` ancora aperta. */
  private advanceMission(ms: number): void {
    const gate = this.campaign.phases.find((p, i) => i >= this.currentPhaseIndex && p.untilBoss);
    this.missionMs = Math.min(this.missionMs + ms, gate ? gate.endSec * 1000 - 1 : Infinity);
  }

  /**
   * Gestisce il passaggio tra le fasi temporali (`campaign.phases`) e l'esecuzione
   * degli eventi scriptati (messaggi radio, mini-boss Hunter, arrivo Custode, tradimento e pausa pre-boss).
   */
  private updatePhases(dms: number): void {
    const sec = this.missionMs / 1000;
    while (
      this.currentPhaseIndex + 1 < this.campaign.phases.length &&
      sec >= this.campaign.phases[this.currentPhaseIndex + 1].startSec
    ) {
      this.currentPhaseIndex++;
      const next = this.campaign.phases[this.currentPhaseIndex];
      this.spawnPauseRemaining = next.spawnPauseMs;
      this.spawnCd = Math.max(this.spawnCd, next.spawnPauseMs > 0 ? 150 : 0);
      this.atmosphere.transitionTo(next.atmosphere, next.transitionMs);
      this.applyFloor(next);
      this.hud().showMessage(t().phases[next.key].banner, next.key === 'flood' ? 0xc8f05a : 0x8fd6f0);
      this.events.emit('phaseChanged', next);
    }

    const phase = this.getCurrentPhase();
    for (const ev of phase.events) {
      if (sec < ev.atSec || this.triggeredEvents.has(ev.id)) continue;
      this.triggeredEvents.add(ev.id);
      if (ev.type === 'miniBoss' && ev.kind) {
        const p = this.ringPoint(680);
        this.spawnEnemy(ev.kind, p.x, p.y);
        this.hud().showMessage(t().messages.hunterIncoming, 0x42ff6a);
        this.cameras.main.shake(180, 0.005);
      } else if (ev.type === 'custodianArrive') {
        this.custodian.spawnAsAlly();
      } else if (ev.type === 'regretArrive') {
        this.regret.spawn();
      } else if (ev.type === 'gravemindArrive') {
        this.gravemind.start();
      } else if (ev.type === 'rebelsArrive') {
        this.factions.start();
      } else if (ev.type === 'rebelsStop') {
        this.factions.stopReinforcements();
      } else if (ev.type === 'cairoBombArrive') {
        this.cairoBomb.start();
      } else if (ev.type === 'scarabPass') {
        this.scarab.start();
      } else if (ev.type === 'tartarusArrive') {
        this.bossPhaseTriggered = true;
        this.factions.clearAllies();
        this.clearHordeWithShockwave();
        this.shield = this.maxShield;
        this.tartarus.spawn();
        this.hud().showRadioMessage('johnson', t().radio.lines.tartarusArrive, 5200, false);
        return;
      } else if (ev.type === 'betrayalTwist' && !this.bossPhaseTriggered) {
        this.triggerBossPhase();
      } else if (ev.type === 'radio' && ev.speaker && ev.radioKey) {
        this.hud().showRadioMessage(ev.speaker, t().radio.lines[ev.radioKey], ev.durationMs ?? 4500);
      }
    }

    if (this.spawnPauseRemaining > 0) {
      this.spawnPauseRemaining = Math.max(0, this.spawnPauseRemaining - dms);
    }

    if (this.preBossPauseRemaining > 0) {
      this.preBossPauseRemaining = Math.max(0, this.preBossPauseRemaining - dms);
      if (this.preBossPauseRemaining <= 0) {
        this.custodian.triggerBetrayal();
      }
    }
  }

  /**
   * Campiona un tipo di nemico dalla fase corrente in base ai pesi interpolati nel tempo.
   * Esclude automaticamente i nemici che hanno raggiunto `maxActive` o sono in `minSpawnIntervalMs`
   * (es. limita gli Hunter naturali a max 2 simultanei in Fase 2).
   */
  private samplePhaseEnemy(phase: PhaseConfig, sec: number): EnemyKind | null {
    const eligible = phase.enemies.filter((entry) => {
      if (sec < entry.startSec) return false;
      const cfg = ENEMY_DEFS[entry.kind];
      if (cfg.minSpawnIntervalMs) {
        const last = this.lastEnemySpawnAt[entry.kind];
        if (last !== undefined && this.elapsed - last < cfg.minSpawnIntervalMs) return false;
      }
      if (cfg.maxActive !== undefined) {
        let count = 0;
        for (const o of this.enemies.getChildren()) {
          if (o.active && ((o as Sprite).getData('def') as EnemyDef | undefined)?.kind === entry.kind) {
            count++;
            if (count >= cfg.maxActive) return false;
          }
        }
      }
      return true;
    });
    if (!eligible.length) return null;
    const span = Math.max(1, (Number.isFinite(phase.endSec) ? phase.endSec : phase.startSec + 180) - phase.startSec);
    const prog = Phaser.Math.Clamp((sec - phase.startSec) / span, 0, 1);
    const weights = eligible.map((entry) => Math.max(0.01, Phaser.Math.Linear(entry.weightStart, entry.weightEnd, prog)));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < eligible.length; i++) {
      r -= weights[i];
      if (r <= 0) return eligible[i].kind;
    }
    return eligible[eligible.length - 1].kind;
  }

  private updateSpawning(dms: number): void {
    if (this.bossPhaseTriggered || this.spawnPauseRemaining > 0) return;
    const phase = this.getCurrentPhase();
    const sp = phase.spawning;
    if (sp.batchEnd <= 0 || phase.enemies.length === 0) return;

    const sec = this.missionMs / 1000;
    const span = Math.max(1, (Number.isFinite(phase.endSec) ? phase.endSec : phase.startSec + 180) - phase.startSec);
    const prog = Phaser.Math.Clamp((sec - phase.startSec) / span, 0, 1);

    this.spawnCd -= dms;
    if (this.spawnCd <= 0) {
      this.spawnCd = Math.max(sp.minIntervalMs, Phaser.Math.Linear(sp.baseIntervalMs, sp.minIntervalMs, prog));
      const batch = Math.max(1, Math.round(Phaser.Math.Linear(sp.batchStart, sp.batchEnd, prog)));
      for (let i = 0; i < batch; i++) {
        const kind = this.samplePhaseEnemy(phase, sec);
        if (!kind) continue;
        const swarm = ENEMY_DEFS[kind].swarmCount ?? 1;
        const p = this.ringPoint();
        for (let k = 0; k < swarm; k++) {
          const off = swarm > 1 ? 46 : 0;
          this.spawnEnemy(kind, p.x + Phaser.Math.FloatBetween(-off, off), p.y + Phaser.Math.FloatBetween(-off, off));
        }
      }
    }

    if (this.elapsed >= this.nextWave) {
      this.nextWave += BALANCE.spawning.waveIntervalMs;
      if (sp.waveCount <= 0) return;
      const n = sp.waveCount;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const kind = this.samplePhaseEnemy(phase, sec);
        if (kind) {
          this.spawnEnemy(
            kind,
            this.player.x + Math.cos(a) * BALANCE.spawning.waveRingRadius,
            this.player.y + Math.sin(a) * BALANCE.spawning.waveRingRadius,
          );
        }
      }
      const msg =
        phase.key === 'flood'
          ? t().messages.waveFlood
          : phase.key === 'landing' && sec >= 90
            ? t().messages.waveJackal
            : phase.key === 'resistance'
              ? t().messages.waveElite
              : phase.key === 'cairo'
                ? t().messages.waveCairo
                : phase.key === 'newMombasa'
                  ? t().messages.waveNewMombasa
                  : phase.key === 'deltaHalo'
                    ? t().messages.waveDeltaHalo
                    : phase.key === 'regret'
                      ? t().messages.waveRegret
                      : phase.key === 'highCharity'
                        ? t().messages.waveBrute
                        : phase.key === 'highCharityFlood'
                          ? t().messages.waveHighCharityFlood
                          : t().messages.waveIncoming;
      const msgColor =
        phase.key === 'flood' || phase.key === 'highCharityFlood'
          ? 0xc8f05a
          : phase.key === 'cairo'
            ? 0x7ce6ff
            : phase.key === 'newMombasa'
            ? 0xffb46b
            : phase.key === 'deltaHalo'
              ? 0x8ff0c8
              : phase.key === 'regret'
                ? 0xffcc4d
                : 0xff6a5a;
      this.hud().showMessage(msg, msgColor);
    }
  }

  /**
   * Ricalcola conteggi e bonus dei 4 Set di Archetipo in base alle armi in `weaponOrder`.
   * Se `notify = true` mostra un toast HUD quando un Set raggiunge 2/3 o 3/3.
   */
  refreshSynergies(notify = false): void {
    const prev = this.synergyStatus;
    const next = computeArchetypeStatus(this.weaponOrder);
    this.synergyStatus = next;
    this.synergyMods = computeSynergyModifiers(next);
    if (notify) {
      for (const id of ARCHETYPE_ORDER) {
        if (next[id].tier > prev[id].tier && next[id].tier > 0) {
          this.hud().showMessage(
            t().messages.setActivated(t().archetypes[id].name, next[id].count),
            ARCHETYPE_COLORS[id].color,
          );
        }
      }
    }
  }

  getEffectiveCooldownMul(): number {
    return Math.max(BALANCE.player.minCooldownMul, this.stats.cooldownMul * this.synergyMods.techGlobalCdrMul);
  }

  grantTemporarySpeedBoost(mul: number, durationMs: number): void {
    this.speedBoostMul = Math.max(this.speedBoostMul, mul);
    this.speedBoostUntil = Math.max(this.speedBoostUntil, this.elapsed + durationMs);
  }

  applyEnemySlow(e: Sprite, factor: number, durationMs: number): void {
    if (!e.active) return;
    const def = e.getData('def') as EnemyDef;
    if (e.getData('invulnerable')) {
      const fxUntil = (e.getData('invulnFxUntil') as number) ?? 0;
      if (this.elapsed >= fxUntil) {
        e.setData('invulnFxUntil', this.elapsed + 160);
        e.setTintFill(0x4fd8ff);
        e.setData('flashUntil', this.elapsed + 65);
        this.shardFx.setParticleTint([0x4fd8ff, 0xffffff]);
        this.shardFx.explode(2, e.x, e.y);
        this.spawnShieldDeflectText(e.x, e.y - def.displayH * 0.45);
      }
      return;
    }
    const clampedFactor = def.isCustomBoss ? Math.max(0.8, factor) : Phaser.Math.Clamp(factor, 0.35, 1);
    const curUntil = (e.getData('slowUntil') as number) ?? 0;
    const curFactor = this.elapsed < curUntil ? ((e.getData('slowFactor') as number) ?? 1) : 1;
    e.setData('slowFactor', Math.min(curFactor, clampedFactor));
    e.setData('slowUntil', Math.max(curUntil, this.elapsed + durationMs));
  }

  knockbackEnemy(e: Sprite, dirX: number, dirY: number, force: number): void {
    if (!e.active) return;
    const def = e.getData('def') as EnemyDef;
    if (e.getData('invulnerable')) {
      const fxUntil = (e.getData('invulnFxUntil') as number) ?? 0;
      if (this.elapsed >= fxUntil) {
        e.setData('invulnFxUntil', this.elapsed + 160);
        e.setTintFill(0x4fd8ff);
        e.setData('flashUntil', this.elapsed + 65);
        this.shardFx.setParticleTint([0x4fd8ff, 0xffffff]);
        this.shardFx.explode(2, e.x, e.y);
        this.spawnShieldDeflectText(e.x, e.y - def.displayH * 0.45);
      }
      return;
    }
    if (def.isCustomBoss) return;
    const resist = def.isMiniBoss ? 0.35 : def.radius >= 24 ? 0.6 : 1;
    const len = Math.hypot(dirX, dirY);
    if (len < 0.001) return;
    const push = force * resist * 0.28;
    e.x += (dirX / len) * push;
    e.y += (dirY / len) * push;
  }

  reduceHeavyCooldowns(ms: number): void {
    if (ms <= 0) return;
    if (this.elapsed - this.lastHeavyCdrAt < BALANCE.archetypes.heavy.tier2KillCdrMinGapMs) return;
    this.lastHeavyCdrAt = this.elapsed;
    this.extraWeapons.reduceHeavyCooldown(ms);
    this.arsenal.reduceHeavyCooldown(ms);
  }

  /**
   * Infligge danni a un nemico (pipeline centralizzata):
   * - Applica Vulnerabile (+20%, Plasma 3/3), Critico (Visore VISR + Cinetico 2/3) e bonus scudi Plasma/EMP.
   * - Alla rottura dello scudo, se `unshieldedTex` è definito (es. `drone2shield` → `drone2`),
   *   sostituisce lo sprite e ricalcola scala/hitbox circolare.
   * - Gestisce Schegge Critiche (Cinetico 3/3), applicazione Vulnerabile (Plasma 3/3) e CDR Pesante (3/3).
   */
  damageEnemy(e: Sprite, dmg: number, source: DamageSource = 'bullet', opts?: DamageOptions): void {
    if (!e.active) return;
    const def = e.getData('def') as EnemyDef;
    if (e.getData('invulnerable')) {
      const fxUntil = (e.getData('invulnFxUntil') as number) ?? 0;
      if (this.elapsed >= fxUntil) {
        e.setData('invulnFxUntil', this.elapsed + 160);
        e.setTintFill(0x4fd8ff);
        e.setData('flashUntil', this.elapsed + 65);
        this.shardFx.setParticleTint([0x4fd8ff, 0xffffff]);
        this.shardFx.explode(2, e.x, e.y);
        this.spawnShieldDeflectText(e.x, e.y - def.displayH * 0.45);
      }
      return;
    }
    const vulnUntil = (e.getData('vulnerableUntil') as number) ?? 0;
    const vulnMul = this.elapsed < vulnUntil ? BALANCE.archetypes.plasma.tier2VulnerableMul : 1;

    const critChance = Math.min(
      0.95,
      this.stats.critChance + this.synergyMods.bonusCritChance + (opts?.bonusCritChance ?? 0),
    );
    const isCrit = Boolean(opts?.forceCrit) || Math.random() < critChance;
    const finalDmg = dmg * vulnMul * (isCrit ? this.stats.critMul : 1);

    let remaining = finalDmg;
    let shieldHp = (e.getData('shieldHp') as number) ?? 0;

    if (shieldHp > 0) {
      const shieldMul =
        (opts?.shieldDmgMul ?? 1) * (opts?.weaponArchetype === 'plasma' ? this.synergyMods.plasmaShieldDmgMul : 1);
      const effShieldDmg = remaining * shieldMul;
      const absorbed = Math.min(shieldHp, effShieldDmg);
      shieldHp -= absorbed;
      remaining = Math.max(0, remaining - absorbed / Math.max(1, shieldMul));
      e.setData('shieldHp', shieldHp);
      e.setTintFill(0x4fd8ff);
      e.setScale((e.getData('baseScale') as number) * 1.07);
      e.setData('flashUntil', this.elapsed + 75);
      this.shardFx.setParticleTint([0x4fd8ff, 0xffffff]);
      this.shardFx.explode(3, e.x, e.y);
      if (shieldHp <= 0) {
        this.ringFx.setParticleTint(0x4fd8ff);
        this.ringFx.explode(1, e.x, e.y);
        if (def.unshieldedTex && e.texture.key !== def.unshieldedTex) {
          e.setTexture(def.unshieldedTex);
          const src = this.textures.get(def.unshieldedTex).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
          const nextScale = def.displayH / src.height;
          e.setData('baseScale', nextScale);
          e.setScale(nextScale * 1.07);
          const unscaledR = def.radius / nextScale;
          e.setCircle(unscaledR, src.width / 2 - unscaledR, src.height / 2 - unscaledR);
        }
      }
      if (remaining <= 0) {
        this.spawnDamageNumber(e.x, e.y - def.displayH * 0.45, absorbed, source, false, isCrit);
        return;
      }
    }

    const ex = e.x;
    const ey = e.y;
    const hp = (e.getData('hp') as number) - remaining;
    e.setData('hp', hp);
    e.setTintFill(0xffffff);
    e.setScale((e.getData('baseScale') as number) * 1.09);
    e.setData('flashUntil', this.elapsed + 85);

    if (opts?.weaponArchetype === 'plasma' && this.synergyMods.plasmaVulnerableEnabled && hp > 0) {
      e.setData(
        'vulnerableUntil',
        this.elapsed + BALANCE.archetypes.plasma.tier2VulnerableMs * this.stats.durationMul,
      );
    }

    const killed = hp <= 0;
    this.spawnDamageNumber(ex, ey - def.displayH * 0.45, finalDmg, source, killed, isCrit);
    if (killed) {
      this.killEnemy(e);
      if (opts?.weaponArchetype === 'heavy' && this.synergyMods.heavyKillCdrMs > 0) {
        this.reduceHeavyCooldowns(this.synergyMods.heavyKillCdrMs);
      }
    }

    if (isCrit && !opts?.noSplinter && this.synergyMods.critSplinterEnabled) {
      const r2 = BALANCE.archetypes.kinetic.tier2SplinterRadius ** 2;
      const splinterDmg = finalDmg * BALANCE.archetypes.kinetic.tier2SplinterDmgMul;
      let hitCount = 0;
      for (const obj of this.enemies.getChildren().slice()) {
        const other = obj as Sprite;
        if (!other.active || other === e) continue;
        if ((other.x - ex) ** 2 + (other.y - ey) ** 2 <= r2) {
          this.damageEnemy(other, splinterDmg, source, { noSplinter: true });
          hitCount++;
          if (hitCount >= 3) break;
        }
      }
    }
  }

  /** Danno inflitto da un'altra fazione o da un alleato Separatista: niente critici, numeri né uccisioni per il giocatore. */
  damageEnemyByFaction(e: Sprite, dmg: number): void {
    if (!e.active || e.getData('invulnerable')) return;
    const hp = (e.getData('hp') as number) - dmg;
    e.setData('hp', hp);
    if (hp <= 0) this.killEnemy(e, false);
  }

  private killEnemy(e: Sprite, creditPlayer = true): void {
    const def = e.getData('def') as EnemyDef;
    const ex = e.x;
    const ey = e.y;
    const isFlood = def.kind.startsWith('flood') || def.faction === 'flood';
    // Sui Flood evitiamo particellari e cerchio esplosivo per non appesantire le GPU mobile in Fase 3/Fuga/Alta Opera
    if (!isFlood) {
      this.deathFx.setParticleTint(def.color);
      const hexCount = def.isMiniBoss ? 34 : def.radius >= 24 ? 22 : def.radius >= 17 ? 14 : 10;
      const shardCount = def.isMiniBoss ? 26 : def.radius >= 24 ? 18 : def.radius >= 17 ? 11 : 7;
      this.deathFx.explode(hexCount, ex, ey);
      this.shardFx.setParticleTint([def.color, 0xffffff]);
      this.shardFx.explode(shardCount, ex, ey);
      if (def.isMiniBoss) {
        this.ringFx.setParticleTint(def.color);
        this.ringFx.explode(3, ex, ey);
        this.cameras.main.shake(220, 0.007);
      } else if (def.radius >= 17) {
        this.ringFx.setParticleTint(def.color);
        this.ringFx.explode(1, ex, ey);
      }
    }

    if (def.splitCount && def.splitCount > 0) {
      if (!isFlood) {
        const blastR = def.splitBlastRadius ?? 64;
        const ring = this.add
          .circle(ex, ey, blastR, 0xc8e842, 0.28)
          .setStrokeStyle(3, 0xd9ff5a, 0.9)
          .setDepth(9)
          .setBlendMode(Phaser.BlendModes.ADD);
        ring.setScale(0.25);
        this.tweens.add({
          targets: ring,
          scale: 1.05,
          alpha: 0,
          duration: 280,
          ease: 'Cubic.easeOut',
          onComplete: () => ring.destroy(),
        });
      }
      sfx.playExplosion();
      const count = def.splitCount;
      this.time.delayedCall(60, () => {
        if (this.isGameOver || this.bossPhaseTriggered) return;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
          const r = Phaser.Math.FloatBetween(24, 38);
          this.spawnEnemy('floodInfection', ex + Math.cos(a) * r, ey + Math.sin(a) * r);
        }
      });
    }

    if (def.kind === 'custodian') {
      this.kills++;
      e.destroy();
      this.custodian.onDefeated(ex, ey);
      return;
    }

    if (def.kind === 'regret') {
      this.kills++;
      e.destroy();
      this.regret.onDefeated(ex, ey);
      return;
    }

    if (def.kind === 'gravemindTendril') this.gravemind.onTendrilBroken(e, ex, ey);
    if (def.kind === 'tartarus') {
      this.kills++;
      e.destroy();
      this.tartarus.onDefeated(ex, ey);
      return;
    }

    const gemChance = BALANCE.enemies.types[def.kind].gemDropChance;
    if (Math.random() < gemChance) this.spawnGem(ex, ey, def.xp);
    this.worldDrops.maybeDropFromEnemy(ex, ey, def.kind);
    if (creditPlayer) this.kills++;
    e.destroy();
  }

  /**
   * Verifica se il nemico è entrato nel viewport visibile della camera (compensa lo zoom mobile 1.35x),
   * evitando che le armi sparino a bersagli ancora fuori dallo schermo.
   */
  isEnemyOnScreen(e: Sprite, inset = 6): boolean {
    const view = this.cameras.main.worldView;
    if (view.width <= 0 || view.height <= 0) return true;
    return (
      e.x >= view.x + inset &&
      e.x <= view.right - inset &&
      e.y >= view.y + inset &&
      e.y <= view.bottom - inset
    );
  }

  nearestEnemy(range: number, onScreenOnly = true): Sprite | null {
    let best: Sprite | null = null;
    let bestD = range * range;
    const px = this.player.x;
    const py = this.player.y;
    for (const obj of this.enemies.getChildren()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      if (onScreenOnly && !this.isEnemyOnScreen(e)) continue;
      const d = (e.x - px) ** 2 + (e.y - py) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  randomEnemyNear(range: number, onScreenOnly = true): Sprite | null {
    const r2 = range * range;
    const list = (this.enemies.getChildren() as Sprite[]).filter(
      (e) =>
        e.active &&
        (!onScreenOnly || this.isEnemyOnScreen(e)) &&
        (e.x - this.player.x) ** 2 + (e.y - this.player.y) ** 2 < r2,
    );
    return list.length ? Phaser.Utils.Array.GetRandom(list) : null;
  }

  // --------------------------------------------------------------- weapons
  /** Fa pulsare nell'inventario l'icona dell'arma che ha appena agito. */
  notifyWeaponFired(id: WeaponId): void {
    this.hud().flashWeaponSlot(id);
  }

  private updateWeapon(dms: number): void {
    if (!(this.upgradeLevels.ma5 ?? 0)) return;
    this.fireCd -= dms;
    if (this.fireCd > 0) return;
    const target = this.nearestEnemy(FIRE_RANGE);
    if (!target) {
      this.fireCd = 0;
      return;
    }
    this.fireCd = (1000 / (this.stats.fireRate * this.synergyMods.kineticCadenceMul)) * this.getEffectiveCooldownMul();
    const base = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    this.trailFx.setParticleTint(this.evolvedWeapons.ma5 ? 0x6be8ff : 0xffe082);
    this.trailFx.explode(3, this.player.x + Math.cos(base) * 24, this.player.y + Math.sin(base) * 24);
    sfx.playShoot(this.stats.projectiles);
    this.notifyWeaponFired('ma5');
    const n = this.stats.projectiles;
    for (let i = 0; i < n; i++) {
      this.fireBullet(base + (i - (n - 1) / 2) * 0.14 + Phaser.Math.FloatBetween(-0.03, 0.03));
    }
  }

  private fireBullet(a: number): void {
    const cfg = BALANCE.weapons.ma5;
    const sx = this.player.x + Math.cos(a) * 22;
    const sy = this.player.y + Math.sin(a) * 22;
    const evolved = Boolean(this.evolvedWeapons.ma5);
    const tex = evolved ? 'plasmaBullet' : 'bullet';
    const b = this.bullets.get(sx, sy, tex) as Sprite | null;
    if (!b) return;
    b.setTexture(tex);
    b.enableBody(true, sx, sy, true, true);
    b.setCircle(evolved ? 6 : 5, evolved ? 5 : 8, -2);
    b.setRotation(a).setDepth(6);
    this.physics.velocityFromRotation(a, evolved ? cfg.evolvedBulletSpeed : BULLET_SPEED, (b.body as Body).velocity);
    b.setData({
      life: (evolved ? cfg.evolvedBulletLifeMs : BULLET_LIFE) * this.stats.durationMul,
      pierce: evolved ? cfg.evolvedPierce : 1,
      hitSet: new Set<object>(),
      evolved,
    });
  }

  private updateBullets(dms: number): void {
    for (const obj of this.bullets.getChildren()) {
      const b = obj as Sprite;
      if (!b.active) continue;
      const life = (b.getData('life') as number) - dms;
      b.setData('life', life);
      if (life <= 0) b.disableBody(true, true);
    }
  }

  private onBulletHit(b: Sprite, e: Sprite): void {
    if (!b.active || !e.active) return;
    const hitSet = b.getData('hitSet') as Set<object> | undefined;
    if (hitSet?.has(e)) return;
    hitSet?.add(e);
    const evolved = Boolean(b.getData('evolved'));
    this.shardFx.setParticleTint(evolved ? [0x4fd8ff, 0xffd35a, 0xffffff] : [0xffd35a, 0xfff3c0]);
    this.shardFx.explode(evolved ? 6 : 4, b.x, b.y);
    this.hitFx.setParticleTint(evolved ? 0x6be8ff : 0xffe9a0);
    this.hitFx.explode(3, b.x, b.y);
    const dmgMul = evolved ? BALANCE.weapons.ma5.evolvedBulletDamageMul : 1;
    this.damageEnemy(e, BULLET_DAMAGE * this.stats.damageMul * dmgMul, evolved ? 'plasma' : 'bullet', {
      weaponArchetype: 'kinetic',
    });
    const pierce = ((b.getData('pierce') as number) ?? 1) - 1;
    b.setData('pierce', pierce);
    if (pierce <= 0) b.disableBody(true, true);
  }

  private updateGrenades(dms: number): void {
    const cfg = BALANCE.weapons.grenade;
    const lvl = this.upgradeLevels.grenade ?? 0;
    if (!lvl) return;
    this.grenadeCd -= dms;
    if (this.grenadeCd > 0) return;
    const first = this.randomEnemyNear(cfg.range);
    if (!first) {
      this.grenadeCd = 200;
      return;
    }
    const baseGrenadeCd = this.evolvedWeapons.grenade
      ? Math.max(cfg.evolvedCooldownMinMs, cfg.evolvedCooldownBaseMs - lvl * cfg.evolvedCooldownPerLvlMs)
      : Math.max(cfg.cooldownMinMs, cfg.cooldownBaseMs - lvl * cfg.cooldownPerLvlMs);
    this.grenadeCd = baseGrenadeCd * this.getEffectiveCooldownMul();
    this.notifyWeaponFired('grenade');
    const count = this.evolvedWeapons.grenade ? cfg.evolvedThrowCount : lvl >= cfg.doubleThrowLevel ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const target = i === 0 ? first : this.randomEnemyNear(cfg.range) ?? first;
      this.throwGrenade(target.x, target.y, lvl);
    }
  }

  private throwGrenade(tx: number, ty: number, lvl: number): void {
    const cfg = BALANCE.weapons.grenade;
    const g = this.add.image(this.player.x, this.player.y, 'grenade').setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    const dur = cfg.flightMs;
    this.tweens.add({
      targets: g,
      x: tx,
      y: ty,
      angle: 540,
      duration: dur,
      ease: 'Sine.easeOut',
      onUpdate: () => {
        if (Math.random() < 0.45) {
          this.trailFx.setParticleTint(this.evolvedWeapons.grenade ? 0xffd35a : 0x6be2ff);
          this.trailFx.explode(1, g.x, g.y);
        }
      },
    });
    this.tweens.add({ targets: g, scale: 1.7, duration: dur / 2, yoyo: true, ease: 'Sine.easeOut' });
    this.time.delayedCall(dur, () => {
      g.destroy();
      const evolved = Boolean(this.evolvedWeapons.grenade);
      const radius = (cfg.radiusBase + lvl * cfg.radiusPerLvl) * this.stats.areaMul * this.synergyMods.plasmaAreaMul;
      const dmg = (cfg.damageBase + lvl * cfg.damagePerLvl) * this.stats.damageMul;
      if (evolved) {
        this.spawnGravityWell(
          tx,
          ty,
          radius * cfg.gravityPullRadiusMul,
          radius * cfg.gravityExplodeRadiusMul,
          dmg * cfg.gravityDamageMul,
        );
      } else {
        this.explode(tx, ty, radius, dmg, 0x4fa8ff);
      }
    });
  }

  spawnGravityWell(x: number, y: number, pullRadius: number, explodeRadius: number, dmg: number): void {
    sfx.playGravityPull();
    const gfx = this.add.graphics().setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
    this.gravityWells.push({
      x,
      y,
      pullRadius,
      explodeRadius,
      dmg,
      age: 0,
      duration: BALANCE.weapons.grenade.gravityDurationSec * this.stats.durationMul,
      gfx,
    });
  }

  private updateGravityWells(dt: number): void {
    for (let i = this.gravityWells.length - 1; i >= 0; i--) {
      const w = this.gravityWells[i];
      w.age += dt;
      const progress = Math.min(1, w.age / w.duration);
      const g = w.gfx;
      g.clear();
      const swirlR = w.pullRadius * (1 - progress * 0.55);
      // Singolarità: bracci a spirale che si stringono, nessun cerchio pieno
      for (let arm = 0; arm < 5; arm++) {
        const a0 = this.time.now / 160 + (arm * Math.PI * 2) / 5;
        const pts: Phaser.Math.Vector2[] = [];
        for (let j = 0; j <= 9; j++) {
          const f = j / 9;
          pts.push(new Phaser.Math.Vector2(w.x + Math.cos(a0 - f * 2.3) * swirlR * f, w.y + Math.sin(a0 - f * 2.3) * swirlR * f));
        }
        g.lineStyle(6, 0x7c3aed, 0.35 + progress * 0.25);
        g.strokePoints(pts);
        g.lineStyle(2, arm % 2 ? 0x6be8ff : 0xc79bff, 0.9);
        g.strokePoints(pts);
      }
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(w.x, w.y, 5 + progress * 7);

      // Pull enemies toward the singularity
      const pr2 = w.pullRadius * w.pullRadius;
      for (const obj of this.enemies.getChildren()) {
        const e = obj as Sprite;
        if (!e.active) continue;
        const dx = w.x - e.x;
        const dy = w.y - e.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < pr2 && d2 > 64) {
          const d = Math.sqrt(d2);
          const pull = BALANCE.weapons.grenade.gravityPullSpeed * (1 + (1 - d / w.pullRadius) * 0.6);
          e.x += (dx / d) * pull * dt;
          e.y += (dy / d) * pull * dt;
        }
      }

      if (w.age >= w.duration) {
        w.gfx.destroy();
        this.gravityWells.splice(i, 1);
        this.explode(w.x, w.y, w.explodeRadius, w.dmg, 0xaa66ff);
      }
    }
  }

  private explode(x: number, y: number, radius: number, dmg: number, color = 0x4fa8ff): void {
    sfx.playExplosion();
    this.cameras.main.shake(150, 0.0055);
    this.weaponFx.plasmaBurst(x, y, radius, color);
    this.shardFx.setParticleTint([color, 0x8fe9ff, 0xffffff]);
    this.shardFx.explode(18, x, y);
    this.deathFx.setParticleTint([color, 0x7ef2ff]);
    this.deathFx.explode(14, x, y);

    for (const obj of this.enemies.getChildren().slice()) {
      const e = obj as Sprite;
      if (!e.active) continue;
      const r = radius + (e.getData('def') as EnemyDef).radius;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 < r * r) {
        this.damageEnemy(e, dmg, 'plasma', { weaponArchetype: 'plasma' });
      }
    }
  }

  private updateBlades(dt: number): void {
    const cfg = BALANCE.weapons.blade;
    const lvl = this.upgradeLevels.blade ?? 0;
    if (!lvl) return;
    const evolved = Boolean(this.evolvedWeapons.blade);
    const count = evolved ? cfg.evolvedCount : Math.min(lvl, BALANCE.upgrades.maxLevels.blade);
    while (this.blades.length < count) {
      this.blades.push(this.add.image(0, 0, 'blade').setDepth(9).setBlendMode(Phaser.BlendModes.ADD));
    }
    const radius =
      (evolved ? cfg.evolvedRadius : cfg.radiusBase + lvl * cfg.radiusPerLvl) *
      this.stats.areaMul *
      this.synergyMods.plasmaAreaMul;
    const speed = evolved ? cfg.evolvedSpeed : cfg.speedBase + lvl * cfg.speedPerLvl;
    const dmg = (cfg.damageBase + lvl * cfg.damagePerLvl) * this.stats.damageMul * (evolved ? cfg.evolvedDamageMul : 1);
    this.bladeAngle += speed * dt;

    if (evolved) {
      if (!this.supernovaRing) {
        this.supernovaRing = this.add.graphics().setDepth(8).setBlendMode(Phaser.BlendModes.ADD);
      }
      const rg = this.supernovaRing;
      rg.clear();
      const pulse = 1 + Math.sin(this.elapsed / 120) * 0.04;
      const px = this.player.x;
      const py = this.player.y;
      // Scia delle lame: archi che le seguono, invece di un anello chiuso
      for (let i = 0; i < count; i++) {
        const tip = this.bladeAngle + (i * Math.PI * 2) / count;
        const len = ((Math.PI * 2) / count) * 0.7;
        for (let j = 0; j < 4; j++) {
          rg.lineStyle(10 - j * 2, j ? 0x4fd8ff : 0xffd35a, 0.6 - j * 0.13);
          rg.beginPath();
          rg.arc(px, py, radius * pulse, tip - (len * (j + 1)) / 4, tip - (len * j) / 4, false);
          rg.strokePath();
        }
      }

      this.supernovaTick -= dt * 1000;
      if (this.supernovaTick <= 0) {
        this.supernovaTick = cfg.supernovaTickMs;
        const ringDmg = dmg * cfg.supernovaRingDamageMul;
        for (const obj of this.enemies.getChildren().slice()) {
          const e = obj as Sprite;
          if (!e.active) continue;
          const r = radius + (e.getData('def') as EnemyDef).radius;
          if ((e.x - px) ** 2 + (e.y - py) ** 2 <= r * r) {
            this.damageEnemy(e, ringDmg, 'blade', { weaponArchetype: 'plasma' });
          }
        }
      }
    }

    const enemies = this.enemies.getChildren().slice() as Sprite[];
    for (let i = 0; i < count; i++) {
      const a = this.bladeAngle + (i * Math.PI * 2) / count;
      const bx = this.player.x + Math.cos(a) * radius;
      const by = this.player.y + Math.sin(a) * radius;
      this.blades[i].setPosition(bx, by).setRotation(a + Math.PI / 2);
      for (const e of enemies) {
        if (!e.active) continue;
        const r = cfg.hitRadius + (e.getData('def') as EnemyDef).radius;
        if ((e.x - bx) ** 2 + (e.y - by) ** 2 > r * r) continue;
        if (this.elapsed - (e.getData('bladeHit') as number) < cfg.hitCooldownMs) continue;
        e.setData('bladeHit', this.elapsed);
        this.shardFx.setParticleTint([0x6be8ff, 0xffffff]);
        this.shardFx.explode(6, e.x, e.y);
        this.hitFx.setParticleTint(0x9ff6ff);
        this.hitFx.explode(3, e.x, e.y);
        this.damageEnemy(e, dmg, 'blade', { weaponArchetype: 'plasma' });
      }
    }
  }

  // ------------------------------------------------------- damage numbers
  private initDamagePopups(): void {
    for (let i = 0; i < 80; i++) {
      const text = this.add
        .bitmapText(0, 0, 'damageFont', '', 16)
        .setOrigin(0.5)
        .setDepth(15)
        .setVisible(false)
        .setActive(false);
      this.damagePopups.push({ text, vx: 0, vy: 0, age: 0, life: 0.52, peakScale: 1.05, active: false });
    }
  }

  private spawnShieldDeflectText(x: number, y: number): void {
    if (!this.damagePopups.length) return;
    if (this.damageNumbersThisFrame >= BALANCE.display.maxDamageNumbersPerFrame) return;
    if (!this.cameras.main.worldView.contains(x, y)) return;
    this.damageNumbersThisFrame++;
    let slot = this.damagePopups.find((p) => !p.active);
    if (!slot) {
      slot = this.damagePopups[this.damagePopupCursor];
      this.damagePopupCursor = (this.damagePopupCursor + 1) % this.damagePopups.length;
    }
    slot.vx = Phaser.Math.FloatBetween(-18, 18);
    slot.vy = -68;
    slot.age = 0;
    slot.life = 0.48;
    slot.peakScale = 1.05;
    slot.active = true;
    slot.text
      .setText(t().hud.shieldDeflectFloat)
      .setTint(0x4fd8ff)
      .setPosition(x + Phaser.Math.FloatBetween(-14, 14), y)
      .setAlpha(1)
      .setScale(0.6)
      .setVisible(true)
      .setActive(true);
  }

  private spawnDamageNumber(
    x: number,
    y: number,
    dmg: number,
    source: DamageSource,
    isKill: boolean,
    isCrit = false,
  ): void {
    if (!this.damagePopups.length) return;
    if (this.damageNumbersThisFrame >= BALANCE.display.maxDamageNumbersPerFrame) return;
    if (!this.cameras.main.worldView.contains(x, y)) return;
    this.damageNumbersThisFrame++;
    let slot = this.damagePopups.find((p) => !p.active);
    if (!slot) {
      slot = this.damagePopups[this.damagePopupCursor];
      this.damagePopupCursor = (this.damagePopupCursor + 1) % this.damagePopups.length;
    }
    const color = isCrit
      ? '#ffe45e'
      : source === 'plasma'
        ? '#6be2ff'
        : source === 'blade'
          ? '#b8ffff'
          : source === 'needler'
            ? '#ff7bf2'
            : source === 'laser' || source === 'rocket'
              ? '#ff6a4a'
              : source === 'hammer'
                ? '#ff8599'
                : source === 'sniper'
                  ? '#fff0a0'
                  : source === 'shotgun'
                    ? '#ffcf70'
                    : source === 'emp'
                      ? '#6bb8ff'
                      : source === 'drone' || source === 'turret'
                        ? '#58ffd2'
                        : isKill
                          ? '#ffd35a'
                          : '#fff5cc';
    const label = `${Math.max(1, Math.round(dmg))}${isCrit ? '!' : ''}`;
    const sx = x + Phaser.Math.FloatBetween(-12, 12);
    const sy = y + Phaser.Math.FloatBetween(-6, 4);
    slot.vx = Phaser.Math.FloatBetween(-24, 24);
    slot.vy = isCrit || source === 'plasma' || source === 'laser' || source === 'sniper' ? -82 : -62;
    slot.age = 0;
    slot.life = isCrit || source === 'plasma' || source === 'laser' ? 0.65 : 0.52;
    slot.peakScale = isCrit ? 1.48 : source === 'plasma' || source === 'laser' ? 1.38 : isKill ? 1.2 : 1.05;
    slot.active = true;
    slot.text.setText(label).setTint(parseInt(color.slice(1), 16)).setPosition(sx, sy).setAlpha(1).setScale(0.6).setVisible(true).setActive(true);
  }

  private updateDamagePopups(dt: number): void {
    this.damageNumbersThisFrame = 0;
    for (const p of this.damagePopups) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.text.setVisible(false).setActive(false);
        continue;
      }
      p.text.x += p.vx * dt;
      p.text.y += p.vy * dt;
      p.vy *= Math.pow(0.25, dt);
      const t = p.age / p.life;
      const scale = t < 0.18
        ? Phaser.Math.Linear(0.6, p.peakScale, t / 0.18)
        : Phaser.Math.Linear(p.peakScale, 0.85, (t - 0.18) / 0.82);
      const alpha = t <= 0.55 ? 1 : Phaser.Math.Linear(1, 0, (t - 0.55) / 0.45);
      p.text.setScale(scale).setAlpha(alpha);
    }
  }

  // ------------------------------------------------------------- helpers (FX / pickups)
  spawnFloatingText(x: number, y: number, label: string, color: string): void {
    if (!this.damagePopups.length) return;
    let slot = this.damagePopups.find((p) => !p.active);
    if (!slot) {
      slot = this.damagePopups[this.damagePopupCursor];
      this.damagePopupCursor = (this.damagePopupCursor + 1) % this.damagePopups.length;
    }
    slot.vx = Phaser.Math.FloatBetween(-16, 16);
    slot.vy = -58;
    slot.age = 0;
    slot.life = 0.65;
    slot.peakScale = 1.25;
    slot.active = true;
    slot.text.setText(label).setTint(parseInt(color.slice(1), 16)).setPosition(x, y).setAlpha(1).setScale(0.6).setVisible(true).setActive(true);
  }

  spawnDeathBurst(x: number, y: number, color: number, count: number): void {
    this.deathFx.setParticleTint(color);
    this.deathFx.explode(count, x, y);
  }

  spawnShardBurst(x: number, y: number, tint: number | number[], count: number): void {
    this.shardFx.setParticleTint(tint);
    this.shardFx.explode(count, x, y);
  }

  spawnRingBurst(x: number, y: number, color: number, count: number): void {
    this.ringFx.setParticleTint(color);
    this.ringFx.explode(count, x, y);
  }

  refillShieldFull(): void {
    this.shield = this.maxShield;
    this.lowShieldBeepCd = 0;
    this.wasRecharging = false;
    sfx.stopShieldRecharge();
    this.bubbleFlash = 1;
  }

  showHudMessage(text: string, color: number): void {
    this.hud().showMessage(text, color);
  }

  // ------------------------------------------------------------- XP / gems
  /**
   * Genera una gemma XP. Se il pool (600 gemme) è pieno, fonde il valore XP dentro una gemma
   * già a terra trasformandola in una Super-Gemma fucsia (evita di regalare XP senza raccoglierle).
   */
  spawnGem(x: number, y: number, value: number): void {
    const g = this.gems.get(x, y, 'gem') as Image | null;
    if (!g) {
      // Pool full (600 gems): merge overflow XP into a nearby super-gem instead of granting free XP
      let target: Image | null = null;
      let targetD2 = Infinity;
      let superTarget: Image | null = null;
      let superD2 = 360 * 360;
      let anyTarget: Image | null = null;
      let anyD2 = Infinity;

      for (const obj of this.gems.getChildren()) {
        const cand = obj as Image;
        if (!cand.active) continue;
        const d2 = (cand.x - x) ** 2 + (cand.y - y) ** 2;
        if (d2 < anyD2) {
          anyD2 = d2;
          anyTarget = cand;
        }
        if (cand.getData('magnet')) continue;
        if (cand.getData('super') && d2 < superD2) {
          superD2 = d2;
          superTarget = cand;
        }
        if (d2 < targetD2) {
          targetD2 = d2;
          target = cand;
        }
      }

      const mergeInto = superTarget ?? target ?? anyTarget;
      if (mergeInto) {
        const nextVal = ((mergeInto.getData('value') as number) || 0) + value;
        mergeInto.setData('value', nextVal);
        mergeInto.setData('super', true);
        mergeInto.setTint(0xff4a8a);
        mergeInto.setScale(Math.min(2.1, 1.65 + Math.log10(Math.max(1, nextVal)) * 0.25));
        mergeInto.setDepth(4);
      }
      return;
    }
    g.clearTint();
    if (value >= 10) g.setTint(0xffd35a);
    g.setActive(true).setVisible(true).setPosition(x, y).setDepth(3);
    g.setScale(value >= 10 ? 1.75 : value >= 5 ? 1.5 : value >= 3 ? 1.25 : 1);
    g.setData({ value, magnet: false, speed: 0, super: false });
  }

  private updateGems(dt: number): void {
    const px = this.player.x;
    const py = this.player.y;
    const mr2 = this.stats.magnet * this.stats.magnet;
    for (const obj of this.gems.getChildren()) {
      const g = obj as Image;
      if (!g.active) continue;
      const dx = px - g.x;
      const dy = py - g.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 20 * 20) {
        const val = g.getData('value') as number;
        const isSuper = Boolean(g.getData('super')) || val >= 15;
        if (isSuper) {
          this.trailFx.setParticleTint(0xff6ad5);
          this.trailFx.explode(10, g.x, g.y);
          this.spawnFloatingText(g.x, g.y - 18, `+${val} XP`, '#ff8ae2');
        } else {
          this.trailFx.setParticleTint(0x5ff6ff);
          this.trailFx.explode(4, g.x, g.y);
        }
        this.addXp(val);
        g.clearTint();
        g.setDepth(3);
        this.gems.killAndHide(g);
        continue;
      }
      let magnet = g.getData('magnet') as boolean;
      if (!magnet && d2 < mr2) {
        magnet = true;
        g.setData('magnet', true);
      }
      if (magnet) {
        const sp = Math.min(950, (g.getData('speed') as number) + 1500 * dt);
        g.setData('speed', sp);
        const d = Math.sqrt(d2);
        g.x += (dx / d) * sp * dt;
        g.y += (dy / d) * sp * dt;
      }
    }
  }

  private xpForLevel(l: number): number {
    return Math.floor(BALANCE.xp.base + (l - 1) * BALANCE.xp.perLevelLinear + Math.pow(l - 1, BALANCE.xp.exponent));
  }

  private addXp(v: number): void {
    this.xp += v * this.xpMul;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = this.xpForLevel(this.level);
      this.pendingLevelUps++;
    }
  }

  // ------------------------------------------------------------- inventory
  getInventoryState(): { weapons: InventorySlotData[]; passives: InventorySlotData[] } {
    const weapons: InventorySlotData[] = this.weaponOrder.slice(0, 6).map((id) => ({
      id,
      level: this.upgradeLevels[id] ?? 1,
      evolved: Boolean(this.evolvedWeapons[id]),
      color: getItemColor(id),
    }));
    const passives: InventorySlotData[] = this.passiveOrder.slice(0, 6).map((id) => ({
      id,
      level: this.upgradeLevels[id] ?? 1,
      evolved: false,
      color: getItemColor(id),
    }));
    return { weapons, passives };
  }

  private getWeaponLevel(id: WeaponId): number {
    return this.upgradeLevels[id] ?? 0;
  }

  private getReadyEvolution(): EvolutionRecipe | null {
    for (const r of EVOLUTIONS) {
      if (this.evolvedWeapons[r.weaponId]) continue;
      if (!this.weaponOrder.includes(r.weaponId)) continue;
      const wLvl = this.getWeaponLevel(r.weaponId);
      const pLvl = this.upgradeLevels[r.passiveId] ?? 0;
      if (wLvl >= r.requiredWeaponLevel && pLvl >= r.requiredPassiveLevel) return r;
    }
    return null;
  }

  openSupplyChest(x: number, y: number): void {
    sfx.playChestOpen();
    this.spawnRingBurst(x, y, 0xffd35a, 2);
    this.spawnShardBurst(x, y, [0xffd35a, 0x4fd8ff, 0xffffff], 18);
    const evo = this.getReadyEvolution();
    if (evo) {
      this.evolveWeapon(evo);
      const heal = Math.round(this.maxHp * BALANCE.drops.chestEvolutionHealRatio);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.hud().showMessage(t().messages.chestEvo(evo.evolvedName), 0xffd35a);
      return;
    }
    // Otherwise upgrade a random owned weapon or passive not yet at max level
    const ownedPool = UPGRADES.filter((u) => {
      const lvl = this.upgradeLevels[u.id] ?? 0;
      if (lvl <= 0 || lvl >= u.maxLevel) return false;
      if (u.category === 'weapon' && this.evolvedWeapons[u.id as WeaponId]) return false;
      return true;
    });
    if (ownedPool.length) {
      const def = Phaser.Utils.Array.GetRandom(ownedPool);
      this.applyUpgrade({ def, nextLevel: (this.upgradeLevels[def.id] ?? 0) + 1 });
      this.hud().showMessage(t().messages.chestUpgrade(def.name, this.upgradeLevels[def.id] ?? 1), 0xffd35a);
    } else {
      const heal = Math.round(this.maxHp * BALANCE.drops.chestFallbackHealRatio);
      this.hp = Math.min(this.maxHp, this.hp + heal);
      this.addXp(Math.max(10, Math.round(this.xpToNext * BALANCE.drops.chestFallbackXpRatio)));
      this.hud().showMessage(t().messages.chestBonus(heal), 0xffd35a);
    }
  }

  private evolveWeapon(evo: EvolutionRecipe): void {
    const w = evo.weaponId;
    this.evolvedWeapons[w] = true;
    if (w === 'ma5') {
      this.stats.fireRate *= BALANCE.weapons.ma5.evolvedFireRateMul;
      this.stats.projectiles += BALANCE.weapons.ma5.evolvedProjectilesAdd;
      this.stats.damageMul += BALANCE.weapons.ma5.evolvedDamageAdd;
    } else if (w === 'grenade') {
      this.grenadeCd = 0;
    } else if (w === 'blade') {
      this.supernovaTick = 0;
    } else if (w === 'needler' || w === 'spartanLaser' || w === 'drone') {
      this.extraWeapons.resetCooldowns(w);
    } else if (
      w === 'shotgun' ||
      w === 'sniper' ||
      w === 'rocket' ||
      w === 'hammer' ||
      w === 'turret' ||
      w === 'powerDrain'
    ) {
      this.arsenal.resetCooldowns(w);
    }
    this.lastChangedItemId = w;
    this.inventoryVersion++;
  }

  // -------------------------------------------------------------- level up
  /** Potenziamenti proponibili ora, esclusa l'eventuale evoluzione pronta (che ha una carta sua). */
  private getUpgradePool(evo: EvolutionRecipe | null): UpgradeDef[] {
    return UPGRADES.filter((u) => {
      if (evo && u.id === evo.weaponId) return false;
      if ((this.upgradeLevels[u.id] ?? 0) >= u.maxLevel) return false;
      if (u.category === 'weapon') {
        if (this.evolvedWeapons[u.id as WeaponId]) return false;
        if (!this.weaponOrder.includes(u.id as WeaponId) && this.weaponOrder.length >= BALANCE.upgrades.maxWeaponSlots) return false;
      }
      if (u.category === 'passive') {
        if (!this.passiveOrder.includes(u.id as PassiveId) && this.passiveOrder.length >= BALANCE.upgrades.maxPassiveSlots) return false;
      }
      return true;
    });
  }

  /** Vero se un risorteggio può cambiare almeno una carta (non spreca risorteggi a vuoto). */
  private canRerollChange(current: UpgradeChoice[]): boolean {
    return this.getUpgradePool(this.getReadyEvolution()).some((u) => !current.some((c) => c.def.id === u.id));
  }

  /** `avoid`: carte appena viste, riproposte solo se non ci sono abbastanza alternative. */
  private rollUpgrades(avoid: UpgradeChoice[] = []): UpgradeChoice[] {
    const choices: UpgradeChoice[] = [];
    const evo = this.getReadyEvolution();
    if (evo) {
      choices.push({
        def: {
          id: evo.weaponId,
          name: evo.evolvedName,
          color: 0xffd35a,
          maxLevel: 1,
          category: 'weapon',
          desc: () => evo.evolvedDesc,
        },
        nextLevel: 1,
        evolution: evo,
        synergyReady: true,
        synergyLabel: t().levelUp.evolveTag(getItemName(evo.weaponId)),
      });
    }

    const pool = this.getUpgradePool(evo);
    Phaser.Utils.Array.Shuffle(pool);
    const seen = (u: UpgradeDef) => Number(avoid.some((c) => c.def.id === u.id));
    pool.sort((a, b) => seen(a) - seen(b));

    for (const def of pool) {
      if (choices.length >= 3) break;
      const nextLevel = (this.upgradeLevels[def.id] ?? 0) + 1;
      let synergyLabel: string | undefined;
      let synergyReady = false;
      let archetype: ArchetypeId | undefined;
      let setUnlockLabel: string | undefined;
      let setUnlockTier: 1 | 2 | undefined;
      if (def.category === 'weapon') {
        const wid = def.id as WeaponId;
        archetype = def.archetype ?? getWeaponArchetype(wid);
        const setPrev = previewWeaponSetUnlock(this.weaponOrder, wid);
        if (setPrev && setPrev.unlockedTier !== 0) {
          setUnlockTier = setPrev.unlockedTier;
          setUnlockLabel = t().levelUp.setUnlock(t().archetypes[setPrev.archetype].name, setPrev.nextCount);
        }
        const recipe = EVOLUTIONS.find((r) => r.weaponId === def.id && !this.evolvedWeapons[r.weaponId]);
        if (recipe) {
          if ((this.upgradeLevels[recipe.passiveId] ?? 0) > 0) {
            synergyReady = true;
            synergyLabel = t().levelUp.readyEvo(getItemName(recipe.passiveId));
          } else {
            synergyLabel = t().levelUp.evoHint(getItemName(recipe.passiveId));
          }
        }
      } else if (def.category === 'passive') {
        const recipe = EVOLUTIONS.find(
          (r) => r.passiveId === def.id && !this.evolvedWeapons[r.weaponId] && this.weaponOrder.includes(r.weaponId),
        );
        if (recipe) {
          synergyReady = true;
          synergyLabel = t().levelUp.synergyEvo(getItemName(recipe.weaponId));
        }
      }
      choices.push({ def, nextLevel, synergyLabel, synergyReady, archetype, setUnlockLabel, setUnlockTier });
    }

    while (choices.length < 3) choices.push({ def: MEDKIT, nextLevel: 1 });
    return choices;
  }

  private openLevelUp(): void {
    this.pendingLevelUps--;
    const choices = this.rollUpgrades();
    const medkitOnly = choices.length > 0 && choices.every((c) => !c.evolution && c.def.id === 'medkit');
    if (medkitOnly && this.autoMedkit) {
      this.applyUpgrade(choices[0]);
      const heal = BALANCE.upgrades.perLevelBonus.medkitHealFlat;
      sfx.playPickup('medkit');
      this.spawnDeathBurst(this.player.x, this.player.y, 0x5dff7a, 8);
      this.spawnFloatingText(this.player.x, this.player.y - 34, `+${heal} HP`, '#5dff7a');
      return;
    }
    this.moveVx = 0;
    this.moveVy = 0;
    this.player.setVelocity(0, 0);
    sfx.stopShieldRecharge();
    this.wasRecharging = false;
    sfx.playLevelUp();
    music.setDucked(true);
    this.scene.pause();
    this.hud().showLevelUp(
      choices,
      (choice) => {
        this.applyUpgrade(choice);
        music.setDucked(false);
        this.scene.resume();
      },
      medkitOnly
        ? () => {
            this.autoMedkit = true;
            this.applyUpgrade(choices[0]);
            this.hud().showMessage(t().messages.autoMedkitOn, 0x5dff7a);
            music.setDucked(false);
            this.scene.resume();
          }
        : undefined,
      () => {
        this.hud().showMessage(t().levelUp.skippedHud, 0x8fd6f0);
        music.setDucked(false);
        this.scene.resume();
      },
      {
        left: () => this.rerollsLeft,
        canChange: (current) => this.canRerollChange(current),
        roll: (current) => {
          this.rerollsLeft--;
          return this.rollUpgrades(current);
        },
      },
    );
  }

  private applyUpgrade(choice: UpgradeChoice): void {
    if (choice.evolution) {
      this.evolveWeapon(choice.evolution);
      this.hud().showMessage(`★ ${choice.evolution.evolvedName} ★`, 0xffd35a);
      return;
    }

    const id = choice.def.id;
    if (id !== 'medkit') {
      this.upgradeLevels[id] = (this.upgradeLevels[id] ?? 0) + 1;
      if (choice.def.category === 'weapon') {
        const wid = id as WeaponId;
        if (!this.weaponOrder.includes(wid) && this.weaponOrder.length < 6) this.weaponOrder.push(wid);
      } else if (choice.def.category === 'passive') {
        const pid = id as PassiveId;
        if (!this.passiveOrder.includes(pid) && this.passiveOrder.length < 6) this.passiveOrder.push(pid);
      }
      this.lastChangedItemId = id;
      this.inventoryVersion++;
    }
    const b = BALANCE.upgrades.perLevelBonus;
    switch (id) {
      case 'ma5':
        this.stats.damageMul += b.ma5DamageAdd;
        this.stats.fireRate *= b.ma5FireRateMul;
        break;
      case 'fireRate':
        this.stats.fireRate *= b.fireRateMul;
        break;
      case 'damage':
        this.stats.damageMul += b.damageAdd;
        break;
      case 'speed':
        this.stats.speed *= b.speedMul;
        break;
      case 'shield':
        this.maxShield += b.shieldMaxAdd;
        this.shieldRegen *= b.shieldRegenMul;
        break;
      case 'health':
        this.maxHp += b.healthMaxAdd;
        this.hp = this.maxHp;
        break;
      case 'magnet':
        this.stats.magnet *= b.magnetMul;
        break;
      case 'multishot':
        this.stats.projectiles += b.multishotAdd;
        break;
      case 'area':
        this.stats.areaMul *= b.areaMul;
        break;
      case 'crit':
        this.stats.critChance += b.critChanceAdd;
        this.stats.critMul += b.critMulAdd;
        break;
      case 'cooldown':
        this.stats.cooldownMul = Math.max(BALANCE.player.minCooldownMul, this.stats.cooldownMul * b.cooldownStepMul);
        break;
      case 'armor':
        this.stats.armorFlat += b.armorFlatAdd;
        this.stats.armorPct = Math.min(0.65, this.stats.armorPct + b.armorPctAdd);
        break;
      case 'duration':
        this.stats.durationMul *= b.durationMul;
        break;
      case 'grenade':
        this.grenadeCd = 0;
        break;
      case 'blade':
        break;
      case 'needler':
      case 'spartanLaser':
      case 'drone':
        this.extraWeapons.resetCooldowns(id);
        break;
      case 'shotgun':
      case 'sniper':
      case 'rocket':
      case 'hammer':
      case 'turret':
      case 'powerDrain':
        this.arsenal.resetCooldowns(id);
        break;
      case 'medkit':
        this.hp = Math.min(this.maxHp, this.hp + b.medkitHealFlat);
        break;
    }
    if (choice.def.category === 'weapon') {
      this.refreshSynergies(true);
    }
  }

  // ------------------------------------------------------------- game over
  private gameOver(subtitle?: string): void {
    if (this.isGameOver) return;
    this.isGameOver = true;
    sfx.stopShieldRecharge();
    music.stop(0.7);
    this.wasRecharging = false;
    this.atmosphere.setEmergencyPulse(false);
    this.escape.hideOnEnd();
    this.physics.pause();
    this.player.setVisible(false);
    this.playerVisual.setVisible(false);
    this.playerShadow.setVisible(false);
    this.shieldBubble.setVisible(false);
    this.supernovaRing?.setVisible(false);
    this.blades.forEach((b) => b.setVisible(false));
    this.extraWeapons.hideOnGameOver();
    this.arsenal.hideOnGameOver();
    this.weaponFx.clear();
    this.custodian.hideOnGameOver();
    this.regret.hideOnGameOver();
    this.gravemind.hideOnEnd();
    this.tartarus.hideOnEnd();
    this.scarab.hideOnEnd();
    this.cairoBomb.hideOnEnd();
    this.factions.hideOnEnd();
    this.deathFx.setParticleTint(0x9dff6a);
    this.deathFx.explode(40, this.player.x, this.player.y);
    this.cameras.main.shake(300, 0.012);
    const saveRes = recordMatchEnd({
      kills: this.kills,
      survivalMs: this.elapsed,
      victory: false,
      campaignId: this.activeCampaignId,
    });
    this.time.delayedCall(900, () =>
      this.hud().showGameOver({
        time: this.elapsed,
        level: this.level,
        kills: this.kills,
        subtitle,
        creditsEarned: saveRes.creditsEarned,
      }),
    );
  }
}
