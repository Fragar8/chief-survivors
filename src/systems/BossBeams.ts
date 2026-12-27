import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE } from '../balance';

export interface BossBeam {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  halfWidth: number;
  color: number;
  age: number;
  life: number;
}

/** Raggi dei boss (Custode, Profeta del Rimpianto, Gravemind): disegno con dissolvenza e controllo del colpo sul giocatore. */
export class BossBeams {
  readonly gfx: Phaser.GameObjects.Graphics;
  private scene: GameScene;
  private beams: BossBeam[] = [];

  constructor(scene: GameScene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(12).setBlendMode(Phaser.BlendModes.ADD);
  }

  add(beam: Omit<BossBeam, 'age'>): void {
    this.beams.push({ ...beam, age: 0 });
  }

  clear(): void {
    this.beams = [];
    this.gfx.clear();
  }

  isBusy(): boolean {
    return this.beams.length > 0;
  }

  /** Vero se il segmento tocca il giocatore. */
  hitsPlayer(x1: number, y1: number, x2: number, y2: number, halfWidth: number): boolean {
    const { x: px, y: py } = this.scene.player;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    const k = lenSq === 0 ? 0 : Phaser.Math.Clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
    return Math.hypot(px - (x1 + k * dx), py - (y1 + k * dy)) <= BALANCE.player.hitboxRadius + halfWidth;
  }

  /** Pulisce il Graphics e ridisegna i raggi attivi: va chiamato prima di tracciare eventuali mirini. */
  draw(dt: number): void {
    const g = this.gfx;
    g.clear();
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.beams.splice(i, 1);
        continue;
      }
      const alpha = 1 - b.age / b.life;
      g.lineStyle(b.halfWidth * 2.1 * (0.65 + 0.35 * alpha), b.color, alpha * 0.35);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(b.halfWidth * 1.15 * (0.6 + 0.4 * alpha), b.color, alpha * 0.85);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
      g.lineStyle(Math.max(1.8, b.halfWidth * 0.45), 0xffffff, alpha);
      g.lineBetween(b.x1, b.y1, b.x2, b.y2);
    }
  }
}
