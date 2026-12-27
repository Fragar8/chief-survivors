import Phaser from 'phaser';
import type { AmbientParticleMode, AtmosphereConfig } from '../balance';
import { GAME_W, GAME_H, VIEW_MAX_H, VIEW_MAX_W, VIEW_X, VIEW_Y } from '../viewport';

/**
 * Gestisce atmosfera a schermo fisso (`setScrollFactor(0)`) e particelle ambientali.
 *
 * Posizionamento depth (dentro GameScene):
 * - 40: tintOverlay (tinta uniforme leggera su tutto lo schermo)
 * - 41: fogOverlay (vignetta/nebbia radiale ai bordi, texture `atmosphereFog`)
 * - 41.5: emergencyOverlay (bordo rosso pulsante durante la Fuga Finale)
 * - 42: emitter ambientali (pulviscolo Fase 2, spore Fase 3, scintille Fase 4)
 * Tutti strettamente sopra gli sprite di gioco e sotto HudScene.
 */
export class AtmosphereManager {
  private scene: Phaser.Scene;
  private tintOverlay: Phaser.GameObjects.Rectangle;
  private fogOverlay: Phaser.GameObjects.Image;
  private emergencyOverlay: Phaser.GameObjects.Image;
  private dustEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private sporeEmitter: Phaser.GameObjects.Particles.ParticleEmitter;
  private emberEmitter: Phaser.GameObjects.Particles.ParticleEmitter;

  private activeTween?: Phaser.Tweens.Tween;
  private emergencyTween?: Phaser.Tweens.Tween;
  private emergencyActive = false;
  private curTintColor = new Phaser.Display.Color(0, 0, 0);
  private curFogColor = new Phaser.Display.Color(0, 0, 0);
  private curTintAlpha = 0;
  private curFogAlpha = 0;
  private curParticles: AmbientParticleMode = 'none';

  constructor(scene: Phaser.Scene) {
    this.scene = scene;

    this.tintOverlay = scene.add
      .rectangle(GAME_W / 2, GAME_H / 2, VIEW_MAX_W, VIEW_MAX_H, 0x000000, 1)
      .setScrollFactor(0)
      .setDepth(40)
      .setAlpha(0);

    this.fogOverlay = scene.add
      .image(GAME_W / 2, GAME_H / 2, 'atmosphereFog')
      .setDisplaySize(GAME_W * 1.15, GAME_H * 1.15)
      .setScrollFactor(0)
      .setDepth(41)
      .setAlpha(0)
      .setTint(0x000000);

    this.emergencyOverlay = scene.add
      .image(GAME_W / 2, GAME_H / 2, 'atmosphereFog')
      .setDisplaySize(GAME_W * 1.15, GAME_H * 1.15)
      .setScrollFactor(0)
      .setDepth(41.5)
      .setAlpha(0)
      .setTint(0xff1e24);

    const emitZone: Phaser.Types.GameObjects.Particles.EmitZoneData = {
      type: 'random',
      source: {
        getRandomPoint(point) {
          point.x = Phaser.Math.FloatBetween(VIEW_X, VIEW_X + VIEW_MAX_W);
          point.y = Phaser.Math.FloatBetween(VIEW_Y, VIEW_Y + VIEW_MAX_H);
          return point;
        },
      },
    };

    this.dustEmitter = scene.add.particles(0, 0, 'sporePart', {
      emitZone,
      lifespan: { min: 3200, max: 5400 },
      speedX: { min: -16, max: 16 },
      speedY: { min: -14, max: 8 },
      scale: { min: 0.35, max: 0.8 },
      alpha: { start: 0, end: 0.45, ease: (t: number) => Math.sin(t * Math.PI) },
      tint: [0x8ec8ff, 0xb89cff],
      frequency: 110,
      quantity: 1,
      blendMode: 'ADD',
      emitting: false,
    });
    this.dustEmitter.setScrollFactor(0).setDepth(42);

    this.sporeEmitter = scene.add.particles(0, 0, 'sporePart', {
      emitZone,
      lifespan: { min: 3000, max: 5200 },
      speedX: { min: -22, max: 22 },
      speedY: { min: -20, max: 12 },
      scale: { min: 0.45, max: 1.15 },
      alpha: { start: 0, end: 0.65, ease: (t: number) => Math.sin(t * Math.PI) },
      tint: [0xbbe84a, 0xd9f26b, 0x7cb838],
      frequency: 75,
      quantity: 1,
      blendMode: 'ADD',
      emitting: false,
    });
    this.sporeEmitter.setScrollFactor(0).setDepth(42);

    this.emberEmitter = scene.add.particles(0, 0, 'sporePart', {
      emitZone,
      lifespan: { min: 2000, max: 3600 },
      speedX: { min: -18, max: 18 },
      speedY: { min: -48, max: -18 },
      scale: { min: 0.35, max: 0.9 },
      alpha: { start: 0, end: 0.65, ease: (t: number) => Math.sin(t * Math.PI) },
      tint: [0xff6a4a, 0xffb627],
      frequency: 100,
      quantity: 1,
      blendMode: 'ADD',
      emitting: false,
    });
    this.emberEmitter.setScrollFactor(0).setDepth(42);

    this.layout(scene.scale.gameSize);
    scene.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this));
  }

  /** Ricentra gli effetti a schermo quando l'area di gioco cambia forma (rotazione del telefono). */
  private layout({ width, height }: { width: number; height: number }): void {
    this.tintOverlay.setPosition(width / 2, height / 2);
    for (const o of [this.fogOverlay, this.emergencyOverlay]) {
      o.setPosition(width / 2, height / 2).setDisplaySize(width * 1.15, height * 1.15);
    }
    for (const e of [this.dustEmitter, this.sporeEmitter, this.emberEmitter]) {
      e.setPosition((width - GAME_W) / 2, (height - GAME_H) / 2);
    }
  }

  /** Transizione morbida (tween) verso l'atmosfera target della nuova fase. */
  transitionTo(cfg: AtmosphereConfig, durationMs = 3000): void {
    this.activeTween?.stop();
    this.activeTween = undefined;
    this.setParticles(cfg.particles);

    const targetTint = Phaser.Display.Color.IntegerToColor(cfg.tintColor);
    const targetFog = Phaser.Display.Color.IntegerToColor(cfg.fogColor);

    if (durationMs <= 0) {
      this.curTintColor.setTo(targetTint.red, targetTint.green, targetTint.blue);
      this.curFogColor.setTo(targetFog.red, targetFog.green, targetFog.blue);
      this.curTintAlpha = cfg.tintAlpha;
      this.curFogAlpha = cfg.fogAlpha;
      this.applyColors();
      return;
    }

    const startTint = this.curTintColor.clone();
    const startFog = this.curFogColor.clone();
    const startTintA = this.curTintAlpha;
    const startFogA = this.curFogAlpha;
    const progress = { t: 0 };

    this.activeTween = this.scene.tweens.add({
      targets: progress,
      t: 1,
      duration: durationMs,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const k = progress.t;
        const ti = Phaser.Display.Color.Interpolate.ColorWithColor(startTint, targetTint, 1, k);
        const fi = Phaser.Display.Color.Interpolate.ColorWithColor(startFog, targetFog, 1, k);
        this.curTintColor.setTo(ti.r, ti.g, ti.b);
        this.curFogColor.setTo(fi.r, fi.g, fi.b);
        this.curTintAlpha = Phaser.Math.Linear(startTintA, cfg.tintAlpha, k);
        this.curFogAlpha = Phaser.Math.Linear(startFogA, cfg.fogAlpha, k);
        this.applyColors();
      },
      onComplete: () => {
        this.curTintColor.setTo(targetTint.red, targetTint.green, targetTint.blue);
        this.curFogColor.setTo(targetFog.red, targetFog.green, targetFog.blue);
        this.curTintAlpha = cfg.tintAlpha;
        this.curFogAlpha = cfg.fogAlpha;
        this.applyColors();
        this.activeTween = undefined;
      },
    });
  }

  private setParticles(mode: AmbientParticleMode): void {
    this.curParticles = mode;
    if (mode === 'dust') this.dustEmitter.start();
    else this.dustEmitter.stop();

    if (mode === 'spores') this.sporeEmitter.start();
    else this.sporeEmitter.stop();

    if (mode === 'embers') this.emberEmitter.start();
    else this.emberEmitter.stop();
  }

  private applyColors(): void {
    this.tintOverlay.setFillStyle(this.curTintColor.color, 1).setAlpha(this.curTintAlpha);
    this.fogOverlay.setTint(this.curFogColor.color).setAlpha(this.curFogAlpha);
  }

  /** Attiva/disattiva la vignetta rossa pulsante e rafforza le scintille arancioni/rosse durante la Fuga Finale. */
  setEmergencyPulse(enabled: boolean): void {
    this.emergencyActive = enabled;
    this.emergencyTween?.stop();
    this.emergencyTween = undefined;

    if (enabled) {
      this.transitionTo(
        { tintColor: 0x5c0c10, tintAlpha: 0.14, fogColor: 0xa8161a, fogAlpha: 0.45, particles: 'embers' },
        800,
      );
      this.emberEmitter.setFrequency(45);
      this.emberEmitter.setParticleTint([0xff3b22, 0xff7b1c, 0xffb627]);
      this.emergencyOverlay.setAlpha(0.32);
      this.emergencyTween = this.scene.tweens.add({
        targets: this.emergencyOverlay,
        alpha: 0.84,
        duration: 1150,
        ease: 'Sine.easeInOut',
        yoyo: true,
        repeat: -1,
      });
    } else {
      this.emergencyOverlay.setAlpha(0);
      this.emberEmitter.setFrequency(100);
      this.emberEmitter.setParticleTint([0xff6a4a, 0xffb627]);
    }
  }

  getState(): { tintAlpha: number; fogAlpha: number; particles: AmbientParticleMode; emergencyPulse: boolean } {
    return {
      tintAlpha: Number(this.curTintAlpha.toFixed(3)),
      fogAlpha: Number(this.curFogAlpha.toFixed(3)),
      particles: this.curParticles,
      emergencyPulse: this.emergencyActive,
    };
  }
}
