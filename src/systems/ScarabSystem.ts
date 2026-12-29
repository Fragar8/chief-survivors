import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';
import { BALANCE, type EnemyTypeConfig } from '../balance';
import { t } from '../i18n';
import { sfx } from '../sfx';

type Sprite = Phaser.Physics.Arcade.Sprite;

const WARN_COLOR = 0xff5a4a;
const SCARAB_GREEN = 0x58ff7a;

type ScarabState = 'idle' | 'warn' | 'cross' | 'pause';

/**
 * Passaggio dello Scarab Covenant a Nuova Mombasa (Halo 2): attraversa due volte la corsia
 * segnalata circa 2 secondi prima. Non è distruttibile, danneggia il giocatore e travolge
 * i nemici normali lungo il percorso (rilasciando gemme/oggetti ma senza aumentare le kill).
 */
export class ScarabSystem {
  private scene: GameScene;
  private gfx: Phaser.GameObjects.Graphics;
  private warnText: Phaser.GameObjects.Text;
  private sprite?: Phaser.GameObjects.Image;
  private state: ScarabState = 'idle';
  private timer = 0;
  private passIndex = 0;
  private dir = 1;
  private centerX = 0;
  private laneY = 0;
  private scarabX = 0;
  private hitPlayer = false;
  private shakeCd = 0;

  constructor(scene: GameScene) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(4);
    this.warnText = scene.add
      .text(0, 0, '', {
        fontFamily: 'Consolas, "Courier New", monospace',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffd0c8',
        stroke: '#240606',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(14)
      .setVisible(false);
  }

  start(): void {
    if (this.state !== 'idle') return;
    this.passIndex = 0;
    this.beginPass();
  }

  hideOnEnd(): void {
    this.state = 'idle';
    this.gfx.clear();
    this.warnText.setVisible(false);
    this.sprite?.destroy();
    this.sprite = undefined;
  }

  private beginPass(): void {
    const cfg = BALANCE.scarab;
    this.state = 'warn';
    this.timer = cfg.warnSec;
    this.dir = this.passIndex % 2 === 0 ? 1 : -1;
    this.centerX = this.scene.player.x;
    this.laneY = this.scene.player.y;
    this.scarabX = this.centerX - this.dir * cfg.travelHalfSpan;
    this.hitPlayer = false;
    this.shakeCd = 0;
    sfx.playAlarmPulse();
  }

  update(dt: number, dms: number): void {
    if (this.state === 'idle') return;
    const cfg = BALANCE.scarab;
    this.gfx.clear();

    if (this.state === 'warn') {
      this.timer -= dt;
      this.drawWarningLane(1 - Math.max(0, this.timer) / cfg.warnSec);
      this.warnText
        .setText(t().hud.scarabWarningWorld)
        .setPosition(this.scene.player.x, this.laneY)
        .setAlpha(0.75 + 0.25 * Math.sin(this.scene.elapsed / 70))
        .setVisible(true);

      if (this.timer <= 0) {
        this.state = 'cross';
        this.warnText.setVisible(false);
        this.sprite?.destroy();
        this.sprite = this.scene.add.image(this.scarabX, this.laneY, 'scarab').setDepth(13);
        this.sprite.setScale(cfg.displayH / this.sprite.height).setFlipX(this.dir < 0);
        sfx.playHammerSlam();
        this.scene.cameras.main.shake(220, 0.008);
      }
      return;
    }

    if (this.state === 'cross') {
      this.scarabX += this.dir * cfg.speed * dt;
      const bob = Math.sin(this.scene.elapsed / 65) * 6;
      this.sprite?.setPosition(this.scarabX, this.laneY + bob);

      // Leggera scia della corsia e cono al plasma frontale verde
      this.drawLaneTrack();
      this.drawPlasmaCone();

      this.shakeCd -= dms;
      if (this.shakeCd <= 0) {
        this.shakeCd = cfg.stepShakeIntervalMs;
        this.scene.cameras.main.shake(110, 0.0045);
      }

      this.checkCollisions();

      const endX = this.centerX + this.dir * cfg.travelHalfSpan;
      if ((this.dir > 0 && this.scarabX >= endX) || (this.dir < 0 && this.scarabX <= endX)) {
        this.sprite?.destroy();
        this.sprite = undefined;
        this.gfx.clear();
        this.passIndex++;
        if (this.passIndex < cfg.passes) {
          this.state = 'pause';
          this.timer = cfg.pauseBetweenPassesMs / 1000;
        } else {
          this.state = 'idle';
        }
      }
      return;
    }

    if (this.state === 'pause') {
      this.timer -= dt;
      if (this.timer <= 0) {
        this.beginPass();
      }
    }
  }

  private drawWarningLane(progress: number): void {
    const cfg = BALANCE.scarab;
    const g = this.gfx;
    const x1 = this.centerX - cfg.travelHalfSpan;
    const w = cfg.travelHalfSpan * 2;
    const hw = cfg.laneHalfWidth;
    const pulse = 0.5 + 0.5 * Math.sin(this.scene.elapsed / 75);

    g.fillStyle(progress > 0.72 ? WARN_COLOR : SCARAB_GREEN, 0.08 + 0.14 * progress + 0.05 * pulse);
    g.fillRect(x1, this.laneY - hw, w, hw * 2);

    g.lineStyle(4, WARN_COLOR, 0.55 + 0.4 * pulse);
    g.lineBetween(x1, this.laneY - hw, x1 + w, this.laneY - hw);
    g.lineBetween(x1, this.laneY + hw, x1 + w, this.laneY + hw);

    // Chevron animati lungo la direzione di marcia dello Scarab
    const spacing = 180;
    const shift = ((this.scene.elapsed * 0.35) % spacing) * this.dir;
    g.lineStyle(4, SCARAB_GREEN, 0.35 + 0.4 * pulse);
    for (let x = x1; x <= x1 + w; x += spacing) {
      const cx = x + shift;
      if (cx < x1 + 24 || cx > x1 + w - 24) continue;
      g.lineBetween(cx - this.dir * 26, this.laneY - 38, cx + this.dir * 18, this.laneY);
      g.lineBetween(cx - this.dir * 26, this.laneY + 38, cx + this.dir * 18, this.laneY);
    }
  }

  private drawLaneTrack(): void {
    const cfg = BALANCE.scarab;
    const x1 = this.centerX - cfg.travelHalfSpan;
    const w = cfg.travelHalfSpan * 2;
    const hw = cfg.laneHalfWidth;
    this.gfx.fillStyle(SCARAB_GREEN, 0.06);
    this.gfx.fillRect(x1, this.laneY - hw, w, hw * 2);
    this.gfx.lineStyle(2, SCARAB_GREEN, 0.35);
    this.gfx.lineBetween(x1, this.laneY - hw, x1 + w, this.laneY - hw);
    this.gfx.lineBetween(x1, this.laneY + hw, x1 + w, this.laneY + hw);
  }

  private drawPlasmaCone(): void {
    const fx = this.scarabX + this.dir * 115;
    const tipX = fx + this.dir * 210;
    this.gfx.fillStyle(SCARAB_GREEN, 0.16);
    this.gfx.fillTriangle(fx, this.laneY - 18, fx, this.laneY + 18, tipX, this.laneY - 72);
    this.gfx.fillTriangle(fx, this.laneY - 18, fx, this.laneY + 18, tipX, this.laneY + 72);
    this.gfx.fillStyle(0xd8ffe0, 0.32);
    this.gfx.fillCircle(fx, this.laneY, 20);
  }

  private checkCollisions(): void {
    const cfg = BALANCE.scarab;
    const p = this.scene.player;
    if (!this.hitPlayer && Math.abs(p.x - this.scarabX) <= cfg.bodyHalfLen && Math.abs(p.y - this.laneY) <= cfg.laneHalfWidth) {
      this.hitPlayer = true;
      this.scene.damagePlayer(cfg.playerDamage);
      this.scene.cameras.main.shake(260, 0.013);
      // Spinge il giocatore lateralmente fuori dalla sagoma dello Scarab
      const pushDir = p.y >= this.laneY ? 1 : -1;
      p.setPosition(p.x, this.laneY + pushDir * (cfg.laneHalfWidth + 45));
    }

    // Travolge tutti i nemici normali sulla corsia (niente kill count extra al giocatore)
    const children = this.scene.enemies.getChildren();
    for (let i = children.length - 1; i >= 0; i--) {
      const e = children[i] as Sprite;
      if (!e.active) continue;
      if (Math.abs(e.x - this.scarabX) > cfg.trampleHalfLen) continue;
      if (Math.abs(e.y - this.laneY) > cfg.trampleHalfWidth) continue;
      const def = e.getData('def') as EnemyTypeConfig;
      if (def.isCustomBoss) continue;
      this.scene.damageEnemyByFaction(e, 99999);
    }
  }
}
