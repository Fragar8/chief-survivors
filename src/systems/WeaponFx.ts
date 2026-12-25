import Phaser from 'phaser';
import type { GameScene } from '../scenes/GameScene';

type G = Phaser.GameObjects.Graphics;

interface Effect {
  age: number;
  life: number;
  /** `k` va da 0 a 1 lungo la vita dell'effetto. `glow` è additivo, `solid` è in blend normale. */
  draw: (glow: G, solid: G, k: number, age: number) => void;
  end?: () => void;
}

const { FloatBetween } = Phaser.Math;
const easeOut = (k: number) => 1 - (1 - k) ** 3;

/**
 * Effetti visivi delle armi: ogni arma ha una SAGOMA propria, riconoscibile anche senza guardare il colore.
 * Qui c'è solo il disegno: danni e raggi restano nelle classi delle armi, e ogni forma arriva fino al raggio reale.
 */
export class WeaponFx {
  private scene: GameScene;
  private glow: G;
  private solid: G;
  private effects: Effect[] = [];

  constructor(scene: GameScene) {
    this.scene = scene;
    this.solid = scene.add.graphics().setDepth(7);
    this.glow = scene.add.graphics().setDepth(9).setBlendMode(Phaser.BlendModes.ADD);
  }

  update(dt: number): void {
    this.glow.clear();
    this.solid.clear();
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const e = this.effects[i];
      e.age += dt;
      if (e.age >= e.life) {
        e.end?.();
        this.effects.splice(i, 1);
        continue;
      }
      e.draw(this.glow, this.solid, e.age / e.life, e.age);
    }
  }

  clear(): void {
    for (const e of this.effects) e.end?.();
    this.effects = [];
    this.glow.clear();
    this.solid.clear();
  }

  private add(life: number, draw: Effect['draw'], end?: () => void): void {
    this.effects.push({ age: 0, life, draw, end });
  }

  private zigzag(g: G, x1: number, y1: number, x2: number, y2: number, jitter: number): void {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const n = Math.max(3, Math.min(9, Math.round(len / 26)));
    const nx = -(y2 - y1) / (len || 1);
    const ny = (x2 - x1) / (len || 1);
    g.beginPath();
    g.moveTo(x1, y1);
    for (let i = 1; i < n; i++) {
      const o = FloatBetween(-jitter, jitter);
      g.lineTo(x1 + ((x2 - x1) * i) / n + nx * o, y1 + ((y2 - y1) * i) / n + ny * o);
    }
    g.lineTo(x2, y2);
    g.strokePath();
  }

  // ------------------------------------------------ armi da fuoco
  /** Fucile a pompa: vampata a ventaglio. */
  muzzleCone(x: number, y: number, angle: number, spread: number, color: number): void {
    const rays = Array.from({ length: 7 }, (_, i) => ({ a: angle + (i / 6 - 0.5) * (spread + 0.25), l: FloatBetween(58, 92) }));
    this.add(0.16, (g, _s, k) => {
      const a = 1 - k;
      const pts = [new Phaser.Math.Vector2(x, y)];
      for (const r of rays) pts.push(new Phaser.Math.Vector2(x + Math.cos(r.a) * r.l, y + Math.sin(r.a) * r.l));
      g.fillStyle(color, 0.4 * a);
      g.fillPoints(pts, true, true);
      g.lineStyle(3, 0xfff1c4, 0.9 * a);
      for (const r of rays) {
        g.lineBetween(x + Math.cos(r.a) * 14, y + Math.sin(r.a) * 14, x + Math.cos(r.a) * r.l * 0.8, y + Math.sin(r.a) * r.l * 0.8);
      }
    });
  }

  /** Cecchino: linea sottilissima con scia che resta, distinta dal raggio largo del Laser. */
  sniperTrace(x1: number, y1: number, x2: number, y2: number, color: number): void {
    this.add(0.45, (g, s, k) => {
      const a = 1 - k;
      s.lineStyle(5, 0xc9d6de, 0.28 * a);
      s.lineBetween(x1, y1, x2, y2);
      g.lineStyle(5, color, 0.5 * a * a);
      g.lineBetween(x1, y1, x2, y2);
      g.lineStyle(1.8, 0xffffff, a);
      g.lineBetween(x1, y1, x2, y2);
    });
  }

  /** Cecchino: mirino sul bersaglio. */
  reticle(x: number, y: number, color: number): void {
    this.add(0.42, (g, _s, k) => {
      const a = 1 - k;
      const r = 34 - 14 * easeOut(k);
      g.lineStyle(2.5, color, a);
      for (let i = 0; i < 4; i++) {
        const q = (i * Math.PI) / 2;
        g.lineBetween(x + Math.cos(q) * r * 0.45, y + Math.sin(q) * r * 0.45, x + Math.cos(q) * r * 1.35, y + Math.sin(q) * r * 1.35);
        g.beginPath();
        g.arc(x, y, r, q + 0.3, q + Math.PI / 2 - 0.3, false);
        g.strokePath();
      }
    });
  }

  // ------------------------------------------------ esplosivi
  /** Granata al plasma: stella frastagliata con filamenti. */
  plasmaBurst(x: number, y: number, radius: number, color: number): void {
    const n = 11;
    const rot = Math.random() * Math.PI;
    const tips = Array.from({ length: n }, () => FloatBetween(0.78, 1.05));
    const star = (r: number, inner: number) => {
      const pts: Phaser.Math.Vector2[] = [];
      for (let i = 0; i < n * 2; i++) {
        const a = rot + (i * Math.PI) / n;
        const d = r * (i % 2 ? inner : tips[i / 2]);
        pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * d, y + Math.sin(a) * d));
      }
      return pts;
    };
    this.add(0.38, (g, _s, k) => {
      const a = 1 - k;
      const r = radius * (0.35 + 0.65 * easeOut(Math.min(1, k * 1.8)));
      const outer = star(r, 0.42);
      g.fillStyle(color, 0.38 * a);
      g.fillPoints(outer, true, true);
      g.lineStyle(3, color, 0.95 * a);
      g.strokePoints(outer, true, true);
      g.fillStyle(0xe8fbff, 0.8 * a * a);
      g.fillPoints(star(r * 0.5, 0.4), true, true);
    });
  }

  /** Needler: corona di cristalli rosa che schizzano verso l'esterno. */
  crystalBurst(x: number, y: number, radius: number): void {
    const shards = Array.from({ length: 14 }, (_, i) => ({
      a: (i * Math.PI * 2) / 14 + FloatBetween(-0.12, 0.12),
      len: FloatBetween(0.34, 0.55),
      w: FloatBetween(5, 9),
    }));
    this.add(0.42, (g, _s, k) => {
      const a = 1 - k * k;
      const e = easeOut(k);
      for (const s of shards) {
        const tip = radius * (0.35 + 0.65 * e);
        const tail = Math.max(4, tip - radius * s.len * (1 - 0.4 * k));
        const mid = tail + (tip - tail) * 0.35;
        const cx = Math.cos(s.a);
        const cy = Math.sin(s.a);
        const pts = [
          new Phaser.Math.Vector2(x + cx * tip, y + cy * tip),
          new Phaser.Math.Vector2(x + cx * mid - cy * s.w, y + cy * mid + cx * s.w),
          new Phaser.Math.Vector2(x + cx * tail, y + cy * tail),
          new Phaser.Math.Vector2(x + cx * mid + cy * s.w, y + cy * mid - cx * s.w),
        ];
        g.fillStyle(0xff4ce6, 0.75 * a);
        g.fillPoints(pts, true, true);
        g.lineStyle(1.5, 0xffd6fb, a);
        g.strokePoints(pts, true, true);
      }
    });
  }

  /** Razzo: vampata irregolare a tre strati, schegge incandescenti e nuvola di fumo. */
  fireball(x: number, y: number, radius: number): void {
    const n = 20;
    const layer = () => Array.from({ length: n }, () => FloatBetween(0.66, 1));
    const layers = [
      { edge: layer(), size: 0.92, color: 0xd9300f, alpha: 0.75 },
      { edge: layer(), size: 0.66, color: 0xff8a1f, alpha: 0.85 },
      { edge: layer(), size: 0.38, color: 0xffe9a0, alpha: 1 },
    ];
    const smoke = Array.from({ length: 7 }, (_, i) => {
      const a = (i * Math.PI * 2) / 7 + FloatBetween(-0.3, 0.3);
      const d = FloatBetween(0.25, 0.6);
      return { ox: Math.cos(a) * d, oy: Math.sin(a) * d, r: FloatBetween(0.26, 0.4) };
    });
    const debris = Array.from({ length: 9 }, () => ({ a: FloatBetween(0, Math.PI * 2), v: FloatBetween(0.75, 1.1) }));
    this.add(0.6, (g, s, k) => {
      const grow = easeOut(Math.min(1, k * 2.6));
      const fire = Math.max(0, 1 - k * 1.9);
      const haze = k < 0.25 ? k * 1.6 : 0.4 * (1 - (k - 0.25) / 0.75);
      s.fillStyle(0x3a3532, haze);
      for (const b of smoke) {
        s.fillCircle(x + b.ox * radius * grow, y + b.oy * radius * grow - k * 16, b.r * radius * (0.6 + 0.6 * k));
      }
      if (fire <= 0) return;
      for (const l of layers) {
        s.fillStyle(l.color, l.alpha * fire);
        s.fillPoints(
          l.edge.map((e, i) => {
            const a = (i * Math.PI * 2) / n;
            return new Phaser.Math.Vector2(x + Math.cos(a) * radius * l.size * e * grow, y + Math.sin(a) * radius * l.size * e * grow);
          }),
          true,
          true,
        );
      }
      g.lineStyle(3, 0xffc247, fire);
      for (const d of debris) {
        const r = radius * d.v * grow;
        g.lineBetween(x + Math.cos(d.a) * r * 0.78, y + Math.sin(d.a) * r * 0.78, x + Math.cos(d.a) * r, y + Math.sin(d.a) * r);
      }
    });
  }

  /** Sbuffo della scia dei razzi. */
  smokePuff(x: number, y: number, size: number): void {
    this.add(0.4, (_g, s, k) => {
      s.fillStyle(0x9aa3a8, 0.42 * (1 - k));
      s.fillCircle(x, y, size * (1 + k * 1.3));
    });
  }

  // ------------------------------------------------ martello
  /** Martello: la mazza cala sul posto, poi crepe nel terreno e onda d'urto spezzata. */
  hammerSlam(x: number, y: number, radius: number, evolved: boolean): void {
    const color = evolved ? 0xff4a8a : 0xff8a3c;
    const side = Math.random() < 0.5 ? -1 : 1;
    const img = this.scene.add
      .image(x, y, evolved ? 'hammerFxEvo' : 'hammerFx')
      .setOrigin(0.5, 1)
      .setDepth(11);
    const cracks = Array.from({ length: 9 }, (_, i) => {
      const a = (i * Math.PI * 2) / 9 + FloatBetween(-0.16, 0.16);
      return [0.12, 0.36, 0.62, FloatBetween(0.85, 1)].map((d, j) => {
        const t = a + (j ? FloatBetween(-0.13, 0.13) : 0);
        return new Phaser.Math.Vector2(x + Math.cos(t) * d * radius, y + Math.sin(t) * d * radius);
      });
    });
    const swing = 0.09;
    this.add(
      0.5,
      (g, s, k, age) => {
        const down = Math.min(1, age / swing);
        img.setRotation(side * (-0.9 + 2.5 * down * down)).setAlpha(k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4);
        if (down < 1) return;
        const p = (age - swing) / (0.5 - swing);
        const a = 1 - p;
        const shown = Math.min(4, 2 + Math.floor(p * 12));
        for (const c of cracks) {
          s.lineStyle(7, 0x120a06, 0.75 * a);
          s.strokePoints(c.slice(0, shown));
          g.lineStyle(3, color, a);
          g.strokePoints(c.slice(0, shown));
        }
        const r = radius * (0.3 + 0.7 * easeOut(p));
        g.lineStyle(9 * a + 2, color, 0.7 * a);
        for (let i = 0; i < 6; i++) {
          const q = (i * Math.PI) / 3 + 0.2;
          g.beginPath();
          g.arc(x, y, r, q, q + 0.62, false);
          g.strokePath();
        }
      },
      () => img.destroy(),
    );
  }

  // ------------------------------------------------ tech
  /** Drenaggio energetico: esagono elettrico con fulmini verso i vertici. */
  empPulse(x: number, y: number, radius: number, color: number): void {
    this.add(0.42, (g, _s, k) => {
      const a = 1 - k;
      const r = radius * (0.2 + 0.8 * easeOut(k));
      const hex = (d: number) =>
        Array.from({ length: 6 }, (_, i) => new Phaser.Math.Vector2(x + Math.cos((i * Math.PI) / 3) * d, y + Math.sin((i * Math.PI) / 3) * d));
      g.fillStyle(color, 0.12 * a);
      g.fillPoints(hex(r), true, true);
      g.lineStyle(4, color, 0.95 * a);
      g.strokePoints(hex(r), true, true);
      g.lineStyle(1.5, 0xffffff, 0.6 * a);
      g.strokePoints(hex(r * 0.82), true, true);
      g.lineStyle(2, 0xe6f6ff, 0.9 * a);
      for (const v of hex(r)) this.zigzag(g, x, y, v.x, v.y, 11);
    });
  }

  /** Scarica elettrica a zigzag (droni, archi del Campo Rigeneratore). */
  bolt(x1: number, y1: number, x2: number, y2: number, color: number, width = 4): void {
    this.add(0.14, (g, _s, k) => {
      const a = 1 - k;
      g.lineStyle(width, color, 0.85 * a);
      this.zigzag(g, x1, y1, x2, y2, 9);
      g.lineStyle(1.6, 0xffffff, a);
      this.zigzag(g, x1, y1, x2, y2, 5);
    });
  }

  /** Torretta: staffe olografiche che si chiudono sul punto di schieramento. */
  deploy(x: number, y: number, color: number): void {
    this.add(0.4, (g, _s, k) => {
      const a = 1 - k;
      const h = 46 - 24 * easeOut(k);
      const t = 13;
      g.lineStyle(3, color, a);
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          g.lineBetween(x + sx * h, y + sy * h, x + sx * (h - t), y + sy * h);
          g.lineBetween(x + sx * h, y + sy * h, x + sx * h, y + sy * (h - t));
        }
      }
      g.fillStyle(color, 0.28 * a);
      g.fillRect(x - 12, y - 90 * a, 24, 90 * a);
    });
  }
}
