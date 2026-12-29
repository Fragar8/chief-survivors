import Phaser from 'phaser';
import { ICON_TEXTURE_KEYS, type UpgradeIcon } from '../upgrades';
import { GRIMOIRE_ICON_KEYS, type UpcomingPassiveId, type UpcomingWeaponId } from '../grimoire';

type G = Phaser.GameObjects.Graphics;

/**
 * Scena di caricamento iniziale (Boot).
 *
 * - Carica gli sprite PNG reali da `public/assets/` (versione v2: chief2, grunt2, jackal2,
 *   elite2*, hunter2, flood2*, drone2, drone2shield).
 * - Genera proceduralmente via Phaser Graphics tutto il resto: piastrelle del pavimento
 *   infinito, proiettili, gemme XP, casse, pickup, droni sentinella, Custode, particelle
 *   atmosferiche e icone 48x48 dell'inventario HUD.
 * - Al termine avvia subito `GameScene`.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // Sprite caricati da public/assets/ (Vite copia public/ dentro dist/ ad ogni build)
    this.load.image('player', 'assets/chief2.png');
    this.load.image('grunt2', 'assets/grunt2.png');
    this.load.image('jackal2', 'assets/jackal2.png');
    this.load.image('elite2fucile', 'assets/elite2fucile.png');
    this.load.image('elite2spada', 'assets/elite2spada.png');
    this.load.image('hunter2', 'assets/hunter2.png');
    this.load.image('flood2', 'assets/flood2.png');
    this.load.image('flood2umano', 'assets/flood2umano.png');
    this.load.image('flood2covenant', 'assets/flood2covenant.png');
    this.load.image('flood2grosso', 'assets/flood2grosso.png');
    this.load.image('drone2', 'assets/drone2.png');
    this.load.image('drone2shield', 'assets/drone2shield.png');
    this.load.image('arbiter', 'assets/arbiter.png');
    // Sprite Halo 2
    this.load.image('yanmee', 'assets/yanmee.png');
    this.load.image('regret', 'assets/regret.png');
    this.load.image('gravemind', 'assets/gravemind.png');
    this.load.image('gravemindTendril', 'assets/gravemind_tendril.png');
    this.load.image('brute2', 'assets/brute2.png');
    this.load.image('bruteHonorGuard', 'assets/brute_honor_guard.png');
    this.load.image('rebelElite', 'assets/elite_rebel.png');
    this.load.image('floodBrute', 'assets/flood_brute.png');
    this.load.image('tartarus', 'assets/tartarus.png');
    this.load.image('johnson', 'assets/johnson.png');
    this.load.image('scarab', 'assets/scarab.png');
    this.load.image('cairoBomb', 'assets/cairo_bomb.png');
  }

  create(): void {
    this.makeFloorTiles();
    this.makeHalo2Floors();
    this.makeProjectiles();
    this.makeMisc();
    this.makeIcons();
    this.makeGrimoirePreviewIcons();
    this.makeDamageFont();
    this.scene.start('Game');
  }

  /** Helper rapido per disegnare una texture procedurale e distruggere subito il Graphics temporaneo. */
  private tex(key: string, w: number, h: number, draw: (g: G) => void): void {
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  }

  /**
   * Font bitmap dei numeri di danno: i glifi si disegnano una volta sola, bianchi, e si colorano con `setTint`.
   * Un `Text` normale ridisegnerebbe e ricaricherebbe la sua texture a ogni colpo (lento su mobile).
   */
  private makeDamageFont(): void {
    if (this.cache.bitmapFont.has('damageFont')) return;
    const size = 32; // doppio della dimensione a schermo, per restare nitido con lo zoom mobile
    const pad = 6;
    const perRow = 16;
    const chars = Phaser.GameObjects.RetroFont.TEXT_SET1; // ASCII 32-126
    const font = `bold ${size}px Consolas, 'Lucida Console', 'Courier New', monospace`;
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.font = font;
    const advance = Math.ceil(probe.measureText('0').width);
    const w = advance + pad * 2;
    const h = size + pad * 2;
    const tex = this.textures.createCanvas('damageFont', w * perRow, h * Math.ceil(chars.length / perRow));
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#060c14';
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < chars.length; i++) {
      const x = (i % perRow) * w + w / 2;
      const y = Math.floor(i / perRow) * h + h / 2;
      ctx.strokeText(chars[i], x, y);
      ctx.fillText(chars[i], x, y);
    }
    tex.refresh();
    const entry = Phaser.GameObjects.RetroFont.Parse(this, {
      image: 'damageFont',
      width: w,
      height: h,
      chars,
      charsPerRow: perRow,
    } as Phaser.Types.GameObjects.BitmapText.RetroFontConfig) as unknown as {
      data: Phaser.Types.GameObjects.BitmapText.BitmapFontData;
    };
    entry.data.size = size;
    // +2: distanzia i glifi, così il bordo di uno non copre quello accanto
    for (const c of Object.values(entry.data.chars) as unknown as { xAdvance: number }[]) c.xAdvance = advance + 2;
    this.cache.bitmapFont.add('damageFont', entry);
  }

  private poly(g: G, pts: number[], stroke = false): void {
    const v: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < pts.length; i += 2) v.push(new Phaser.Math.Vector2(pts[i], pts[i + 1]));
    if (stroke) g.strokePoints(v, true, true);
    else g.fillPoints(v, true, true);
  }

  private makeFloorTiles(): void {
    // Small metallic deck plate tile (128px)
    this.tex('tile', 128, 128, (g) => {
      g.fillStyle(0x070d13);
      g.fillRect(0, 0, 128, 128);
      const plates = [
        [4, 4],
        [68, 4],
        [4, 68],
        [68, 68],
      ];
      for (const [x, y] of plates) {
        g.fillStyle(0x0d1720);
        g.fillRect(x, y, 56, 56);
        g.fillStyle(0x111e29);
        g.fillRect(x + 4, y + 4, 48, 48);
        g.lineStyle(1, 0x1b2c3b, 1);
        g.strokeRect(x + 0.5, y + 0.5, 55, 55);
        g.fillStyle(0x24394c);
        g.fillCircle(x + 5, y + 5, 1.5);
        g.fillCircle(x + 51, y + 5, 1.5);
        g.fillCircle(x + 5, y + 51, 1.5);
        g.fillCircle(x + 51, y + 51, 1.5);
      }
      // diagonal vent detail on one plate
      g.lineStyle(2, 0x0a131b, 1);
      for (let i = 0; i < 5; i++) g.lineBetween(80 + i * 8, 80, 72 + i * 8, 112);
      // glowing light strips in the grooves
      g.fillStyle(0x2fb8ff, 0.35);
      g.fillRect(62, 22, 4, 14);
      g.fillRect(22, 62, 14, 4);
    });

    // Large overlay tile (512px, transparent) with major panel seams and lights
    this.tex('tileBig', 512, 512, (g) => {
      g.fillStyle(0x16405a, 0.55);
      g.fillRect(0, 0, 512, 2);
      g.fillRect(0, 0, 2, 512);
      g.fillRect(0, 510, 512, 2);
      g.fillRect(510, 0, 2, 512);
      const corners = [
        [0, 0],
        [512, 0],
        [0, 512],
        [512, 512],
      ];
      for (const [x, y] of corners) {
        g.fillStyle(0x4fd8ff, 0.06);
        g.fillCircle(x, y, 60);
        g.fillStyle(0x4fd8ff, 0.12);
        g.fillCircle(x, y, 26);
        g.fillStyle(0x8fe9ff, 0.5);
        g.fillCircle(x, y, 5);
      }
      // hazard stripes block
      g.fillStyle(0xffb627, 0.07);
      for (let i = 0; i < 6; i++) this.poly(g, [300 + i * 20, 200, 310 + i * 20, 200, 290 + i * 20, 240, 280 + i * 20, 240]);
      g.lineStyle(1, 0x16405a, 0.4);
      g.strokeRect(120, 120, 120, 80);
    });

    // Fase 1 Halo 1 — Installazione 04: prato scuro, pietra e incisioni Forerunner azzurre
    this.tex('floorHaloRing', 128, 128, (g) => {
      g.fillStyle(0x102116);
      g.fillRect(0, 0, 128, 128);
      // macchie d'erba/muschio a strati
      for (let i = 0; i < 36; i++) {
        g.fillStyle(i % 3 === 0 ? 0x1b3622 : i % 3 === 1 ? 0x152b1c : 0x22422a, 0.7);
        const rx = (i * 41 + 9) % 120;
        const ry = (i * 29 + (i % 5) * 7) % 120;
        g.fillEllipse(rx + 4, ry + 4, 12 + (i % 4) * 4, 7 + (i % 3) * 3);
      }
      // filo d'erba sottile
      g.lineStyle(1.5, 0x2f5a38, 0.55);
      for (let i = 0; i < 12; i++) {
        const bx = (i * 37 + 13) % 120;
        const by = (i * 53 + 11) % 120;
        g.lineBetween(bx, by, bx - 2, by - 5);
        g.lineBetween(bx + 2, by, bx + 4, by - 4);
      }
      // piccola lastra Forerunner erosa
      g.fillStyle(0x28353b, 0.9);
      g.fillRoundedRect(14, 18, 36, 22, 3);
      g.lineStyle(1, 0x455c66, 0.8);
      g.strokeRoundedRect(14, 18, 36, 22, 3);
    });
    this.tex('floorHaloRingBig', 512, 512, (g) => {
      // tracce pietra Forerunner con condotti azzurri
      g.fillStyle(0x1f2d36, 0.55);
      g.fillRect(0, 224, 512, 64);
      g.lineStyle(2, 0x3b596b, 0.6);
      g.lineBetween(0, 224, 512, 224);
      g.lineBetween(0, 288, 512, 288);
      g.lineStyle(2, 0x4fd8ff, 0.28);
      g.lineBetween(0, 256, 512, 256);
      for (let x = 32; x < 512; x += 128) {
        g.fillStyle(0x4fd8ff, 0.16);
        this.poly(g, [x, 240, x + 22, 256, x, 272, x - 22, 256]);
        g.lineStyle(1.5, 0x7ef2ff, 0.32);
        this.poly(g, [x, 240, x + 22, 256, x, 272, x - 22, 256], true);
      }
      // rocce e riflesso d'acqua dell'anello
      g.fillStyle(0x2c4a5c, 0.18);
      g.fillEllipse(140, 108, 170, 74);
      g.fillStyle(0x4fd8ff, 0.08);
      g.fillEllipse(140, 104, 110, 42);
      g.fillStyle(0x2b3636, 0.65);
      this.poly(g, [356, 386, 404, 372, 434, 404, 412, 432, 366, 428]);
      g.lineStyle(1.5, 0x4c5e5e, 0.55);
      this.poly(g, [356, 386, 404, 372, 434, 404, 412, 432, 366, 428], true);
    });

    // Fase 3 Halo 1 — Biblioteca / Struttura infestata dai Flood
    this.tex('floorDeckFlood', 128, 128, (g) => {
      g.fillStyle(0x0b1109);
      g.fillRect(0, 0, 128, 128);
      const plates = [
        [4, 4],
        [68, 4],
        [4, 68],
        [68, 68],
      ];
      for (const [x, y] of plates) {
        g.fillStyle(0x141b12);
        g.fillRect(x, y, 56, 56);
        g.fillStyle(0x192116);
        g.fillRect(x + 4, y + 4, 48, 48);
        g.lineStyle(1, 0x2a3622, 1);
        g.strokeRect(x + 0.5, y + 0.5, 55, 55);
      }
      // venature e spore oliva Flood
      g.lineStyle(2, 0x5c7524, 0.55);
      g.lineBetween(0, 32, 48, 52);
      g.lineBetween(48, 52, 88, 44);
      g.lineBetween(48, 52, 64, 118);
      g.fillStyle(0x4b5e1d, 0.48);
      g.fillEllipse(48, 52, 26, 16);
      g.fillStyle(0xa8cf48, 0.5);
      g.fillCircle(44, 50, 3);
      g.fillCircle(56, 56, 2.2);
      // luci ciano ormai quasi spente
      g.fillStyle(0x3a6a5e, 0.22);
      g.fillRect(62, 22, 4, 14);
    });
    this.tex('floorDeckFloodBig', 512, 512, (g) => {
      g.fillStyle(0x283614, 0.55);
      g.fillRect(0, 0, 512, 2);
      g.fillRect(0, 0, 2, 512);
      // grandi macchie di biomassa e cluster di spore
      const patches = [
        [120, 140, 130, 82],
        [390, 360, 150, 96],
        [360, 110, 96, 62],
      ];
      for (const [px, py, pw, ph] of patches) {
        g.fillStyle(0x3f4f18, 0.34);
        g.fillEllipse(px, py, pw, ph);
        g.fillStyle(0x6c8724, 0.22);
        g.fillEllipse(px + 8, py - 4, pw * 0.65, ph * 0.6);
        g.fillStyle(0xc8f05a, 0.26);
        g.fillCircle(px - pw * 0.16, py + 4, 5);
        g.fillCircle(px + pw * 0.12, py - 6, 3.5);
        g.fillCircle(px + pw * 0.04, py + 12, 4);
      }
      // crepe nel ponte metallico
      g.lineStyle(2, 0x060a05, 0.8);
      g.lineBetween(180, 260, 240, 310);
      g.lineBetween(240, 310, 310, 290);
      g.lineBetween(240, 310, 225, 375);
    });

    // Fase 4 Halo 1 — Pillar of Autumn: acciaio industriale UNSC, hazard stripes e spie rosse
    this.tex('floorAutumn', 128, 128, (g) => {
      g.fillStyle(0x0b0b0e);
      g.fillRect(0, 0, 128, 128);
      const plates = [
        [3, 3, 59, 59],
        [66, 3, 59, 59],
        [3, 66, 59, 59],
        [66, 66, 59, 59],
      ];
      for (const [x, y, w, h] of plates) {
        g.fillStyle(0x16181e);
        g.fillRect(x, y, w, h);
        g.fillStyle(0x1c1f26);
        g.fillRect(x + 4, y + 4, w - 8, h - 8);
        g.lineStyle(1, 0x2c303a, 1);
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
        g.fillStyle(0x3a3f4a);
        g.fillCircle(x + 5, y + 5, 1.6);
        g.fillCircle(x + w - 5, y + 5, 1.6);
        g.fillCircle(x + 5, y + h - 5, 1.6);
        g.fillCircle(x + w - 5, y + h - 5, 1.6);
      }
      // griglia del reattore bruciata
      g.fillStyle(0x0d0a0c);
      g.fillRect(10, 74, 44, 44);
      g.lineStyle(2, 0x452224, 0.9);
      for (let i = 0; i < 6; i++) g.lineBetween(12 + i * 7, 74, 12 + i * 7, 118);
      // spie rosse d'emergenza nelle giunture
      g.fillStyle(0xff3b3b, 0.45);
      g.fillRect(62, 20, 4, 16);
      g.fillRect(20, 62, 16, 4);
    });
    this.tex('floorAutumnBig', 512, 512, (g) => {
      g.fillStyle(0x4a1d1f, 0.5);
      g.fillRect(0, 0, 512, 3);
      g.fillRect(0, 0, 3, 512);
      // strisce di pericolo giallo-nere UNSC
      g.fillStyle(0x101014, 0.65);
      g.fillRect(0, 226, 512, 26);
      g.fillStyle(0xffb627, 0.24);
      for (let x = -20; x < 530; x += 36) {
        this.poly(g, [x, 226, x + 16, 226, x + 4, 252, x - 12, 252]);
      }
      // bagliore rosso/ambra dalle griglie del reattore
      g.fillStyle(0xff3b2f, 0.08);
      g.fillCircle(128, 390, 74);
      g.fillStyle(0xff7b2f, 0.1);
      g.fillCircle(128, 390, 36);
      g.lineStyle(2, 0xff4a3a, 0.26);
      g.strokeRect(310, 96, 132, 92);
      // fari d'angolo rossi
      const corners = [
        [0, 0],
        [512, 0],
        [0, 512],
        [512, 512],
      ];
      for (const [x, y] of corners) {
        g.fillStyle(0xff3b3b, 0.12);
        g.fillCircle(x, y, 48);
        g.fillStyle(0xff7b6b, 0.48);
        g.fillCircle(x, y, 6);
      }
    });
  }

  /**
   * Pavimenti procedurali di Halo 2 (Nuova Mombasa, Delta Halo, tana della Gravemind e Alta Opera),
   * più eventuali fallback di sicurezza minimi per gli sprite PNG caricati in `preload()`.
   */
  private makeHalo2Floors(): void {
    const placeholder = (key: string, w: number, h: number, draw: (g: G) => void) => {
      if (!this.textures.exists(key)) this.tex(key, w, h, draw);
    };

    // Nuova Mombasa: asfalto notturno bagnato
    placeholder('floorCity', 128, 128, (g) => {
      g.fillStyle(0x0b0c12);
      g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 70; i++) {
        g.fillStyle(i % 3 ? 0x12141c : 0x191c27);
        g.fillRect((i * 53) % 126, (i * 37 + ((i * i) % 11)) % 126, 2, 2);
      }
      g.lineStyle(1, 0x05060a, 1);
      g.lineBetween(18, 0, 40, 34);
      g.lineBetween(40, 34, 32, 70);
      g.lineBetween(96, 128, 104, 92);
    });
    placeholder('floorCityBig', 512, 512, (g) => {
      // marciapiede e strisce di corsia
      g.fillStyle(0x1d2130, 0.9);
      g.fillRect(0, 0, 512, 56);
      g.fillStyle(0x2c3246, 0.9);
      g.fillRect(0, 54, 512, 4);
      g.lineStyle(1, 0x10131c, 1);
      for (let x = 0; x <= 512; x += 64) g.lineBetween(x, 0, x, 54);
      g.fillStyle(0xd9b25a, 0.3);
      for (let x = 16; x < 512; x += 128) g.fillRect(x, 282, 72, 7);
      // riflessi al neon
      g.fillStyle(0xff4fa8, 0.07);
      g.fillEllipse(120, 180, 170, 54);
      g.fillStyle(0x4fd8ff, 0.07);
      g.fillEllipse(380, 410, 190, 60);
      // tombino
      g.lineStyle(3, 0x2a3040, 0.9);
      g.strokeCircle(400, 170, 24);
      g.lineBetween(384, 162, 416, 162);
      g.lineBetween(382, 170, 418, 170);
      g.lineBetween(384, 178, 416, 178);
    });

    // Delta Halo: lastre di pietra Forerunner e muschio
    placeholder('floorRuins', 128, 128, (g) => {
      g.fillStyle(0x0f1a18);
      g.fillRect(0, 0, 128, 128);
      const slabs = [
        [2, 2, 78, 60],
        [84, 2, 42, 60],
        [2, 66, 42, 60],
        [48, 66, 78, 60],
      ];
      slabs.forEach(([x, y, w, h], i) => {
        g.fillStyle(i % 2 ? 0x1c2c29 : 0x203230);
        g.fillRect(x, y, w, h);
        g.lineStyle(1, 0x2d443f, 1);
        g.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
      });
      g.fillStyle(0x3a6a3e, 0.35);
      g.fillEllipse(82, 64, 26, 10);
      g.fillEllipse(44, 110, 12, 22);
    });
    placeholder('floorRuinsBig', 512, 512, (g) => {
      // incisioni circolari Forerunner
      g.lineStyle(3, 0x6fe8cf, 0.16);
      g.strokeCircle(256, 256, 118);
      g.strokeCircle(256, 256, 84);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.lineBetween(256 + Math.cos(a) * 84, 256 + Math.sin(a) * 84, 256 + Math.cos(a) * 118, 256 + Math.sin(a) * 118);
      }
      g.lineBetween(0, 0, 512, 0);
      g.lineBetween(0, 0, 0, 512);
      // erba e pozza
      g.fillStyle(0x3f7a48, 0.14);
      g.fillEllipse(70, 420, 150, 90);
      g.fillEllipse(450, 80, 120, 80);
      g.fillStyle(0x6fc8d8, 0.1);
      g.fillEllipse(420, 440, 130, 60);
    });

    // Alta Opera (High Charity): marmo violaceo Covenant con venature energetiche magenta/viola
    placeholder('floorCitadel', 128, 128, (g) => {
      g.fillStyle(0x130b26);
      g.fillRect(0, 0, 128, 128);
      g.fillStyle(0x211440);
      this.poly(g, [64, 2, 126, 64, 64, 126, 2, 64]);
      g.lineStyle(1, 0x4b2a7d, 1);
      this.poly(g, [64, 2, 126, 64, 64, 126, 2, 64], true);
      g.lineStyle(1, 0x361e5e, 1);
      this.poly(g, [64, 30, 98, 64, 64, 98, 30, 64], true);
    });
    placeholder('floorCitadelBig', 512, 512, (g) => {
      const seam = (pts: number[]) => {
        for (const [w, alpha] of [[7, 0.1], [2, 0.36]]) {
          g.lineStyle(w, 0xd96bff, alpha);
          for (let i = 0; i + 3 < pts.length; i += 2) g.lineBetween(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]);
        }
      };
      seam([40, 90, 120, 130, 150, 210, 240, 236, 300, 320]);
      seam([150, 210, 110, 280, 130, 350]);
      seam([380, 60, 420, 140, 400, 200, 470, 260]);
      g.lineStyle(3, 0xb99cff, 0.18);
      this.poly(g, [390, 330, 460, 400, 390, 470, 320, 400], true);
      g.fillStyle(0xc874ff, 0.06);
      this.poly(g, [390, 350, 440, 400, 390, 450, 340, 400]);
    });

    // Camera della Gravemind: pietra organica scura con venature bioluminescenti oliva
    placeholder('floorChamber', 128, 128, (g) => {
      g.fillStyle(0x0b1208);
      g.fillRect(0, 0, 128, 128);
      for (let row = 0; row < 4; row++) {
        for (let col = -1; col < 3; col++) {
          g.fillStyle((row + col) % 2 ? 0x131d0e : 0x182411);
          g.fillRect(col * 48 + (row % 2) * 24 + 1, row * 32 + 1, 46, 30);
        }
      }
      g.lineStyle(1.5, 0x6c8f2b, 0.25);
      g.lineBetween(0, 44, 52, 58);
      g.lineBetween(52, 58, 96, 40);
      g.fillStyle(0xa4d94e, 0.07);
      g.fillEllipse(84, 48, 44, 16);
    });
    placeholder('floorChamberBig', 512, 512, (g) => {
      g.lineStyle(3, 0x8fb83d, 0.16);
      g.strokeCircle(256, 256, 200);
      g.lineStyle(2, 0xa4d94e, 0.12);
      g.strokeCircle(256, 256, 150);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        g.lineBetween(256 + Math.cos(a) * 150, 256 + Math.sin(a) * 150, 256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200);
      }
      g.fillStyle(0x9ec948, 0.06);
      g.fillEllipse(60, 70, 130, 60);
      g.fillEllipse(440, 430, 160, 70);
      g.fillStyle(0xb8e64c, 0.09);
      g.fillCircle(120, 400, 18);
      g.fillCircle(380, 110, 14);
    });

    // Fallback minimi di sicurezza (usati solo se un PNG mancasse dal build)
    const fallbackSprite = (key: string, w: number, h: number, color: number) => {
      placeholder(key, w, h, (g) => {
        g.fillStyle(color, 1);
        g.fillRoundedRect(4, 4, w - 8, h - 8, 8);
        g.lineStyle(2, 0xffffff, 0.8);
        g.strokeRoundedRect(4, 4, w - 8, h - 8, 8);
      });
    };
    fallbackSprite('gravemind', 260, 260, 0x6b7c32);
    fallbackSprite('gravemindTendril', 60, 84, 0x9ec948);
    fallbackSprite('brute2', 60, 64, 0x6d7aa8);
    fallbackSprite('bruteHonorGuard', 80, 84, 0xc93b3b);
    fallbackSprite('floodBrute', 84, 84, 0x8ea840);
    fallbackSprite('rebelElite', 56, 60, 0x5ce1ff);
    fallbackSprite('yanmee', 48, 40, 0x5fa85c);
    fallbackSprite('regret', 96, 112, 0xffcc4d);
    fallbackSprite('tartarus', 108, 120, 0xff7a52);
    // Sergente Johnson procedurale (sostituibile caricando public/assets/johnson.png)
    placeholder('johnson', 84, 96, (g) => {
      // Stivali e gambe verde oliva
      g.fillStyle(0x283622, 1);
      g.fillRect(22, 68, 14, 24);
      g.fillRect(42, 68, 14, 24);
      g.fillStyle(0x161a14, 1);
      g.fillRect(20, 86, 18, 8);
      g.fillRect(40, 86, 18, 8);
      // Corazza UNSC Marine
      g.fillStyle(0x475e34, 1);
      g.fillRoundedRect(18, 36, 42, 34, 6);
      g.fillStyle(0x5e7a44, 1);
      g.fillRect(22, 40, 34, 16);
      g.lineStyle(2, 0x161a14, 1);
      g.strokeRoundedRect(18, 36, 42, 34, 6);
      // Spallacci
      g.fillStyle(0x5e7a44, 1);
      g.fillRoundedRect(12, 36, 14, 16, 4);
      g.fillRoundedRect(52, 36, 14, 16, 4);
      // Testa e cappello Marine + sigaro
      g.fillStyle(0x8c5a3c, 1);
      g.fillCircle(39, 25, 13);
      g.fillStyle(0x3a4d2b, 1);
      g.fillRoundedRect(24, 9, 30, 12, 4);
      g.fillRect(24, 18, 38, 4);
      g.fillStyle(0x161a14, 1);
      g.fillRect(36, 22, 3, 3);
      g.fillRect(44, 22, 3, 3);
      g.fillStyle(0x5c361e, 1);
      g.fillRect(46, 30, 10, 3);
      g.fillStyle(0xff8430, 1);
      g.fillRect(55, 30, 3, 3);
      // Fucile di precisione SRS99
      g.fillStyle(0x2d353b, 1);
      g.fillRect(20, 48, 60, 7);
      g.fillStyle(0x7d8f99, 1);
      g.fillRect(34, 46, 26, 4);
      g.fillStyle(0x50616b, 1);
      g.fillRect(38, 41, 14, 5);
      g.fillStyle(0x6dff8e, 0.9);
      g.fillRect(51, 42, 2, 3);
      g.fillStyle(0x161a14, 1);
      g.fillRect(76, 49, 6, 4);
    });
    // Scarab Covenant Type-47 procedurale (sostituibile caricando public/assets/scarab.png)
    placeholder('scarab', 280, 176, (g) => {
      // Zampe meccaniche articolate (4 zampe corazzate blu/viola Covenant con giunti azzurri)
      const drawLeg = (pts: number[], jx: number, jy: number) => {
        g.fillStyle(0x283260, 1);
        this.poly(g, pts);
        g.lineStyle(3, 0x101324, 1);
        this.poly(g, pts, true);
        g.fillStyle(0x4fd8ff, 0.9);
        g.fillCircle(jx, jy, 6);
      };
      drawLeg([84, 52, 58, 12, 32, 16, 42, 38, 66, 62], 58, 18);
      drawLeg([84, 124, 58, 164, 32, 160, 42, 138, 66, 114], 58, 158);
      drawLeg([178, 48, 212, 10, 240, 22, 224, 42, 194, 62], 210, 18);
      drawLeg([178, 128, 212, 166, 240, 154, 224, 134, 194, 114], 210, 158);

      // Carapace principale corazzato (a strati, rivolto a destra)
      g.fillStyle(0x232d5e, 1);
      this.poly(g, [34, 62, 80, 38, 188, 36, 246, 56, 246, 120, 188, 140, 80, 138, 34, 114]);
      g.lineStyle(3, 0x101324, 1);
      this.poly(g, [34, 62, 80, 38, 188, 36, 246, 56, 246, 120, 188, 140, 80, 138, 34, 114], true);

      // Placche superiori e riflessi metallici
      g.fillStyle(0x3b4a8c, 1);
      this.poly(g, [60, 66, 98, 48, 182, 48, 226, 64, 226, 112, 182, 128, 98, 128, 60, 110]);
      g.fillStyle(0x5b6db8, 1);
      this.poly(g, [90, 68, 124, 56, 178, 56, 200, 72, 200, 104, 178, 120, 124, 120, 90, 108]);
      g.lineStyle(2, 0x9cb4ff, 0.7);
      this.poly(g, [90, 68, 124, 56, 178, 56, 200, 72, 200, 104, 178, 120, 124, 120, 90, 108], true);

      // Prese del nucleo energetico posteriore (verde al plasma)
      g.fillStyle(0x142419, 1);
      g.fillRoundedRect(46, 70, 36, 36, 6);
      g.fillStyle(0x58ff7a, 0.9);
      g.fillRect(52, 76, 10, 24);
      g.fillRect(66, 76, 10, 24);
      g.fillStyle(0xe0ffe8, 0.9);
      g.fillRect(54, 80, 4, 16);
      g.fillRect(68, 80, 4, 16);

      // Mandibole anteriori + cannone Focus al plasma verde
      g.fillStyle(0x323f7a, 1);
      this.poly(g, [222, 48, 274, 58, 266, 78, 220, 72]);
      this.poly(g, [222, 128, 274, 118, 266, 98, 220, 104]);
      g.lineStyle(3, 0x101324, 1);
      this.poly(g, [222, 48, 274, 58, 266, 78, 220, 72], true);
      this.poly(g, [222, 128, 274, 118, 266, 98, 220, 104], true);
      g.fillStyle(0x183d22, 1);
      g.fillCircle(238, 88, 18);
      g.fillStyle(0x58ff7a, 1);
      g.fillCircle(240, 88, 13);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(243, 88, 6);
    });

    // Stazione Cairo: ponte orbitale UNSC pulito con oblò sullo spazio e la Terra
    placeholder('floorCairo', 128, 128, (g) => {
      g.fillStyle(0x101a24);
      g.fillRect(0, 0, 128, 128);
      const plates = [
        [3, 3, 59, 59],
        [66, 3, 59, 59],
        [3, 66, 59, 59],
        [66, 66, 59, 59],
      ];
      for (const [x, y, w, h] of plates) {
        g.fillStyle(0x182534);
        g.fillRect(x, y, w, h);
        g.fillStyle(0x1f3042);
        g.fillRect(x + 4, y + 4, w - 8, h - 8);
        g.lineStyle(1, 0x2f455e, 1);
        g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      }
      g.fillStyle(0x7ce6ff, 0.36);
      g.fillRect(62, 22, 4, 16);
      g.fillRect(22, 62, 16, 4);
    });
    placeholder('floorCairoBig', 512, 512, (g) => {
      // Striscia oblò orbitale con stelle e curvatura azzurra della Terra
      g.fillStyle(0x03060d, 0.96);
      g.fillRect(0, 0, 512, 84);
      g.fillStyle(0x2c8cff, 0.16);
      g.fillEllipse(256, 118, 560, 120);
      g.fillStyle(0x6ec8ff, 0.22);
      g.fillEllipse(256, 108, 520, 74);
      g.fillStyle(0xffffff, 0.85);
      for (let i = 0; i < 18; i++) {
        g.fillCircle((i * 67 + 19) % 500, (i * 23 + 9) % 62, i % 4 === 0 ? 1.8 : 1.0);
      }
      g.lineStyle(4, 0x3b5978, 0.95);
      g.lineBetween(0, 84, 512, 84);
      // Marcature hangar UNSC
      g.fillStyle(0x7ce6ff, 0.1);
      g.fillRect(0, 290, 512, 12);
      g.fillStyle(0xffc83b, 0.14);
      for (let x = 24; x < 512; x += 96) g.fillRect(x, 316, 48, 5);
      g.lineStyle(2, 0x3a5d80, 0.45);
      g.strokeRect(180, 160, 152, 92);
    });

    // Bomba antimateria Covenant (sostituibile caricando public/assets/cairo_bomb.png)
    placeholder('cairoBomb', 72, 96, (g) => {
      g.fillStyle(0xd96bff, 0.16);
      g.fillEllipse(36, 48, 66, 86);
      // Alette stabilizzatrici
      g.fillStyle(0x2b1e42, 1);
      this.poly(g, [10, 60, 24, 48, 22, 82, 8, 86]);
      this.poly(g, [62, 60, 48, 48, 50, 82, 64, 86]);
      // Involucro viola/argento Covenant
      g.fillStyle(0x4b2f7a, 1);
      this.poly(g, [36, 6, 56, 26, 56, 70, 36, 90, 16, 70, 16, 26]);
      g.fillStyle(0x8fa2bd, 1);
      this.poly(g, [36, 12, 49, 28, 49, 68, 36, 84, 23, 68, 23, 28]);
      g.lineStyle(2.5, 0x160c26, 1);
      this.poly(g, [36, 6, 56, 26, 56, 70, 36, 90, 16, 70, 16, 26], true);
      // Nucleo antimateria luminoso
      g.fillStyle(0x0c081a, 1);
      g.fillCircle(36, 48, 13);
      g.fillStyle(0x4fd8ff, 0.95);
      g.fillCircle(36, 48, 9);
      g.fillStyle(0xd96bff, 0.9);
      g.fillRect(20, 32, 32, 4);
      g.fillRect(20, 60, 32, 4);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(36, 48, 4);
    });
  }
  private makeProjectiles(): void {
    this.tex('bullet', 26, 6, (g) => {
      g.fillStyle(0xffb52e, 0.4);
      g.fillRoundedRect(0, 0, 26, 6, 3);
      g.fillStyle(0xfff3c0);
      g.fillRect(10, 2, 15, 2);
    });
    this.tex('turretShot', 18, 8, (g) => {
      // doppio tracciante verde: colpi della torretta, distinti da quelli dorati dell'MA5
      g.fillStyle(0x38f2b8, 0.4);
      g.fillRect(0, 0, 18, 8);
      g.fillStyle(0xc9ffee, 1);
      g.fillRect(3, 1, 14, 2);
      g.fillRect(3, 5, 14, 2);
    });
    this.tex('gaussShot', 38, 8, (g) => {
      g.fillStyle(0x4fd8ff, 0.4);
      this.poly(g, [0, 4, 28, 0, 38, 4, 28, 8]);
      g.fillStyle(0xffffff, 1);
      g.fillRect(8, 3, 28, 2);
    });
    const hammer = (key: string, metal: number, glow: number) =>
      this.tex(key, 60, 84, (g) => {
        // manico (l'origine è in basso al centro, dove lo impugna il giocatore)
        g.fillStyle(0x5a6a78, 1);
        g.fillRect(27, 24, 6, 60);
        g.fillStyle(glow, 1);
        g.fillRect(27, 58, 6, 5);
        // testa con lama posteriore
        g.fillStyle(metal, 1);
        this.poly(g, [12, 6, 46, 4, 50, 30, 14, 30]);
        g.fillStyle(0xdfe8ef, 1);
        this.poly(g, [46, 4, 59, 0, 54, 17, 59, 34, 50, 30]);
        g.fillStyle(glow, 1);
        g.fillRect(4, 9, 9, 18);
        g.fillRect(20, 13, 22, 7);
        g.lineStyle(2, 0x101820, 1);
        this.poly(g, [12, 6, 46, 4, 50, 30, 14, 30], true);
      });
    hammer('hammerFx', 0x74604f, 0xff8a3c);
    hammer('hammerFxEvo', 0x6b4a5e, 0xff4a8a);
    this.tex('plasmaBullet', 22, 8, (g) => {
      g.fillStyle(0x4fd8ff, 0.42);
      g.fillRoundedRect(0, 0, 22, 8, 4);
      g.fillStyle(0xffd35a, 0.7);
      g.fillRoundedRect(3, 1.5, 16, 5, 2.5);
      g.fillStyle(0xffffff, 1);
      g.fillRoundedRect(6, 3, 12, 2, 1);
    });
    this.tex('grenade', 30, 30, (g) => {
      // granata al plasma: nucleo con quattro punte, gira in volo
      g.fillStyle(0x2f8cff, 0.45);
      this.poly(g, [15, 0, 19, 11, 30, 15, 19, 19, 15, 30, 11, 19, 0, 15, 11, 11]);
      g.fillStyle(0x7ec8ff);
      g.fillCircle(15, 15, 6);
      g.fillStyle(0xffffff);
      g.fillCircle(15, 15, 3);
    });
    this.tex('blade', 76, 30, (g) => {
      // spada energetica: due lame curve che partono dall'impugnatura
      g.fillStyle(0x4fd8ff, 0.4);
      this.poly(g, [6, 15, 16, 2, 40, 0, 76, 8, 42, 9, 24, 15, 42, 21, 76, 22, 40, 30, 16, 28]);
      g.fillStyle(0xd9f8ff, 1);
      this.poly(g, [10, 14, 18, 5, 40, 3, 72, 8, 40, 7, 22, 14]);
      this.poly(g, [10, 16, 18, 25, 40, 27, 72, 22, 40, 23, 22, 16]);
      g.fillStyle(0x5d7180, 1);
      g.fillRect(0, 10, 9, 10);
    });
    this.tex('needle', 26, 9, (g) => {
      g.fillStyle(0xff4ce6, 0.45);
      this.poly(g, [0, 4.5, 8, 0, 26, 4.5, 8, 9]);
      g.fillStyle(0xff8bf5, 1);
      this.poly(g, [3, 4.5, 9, 2, 24, 4.5, 9, 7]);
      g.fillStyle(0xffffff, 1);
      this.poly(g, [8, 4.5, 11, 3.5, 21, 4.5, 11, 5.5]);
    });
    this.tex('pellet', 11, 9, (g) => {
      // pallettone corto e tozzo
      g.fillStyle(0xff8a2a, 0.55);
      g.fillRoundedRect(0, 0, 11, 9, 4);
      g.fillStyle(0xffe2a8, 1);
      g.fillRoundedRect(3, 2.5, 7, 4, 2);
    });
    this.tex('scatterPellet', 16, 7, (g) => {
      g.fillStyle(0xff8c2a, 0.45);
      g.fillEllipse(8, 3.5, 16, 7);
      g.fillStyle(0xffd35a, 1);
      this.poly(g, [0, 3.5, 6, 0.8, 16, 3.5, 6, 6.2]);
      g.fillStyle(0xffffff, 1);
      g.fillRect(5, 2.6, 6, 1.8);
    });
    this.tex('rocketProj', 26, 12, (g) => {
      // exhaust flare
      g.fillStyle(0xff9f2e, 0.65);
      g.fillTriangle(0, 6, 8, 2, 8, 10);
      g.fillStyle(0xfff0b0, 0.95);
      g.fillTriangle(3, 6, 8, 3.8, 8, 8.2);
      // UNSC rocket body
      g.fillStyle(0x4b5c43, 1);
      g.fillRoundedRect(7, 3, 14, 6, 2);
      g.fillStyle(0xffc947, 1);
      g.fillRect(10, 3.5, 3, 5);
      // nose cone
      g.fillStyle(0xff5a4a, 1);
      g.fillTriangle(21, 3, 21, 9, 26, 6);
    });
    this.tex('hydraMissile', 18, 8, (g) => {
      g.fillStyle(0xff6a4a, 0.6);
      g.fillTriangle(0, 4, 6, 1.5, 6, 6.5);
      g.fillStyle(0xdfe8ef, 1);
      g.fillRoundedRect(5, 2, 9, 4, 1.5);
      g.fillStyle(0xffd35a, 1);
      g.fillTriangle(14, 2, 14, 6, 18, 4);
    });
    this.tex('turretUnit', 34, 34, (g) => {
      // tripod legs
      g.lineStyle(3, 0x2c3c4a, 1);
      g.lineBetween(17, 17, 5, 29);
      g.lineBetween(17, 17, 29, 29);
      g.lineBetween(17, 17, 17, 31);
      // armored UNSC gun pod
      g.fillStyle(0x3a4d5c, 1);
      g.fillRoundedRect(7, 9, 20, 14, 4);
      g.lineStyle(1.8, 0x8fe9ff, 0.85);
      g.strokeRoundedRect(7, 9, 20, 14, 4);
      // dual barrel
      g.fillStyle(0xb9ccd9, 1);
      g.fillRect(25, 12, 8, 3);
      g.fillRect(25, 17, 8, 3);
      // cyan optic
      g.fillStyle(0x38f2b8, 1);
      g.fillCircle(17, 16, 4);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(17, 16, 1.8);
    });
    this.tex('turretUnitEvo', 38, 38, (g) => {
      g.fillStyle(0xffd35a, 0.22);
      g.fillCircle(19, 19, 18);
      // reinforced base
      g.lineStyle(3.2, 0x4b4228, 1);
      g.lineBetween(19, 19, 5, 33);
      g.lineBetween(19, 19, 33, 33);
      g.lineBetween(19, 19, 19, 35);
      // Gauss turret chassis
      g.fillStyle(0x4b5b6b, 1);
      g.fillRoundedRect(7, 10, 22, 16, 4);
      g.lineStyle(2, 0xffd35a, 0.95);
      g.strokeRoundedRect(7, 10, 22, 16, 4);
      // Gauss rail barrel
      g.fillStyle(0x4fd8ff, 1);
      g.fillRect(27, 14, 10, 8);
      g.fillStyle(0xffffff, 1);
      g.fillRect(27, 16.5, 10, 3);
      g.fillStyle(0xffd35a, 1);
      g.fillCircle(18, 18, 4.5);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(18, 18, 2);
    });
  }

  private makeMisc(): void {
    this.tex('gem', 16, 16, (g) => {
      g.fillStyle(0x1aa8d0);
      this.poly(g, [8, 0, 16, 8, 8, 16, 0, 8]);
      g.fillStyle(0x5ff6ff);
      this.poly(g, [8, 2, 14, 8, 8, 14, 2, 8]);
      g.fillStyle(0xe0ffff);
      this.poly(g, [8, 4, 10, 7, 8, 10, 6, 7]);
    });
    this.tex('bubble', 72, 72, (g) => {
      g.fillStyle(0x4fd8ff, 0.12);
      g.fillCircle(36, 36, 34);
      g.lineStyle(2, 0x8fe9ff, 0.85);
      g.strokeCircle(36, 36, 34);
      g.lineStyle(1, 0x8fe9ff, 0.35);
      g.strokeCircle(36, 36, 29);
    });
    this.tex('spark', 8, 8, (g) => {
      g.fillStyle(0xffffff);
      g.fillCircle(4, 4, 4);
    });
    this.tex('shard', 14, 6, (g) => {
      g.fillStyle(0xffffff, 0.35);
      g.fillEllipse(7, 3, 14, 6);
      g.fillStyle(0xffffff, 1);
      this.poly(g, [0, 3, 5, 1, 14, 3, 5, 5]);
    });
    this.tex('hexPart', 12, 12, (g) => {
      const hex = (r: number): number[] => {
        const p: number[] = [];
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i;
          p.push(6 + Math.cos(a) * r, 6 + Math.sin(a) * r);
        }
        return p;
      };
      g.lineStyle(1.5, 0xffffff, 0.9);
      this.poly(g, hex(5), true);
      g.fillStyle(0xffffff, 0.95);
      this.poly(g, hex(3));
    });
    this.tex('ringPart', 24, 24, (g) => {
      g.lineStyle(2.5, 0xffffff, 0.95);
      g.strokeCircle(12, 12, 9);
      g.lineStyle(1, 0xffffff, 0.45);
      g.strokeCircle(12, 12, 6);
    });
    this.tex('sporePart', 10, 10, (g) => {
      g.fillStyle(0xffffff, 0.25);
      g.fillCircle(5, 5, 5);
      g.fillStyle(0xffffff, 0.65);
      g.fillCircle(5, 5, 3);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(5, 5, 1.5);
    });
    const drawCustodianSphere = (key: string, glowColor: number, eyeCore: number, rimColor: number) => {
      this.tex(key, 72, 72, (g) => {
        const cx = 36;
        const cy = 36;
        // outer halo glow
        g.fillStyle(glowColor, 0.15);
        g.fillCircle(cx, cy, 35);
        g.fillStyle(glowColor, 0.22);
        g.fillCircle(cx, cy, 29);
        // side stabilizer wings (343 Guilty Spark silhouette)
        g.fillStyle(0x2d3a47, 1);
        g.fillRoundedRect(3, 24, 10, 24, 3);
        g.fillRoundedRect(59, 24, 10, 24, 3);
        g.fillStyle(0x63768a, 1);
        g.fillRect(5, 27, 6, 18);
        g.fillRect(61, 27, 6, 18);
        g.lineStyle(1.5, rimColor, 0.9);
        g.strokeRoundedRect(3, 24, 10, 24, 3);
        g.strokeRoundedRect(59, 24, 10, 24, 3);
        // layered silver-titanium chassis
        g.fillStyle(0x273340, 1);
        g.fillCircle(cx, cy, 25);
        g.fillStyle(0x47596b, 1);
        g.fillCircle(cx - 1, cy - 1, 22);
        g.fillStyle(0x6e8399, 0.92);
        g.fillCircle(cx - 5, cy - 6, 15);
        g.fillStyle(0x9bb1c4, 0.55);
        g.fillCircle(cx - 8, cy - 10, 8);
        // angular Forerunner panel seams
        g.lineStyle(1.5, 0x16202a, 0.95);
        g.strokeCircle(cx, cy, 20);
        g.lineBetween(cx - 24, cy, cx - 13, cy);
        g.lineBetween(cx + 13, cy, cx + 24, cy);
        g.lineBetween(cx, cy - 24, cx, cy - 13);
        g.lineBetween(cx, cy + 13, cx, cy + 24);
        // armored outer rim
        g.lineStyle(2, rimColor, 0.95);
        g.strokeCircle(cx, cy, 25);
        // top/bottom conduit emitter notches
        g.fillStyle(glowColor, 0.95);
        g.fillRect(cx - 3, 12, 6, 5);
        g.fillRect(cx - 3, 55, 6, 5);
        // sharp concentric optical iris & glowing core
        g.fillStyle(0x05090f, 1);
        g.fillCircle(cx, cy, 13);
        g.lineStyle(1.5, rimColor, 0.85);
        g.strokeCircle(cx, cy, 12);
        g.fillStyle(glowColor, 0.5);
        g.fillCircle(cx, cy, 9.5);
        g.fillStyle(eyeCore, 1);
        g.fillCircle(cx, cy, 6.8);
        g.fillStyle(0xffffff, 0.98);
        g.fillCircle(cx, cy, 3.1);
      });
    };
    drawCustodianSphere('custodianAlly', 0x4fd8ff, 0x7ef2ff, 0x9cecff);
    drawCustodianSphere('custodianHostile', 0xff2e3d, 0xff6a5a, 0xff857a);

    this.tex('hostileSentinel', 38, 30, (g) => {
      // wing glow
      g.fillStyle(0xff4a3a, 0.25);
      g.fillEllipse(19, 15, 36, 20);
      // angular bronze-crimson Forerunner chassis
      g.fillStyle(0x4b3b2f, 1);
      this.poly(g, [36, 15, 22, 6, 4, 3, 9, 15, 4, 27, 22, 24]);
      g.lineStyle(1.5, 0xff7b66, 0.95);
      this.poly(g, [36, 15, 22, 6, 4, 3, 9, 15, 4, 27, 22, 24], true);
      // inner core
      g.fillStyle(0x1f1916, 1);
      g.fillCircle(22, 15, 5);
      g.fillStyle(0xff3b3b, 1);
      g.fillCircle(23, 15, 3);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(24, 15, 1.3);
      // thruster dots
      g.fillStyle(0xff8e5a, 0.95);
      g.fillCircle(7, 8, 2);
      g.fillCircle(7, 22, 2);
    });
    if (!this.textures.exists('atmosphereFog')) {
      const fogTex = this.textures.createCanvas('atmosphereFog', 512, 288);
      if (fogTex) {
        const ctx = fogTex.getContext();
        const cx = 256;
        const cy = 144;
        const grad = ctx.createRadialGradient(cx, cy, 85, cx, cy, 300);
        grad.addColorStop(0, 'rgba(255,255,255,0)');
        grad.addColorStop(0.42, 'rgba(255,255,255,0.08)');
        grad.addColorStop(0.75, 'rgba(255,255,255,0.52)');
        grad.addColorStop(1, 'rgba(255,255,255,0.88)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 288);
        fogTex.refresh();
      }
    }
    this.tex('radarDot', 16, 16, (g) => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(8, 8, 8);
    });
    this.tex('scan', 4, 4, (g) => {
      g.fillStyle(0x000000, 0.6);
      g.fillRect(0, 0, 4, 1);
    });
    this.tex('playerHitbox', 32, 32, () => { });
    this.tex('crate', 34, 34, (g) => {
      g.fillStyle(0x000000, 0.4);
      g.fillRoundedRect(3, 5, 30, 28, 4);
      g.fillStyle(0x1f2d3a, 1);
      g.fillRoundedRect(2, 2, 30, 30, 4);
      g.lineStyle(2, 0x4b6a82, 1);
      g.strokeRoundedRect(2, 2, 30, 30, 4);
      // inner diagonal brace
      g.fillStyle(0x16222d, 1);
      g.fillRect(6, 6, 22, 22);
      g.lineStyle(2, 0x32495c, 1);
      g.lineBetween(6, 6, 28, 28);
      g.lineBetween(28, 6, 6, 28);
      // amber hazard strip
      g.fillStyle(0xffb627, 0.9);
      g.fillRect(6, 15, 22, 4);
      g.fillStyle(0x16222d, 1);
      for (let i = 0; i < 4; i++) this.poly(g, [7 + i * 6, 15, 10 + i * 6, 15, 8 + i * 6, 19, 5 + i * 6, 19]);
      // cyan status LED
      g.fillStyle(0x4fd8ff, 1);
      g.fillCircle(26, 8, 2.2);
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(26, 8, 0.9);
    });
    this.tex('supplyChest', 38, 34, (g) => {
      g.fillStyle(0xffd35a, 0.2);
      g.fillEllipse(19, 18, 38, 32);
      g.fillStyle(0x2a2414, 1);
      g.fillRoundedRect(3, 6, 32, 24, 4);
      g.fillStyle(0x3f3416, 1);
      g.fillRoundedRect(4, 7, 30, 10, 3);
      g.lineStyle(2, 0xffd35a, 1);
      g.strokeRoundedRect(3, 6, 32, 24, 4);
      g.lineBetween(3, 17, 35, 17);
      // cyan lock core
      g.fillStyle(0x4fd8ff, 1);
      g.fillRoundedRect(14, 13, 10, 8, 2);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(19, 17, 2.2);
    });
    this.tex('pickup_medkit', 26, 26, (g) => {
      g.fillStyle(0x28e86c, 0.28);
      g.fillCircle(13, 13, 13);
      g.fillStyle(0x0b2a19, 0.95);
      g.fillRoundedRect(4, 4, 18, 18, 5);
      g.lineStyle(1.8, 0x28e86c, 1);
      g.strokeRoundedRect(4, 4, 18, 18, 5);
      g.fillStyle(0x7dff9f, 1);
      g.fillRect(11, 7, 4, 12);
      g.fillRect(7, 11, 12, 4);
    });
    this.tex('pickup_shield', 26, 26, (g) => {
      g.fillStyle(0x4fd8ff, 0.28);
      g.fillCircle(13, 13, 13);
      const pts: number[] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 2;
        pts.push(13 + Math.cos(a) * 9, 13 + Math.sin(a) * 9);
      }
      g.fillStyle(0x092436, 0.95);
      this.poly(g, pts);
      g.lineStyle(2, 0x4fd8ff, 1);
      this.poly(g, pts, true);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(13, 13, 3.2);
    });
    this.tex('pickup_magnet', 26, 26, (g) => {
      g.fillStyle(0xb980ff, 0.28);
      g.fillCircle(13, 13, 13);
      g.lineStyle(3.5, 0x7fffff, 1);
      g.beginPath();
      g.arc(13, 14, 6, 0, Math.PI, false);
      g.strokePath();
      g.fillStyle(0x7fffff, 1);
      g.fillRect(5.5, 7, 3.5, 7);
      g.fillRect(17, 7, 3.5, 7);
      g.fillStyle(0xffffff, 1);
      g.fillRect(5.5, 5, 3.5, 2.5);
      g.fillRect(17, 5, 3.5, 2.5);
    });
    this.tex('sentinelDrone', 24, 24, (g) => {
      g.fillStyle(0x38f2b8, 0.2);
      g.fillCircle(12, 12, 11);
      // metallic side wings
      g.fillStyle(0x5f7485, 1);
      this.poly(g, [2, 12, 9, 5, 11, 12, 9, 19]);
      this.poly(g, [22, 12, 15, 5, 13, 12, 15, 19]);
      // forerunner diamond body
      g.fillStyle(0xa8bcc9, 1);
      this.poly(g, [12, 3, 18, 12, 12, 21, 6, 12]);
      g.lineStyle(1, 0x243340, 1);
      this.poly(g, [12, 3, 18, 12, 12, 21, 6, 12], true);
      // glowing eye
      g.fillStyle(0x38f2b8, 1);
      g.fillCircle(12, 12, 3.8);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(12, 12, 1.8);
    });
    this.tex('sentinelDroneEvo', 26, 26, (g) => {
      g.fillStyle(0xffd35a, 0.25);
      g.fillCircle(13, 13, 12);
      g.fillStyle(0xd4a437, 1);
      this.poly(g, [2, 13, 10, 4, 12, 13, 10, 22]);
      this.poly(g, [24, 13, 16, 4, 14, 13, 16, 22]);
      g.fillStyle(0xffebb0, 1);
      this.poly(g, [13, 2, 19, 13, 13, 24, 7, 13]);
      g.lineStyle(1.2, 0x4fd8ff, 1);
      this.poly(g, [13, 2, 19, 13, 13, 24, 7, 13], true);
      g.fillStyle(0x4fd8ff, 1);
      g.fillCircle(13, 13, 4.2);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(13, 13, 2);
    });
  }

  /** Procedural 48x48 icons. Skips any key already loaded from a PNG in public/assets/. */
  private makeIcons(): void {
    const drawIcon = (g: G, id: UpgradeIcon, color: number): void => {
      g.fillStyle(color, 1);
      g.lineStyle(3, color, 1);
      switch (id) {
        case 'ma5':
          // Assault rifle silhouette with cyan ammo readout
          g.fillStyle(0xd8e8f0, 1);
          this.poly(g, [6, 20, 35, 19, 43, 22, 43, 25, 34, 25, 31, 29, 25, 29, 23, 26, 15, 26, 12, 32, 7, 32, 9, 25, 6, 25]);
          g.fillStyle(color, 1);
          g.fillRect(10, 17, 22, 3);
          g.fillStyle(0x4fd8ff, 1);
          g.fillRect(20, 20, 4, 2);
          break;
        case 'grenade':
          // Granata al plasma a punte, come in partita
          g.fillStyle(color, 1);
          this.poly(g, [24, 3, 29, 17, 39, 9, 31, 19, 45, 24, 31, 29, 39, 39, 29, 31, 24, 45, 19, 31, 9, 39, 17, 29, 3, 24, 17, 19, 9, 9, 19, 17]);
          g.fillStyle(0xffffff, 1);
          g.fillCircle(24, 24, 6);
          break;
        case 'blade':
          // Twin Energy Sword arc
          g.fillStyle(color, 0.95);
          this.poly(g, [8, 26, 40, 12, 24, 24]);
          this.poly(g, [8, 22, 40, 36, 24, 24]);
          g.fillStyle(0xffffff, 0.9);
          this.poly(g, [14, 24, 34, 17, 23, 24, 34, 31]);
          g.fillStyle(0x2a3540, 1);
          g.fillRect(6, 21, 7, 6);
          break;
        case 'fireRate':
          for (let i = -1; i <= 1; i++) {
            const y = 24 + i * 9;
            g.fillRect(9, y - 2.5, 22, 5);
            g.fillTriangle(31, y - 2.5, 31, y + 2.5, 39, y);
          }
          break;
        case 'damage': {
          const pts: number[] = [];
          for (let i = 0; i < 16; i++) {
            const r = i % 2 === 0 ? 18 : 8;
            const a = (i / 16) * Math.PI * 2;
            pts.push(24 + Math.cos(a) * r, 24 + Math.sin(a) * r);
          }
          this.poly(g, pts);
          g.fillStyle(0xfff0c0, 0.9);
          g.fillCircle(24, 24, 4.5);
          break;
        }
        case 'speed':
          for (let i = -1; i <= 1; i++) {
            const cx = 24 + i * 9;
            g.beginPath();
            g.moveTo(cx - 5, 13);
            g.lineTo(cx + 4, 24);
            g.lineTo(cx - 5, 35);
            g.strokePath();
          }
          break;
        case 'shield': {
          const pts: number[] = [];
          for (let i = 0; i < 6; i++) {
            const a = (Math.PI / 3) * i - Math.PI / 2;
            pts.push(24 + Math.cos(a) * 16, 24 + Math.sin(a) * 16);
          }
          g.fillStyle(color, 0.35);
          this.poly(g, pts);
          g.lineStyle(2.5, color, 1);
          this.poly(g, pts, true);
          g.fillStyle(0xffffff, 0.7);
          g.fillCircle(24, 24, 4);
          break;
        }
        case 'health':
        case 'medkit':
          g.fillRect(19, 9, 10, 30);
          g.fillRect(9, 19, 30, 10);
          break;
        case 'magnet':
          g.lineStyle(5, color, 1);
          g.beginPath();
          g.arc(24, 25, 11, 0, Math.PI, false);
          g.strokePath();
          g.fillRect(10.5, 13, 5, 12);
          g.fillRect(32.5, 13, 5, 12);
          g.fillStyle(0xffffff, 1);
          g.fillRect(10.5, 10, 5, 4);
          g.fillRect(32.5, 10, 5, 4);
          break;
        case 'multishot':
          g.lineStyle(2.5, color, 1);
          for (let i = -2; i <= 2; i++) {
            const a = -Math.PI / 2 + i * 0.34;
            g.lineBetween(24, 37, 24 + Math.cos(a) * 24, 37 + Math.sin(a) * 28);
          }
          g.fillStyle(0xfff0c0, 1);
          g.fillCircle(24, 37, 3);
          break;
        case 'area':
          g.lineStyle(2.2, color, 0.55);
          g.strokeCircle(24, 24, 16);
          g.lineStyle(2, color, 1);
          g.strokeCircle(24, 24, 8);
          for (let i = 0; i < 4; i++) {
            const a = (Math.PI / 2) * i + Math.PI / 4;
            g.lineBetween(24 + Math.cos(a) * 8, 24 + Math.sin(a) * 8, 24 + Math.cos(a) * 16, 24 + Math.sin(a) * 16);
          }
          g.fillStyle(0xffffff, 0.9);
          g.fillCircle(24, 24, 2.8);
          break;
        case 'needler':
          g.fillStyle(color, 1);
          this.poly(g, [8, 29, 18, 12, 23, 16, 13, 33]);
          this.poly(g, [17, 34, 28, 9, 34, 13, 23, 38]);
          this.poly(g, [27, 32, 37, 16, 41, 20, 32, 36]);
          g.fillStyle(0xffffff, 0.9);
          g.fillCircle(29, 14, 2.2);
          g.fillCircle(19, 16, 1.8);
          break;
        case 'spartanLaser':
          g.fillStyle(0xff3b3b, 0.25);
          g.fillRect(18, 19, 26, 10);
          g.fillStyle(0xd8e8f0, 1);
          g.fillRect(6, 17, 14, 14);
          g.fillStyle(0xff3b3b, 1);
          g.fillRect(18, 21, 25, 6);
          g.fillStyle(0xffffff, 1);
          g.fillRect(19, 22.8, 23, 2.4);
          g.fillCircle(17, 24, 4);
          break;
        case 'drone':
          g.fillStyle(color, 0.25);
          g.fillCircle(24, 24, 17);
          g.fillStyle(0x9fb8c9, 1);
          this.poly(g, [7, 24, 17, 13, 19, 24, 17, 35]);
          this.poly(g, [41, 24, 31, 13, 29, 24, 31, 35]);
          g.fillStyle(0xd8e8f0, 1);
          this.poly(g, [24, 9, 32, 24, 24, 39, 16, 24]);
          g.fillStyle(color, 1);
          g.fillCircle(24, 24, 5.5);
          g.fillStyle(0xffffff, 1);
          g.fillCircle(24, 24, 2.4);
          break;
        case 'shotgun':
          g.fillStyle(0xd8e8f0, 1);
          this.poly(g, [6, 22, 34, 20, 42, 21, 42, 25, 30, 26, 28, 29, 18, 29, 14, 34, 7, 34, 10, 26, 6, 26]);
          g.fillStyle(color, 1);
          g.fillRect(20, 24, 14, 3.5);
          g.fillStyle(0xfff0c0, 1);
          g.fillCircle(41, 23, 2);
          break;
        case 'sniper':
          g.fillStyle(0xd8e8f0, 1);
          g.fillRect(5, 22, 38, 4.5);
          g.fillRect(10, 26, 8, 6);
          g.fillStyle(color, 1);
          g.fillRect(18, 15, 11, 5);
          g.fillStyle(0x4fd8ff, 1);
          g.fillCircle(29, 17.5, 2.2);
          g.fillStyle(0x2c3c4a, 1);
          g.fillRect(36, 27, 3, 7);
          break;
        case 'rocket':
          g.fillStyle(0x88997a, 1);
          g.fillRoundedRect(6, 17, 30, 14, 3);
          g.fillStyle(color, 1);
          g.fillTriangle(36, 19, 36, 29, 44, 24);
          g.fillRect(13, 17, 4, 14);
          g.fillStyle(0xffd35a, 1);
          g.fillRect(22, 19, 3, 10);
          g.fillStyle(0x2c3c4a, 1);
          g.fillRect(18, 31, 6, 6);
          break;
        case 'hammer':
          g.lineStyle(5, 0x9fb8c9, 1);
          g.lineBetween(11, 37, 31, 17);
          g.fillStyle(0x52657a, 1);
          this.poly(g, [22, 10, 34, 6, 42, 14, 38, 26, 26, 30, 18, 22]);
          g.lineStyle(2, color, 1);
          this.poly(g, [22, 10, 34, 6, 42, 14, 38, 26, 26, 30, 18, 22], true);
          g.fillStyle(color, 0.9);
          g.fillCircle(30, 18, 4.5);
          break;
        case 'turret':
          g.lineStyle(3, 0x8ea4b5, 1);
          g.lineBetween(24, 26, 12, 38);
          g.lineBetween(24, 26, 36, 38);
          g.lineBetween(24, 26, 24, 40);
          g.fillStyle(0xd8e8f0, 1);
          g.fillRoundedRect(13, 14, 20, 14, 4);
          g.fillStyle(color, 1);
          g.fillRect(32, 17, 10, 3.2);
          g.fillRect(32, 22, 10, 3.2);
          g.fillStyle(0xffffff, 1);
          g.fillCircle(23, 21, 3.2);
          break;
        case 'powerDrain':
          // Impulso esagonale, come in partita
          g.fillStyle(color, 0.3);
          this.poly(g, [43, 24, 33.5, 40.5, 14.5, 40.5, 5, 24, 14.5, 7.5, 33.5, 7.5]);
          g.lineStyle(3, color, 1);
          this.poly(g, [43, 24, 33.5, 40.5, 14.5, 40.5, 5, 24, 14.5, 7.5, 33.5, 7.5], true);
          g.fillStyle(0xffffff, 1);
          this.poly(g, [25, 9, 17, 25, 23, 25, 21, 39, 31, 21, 25, 21]);
          break;
        case 'crit':
          g.lineStyle(2.5, color, 1);
          g.strokeCircle(24, 24, 14);
          g.lineBetween(24, 6, 24, 15);
          g.lineBetween(24, 33, 24, 42);
          g.lineBetween(6, 24, 15, 24);
          g.lineBetween(33, 24, 42, 24);
          g.fillStyle(0xffffff, 1);
          g.fillCircle(24, 24, 3.5);
          break;
        case 'cooldown':
          g.lineStyle(3.5, color, 1);
          g.beginPath();
          g.arc(24, 24, 14, -Math.PI * 0.4, Math.PI * 1.15, false);
          g.strokePath();
          g.fillStyle(color, 1);
          g.fillTriangle(24, 5, 24, 16, 34, 10);
          g.fillStyle(0xffffff, 1);
          g.fillRect(22.5, 16, 3, 9);
          g.fillRect(22.5, 22, 8, 3);
          break;
        case 'armor':
          g.fillStyle(color, 0.32);
          this.poly(g, [24, 7, 38, 12, 36, 28, 24, 40, 12, 28, 10, 12]);
          g.lineStyle(2.8, color, 1);
          this.poly(g, [24, 7, 38, 12, 36, 28, 24, 40, 12, 28, 10, 12], true);
          g.fillStyle(0xd8e8f0, 0.9);
          g.fillRect(21.5, 15, 5, 15);
          break;
        case 'duration':
          g.lineStyle(2.8, color, 1);
          g.strokeRoundedRect(13, 8, 22, 32, 3);
          g.fillStyle(color, 1);
          g.fillTriangle(15, 10, 33, 10, 24, 23);
          g.fillTriangle(24, 25, 15, 38, 33, 38);
          g.fillStyle(0xffffff, 0.9);
          g.fillCircle(24, 24, 2.2);
          break;
      }
    };

    const colors: Record<UpgradeIcon, number> = {
      ma5: 0xffd35a,
      shotgun: 0xffbe55,
      sniper: 0xffe48f,
      grenade: 0x5aa8ff,
      blade: 0x8fe9ff,
      needler: 0xff5ce6,
      spartanLaser: 0xff3b3b,
      rocket: 0xff7b42,
      hammer: 0xff5c70,
      drone: 0x38f2b8,
      turret: 0x5be8ff,
      powerDrain: 0x4da6ff,
      fireRate: 0xffd35a,
      damage: 0xff7a4f,
      speed: 0x9dff6a,
      shield: 0x4fd8ff,
      health: 0x5dff7a,
      magnet: 0x7fffff,
      multishot: 0xffb347,
      area: 0xb980ff,
      crit: 0xffe45e,
      cooldown: 0x62e6ff,
      armor: 0xaebbc9,
      duration: 0x5ef2a8,
      medkit: 0xff5a6a,
    };

    for (const id of Object.keys(ICON_TEXTURE_KEYS) as UpgradeIcon[]) {
      const key = ICON_TEXTURE_KEYS[id];
      if (this.textures.exists(key)) continue;
      this.tex(key, 48, 48, (g) => drawIcon(g, id, colors[id]));
    }

    // Potenziamento permanente "Risorteggi": due frecce circolari
    if (!this.textures.exists('icon_reroll')) {
      this.tex('icon_reroll', 48, 48, (g) => {
        const color = 0xff8ad8;
        const r = 14;
        for (const start of [0.35, 0.35 + Math.PI]) {
          const end = start + 2.2;
          g.lineStyle(4, color, 1);
          g.beginPath();
          g.arc(24, 24, r, start, end, false);
          g.strokePath();
          const x = 24 + Math.cos(end) * r;
          const y = 24 + Math.sin(end) * r;
          const nx = Math.cos(end) * 7;
          const ny = Math.sin(end) * 7;
          const tx = -Math.sin(end) * 10;
          const ty = Math.cos(end) * 10;
          g.fillStyle(color, 1);
          g.fillTriangle(x + nx, y + ny, x - nx, y - ny, x + tx, y + ty);
        }
        g.fillStyle(0xffffff, 0.9);
        g.fillCircle(24, 24, 2.6);
      });
    }
  }

  /** Icone procedurali 48x48 per armi e passivi Step 2 mostrati in anteprima nell'Indice. */
  private makeGrimoirePreviewIcons(): void {
    type PreviewId = UpcomingWeaponId | UpcomingPassiveId;
    const drawPreview = (g: G, id: PreviewId, color: number): void => {
      switch (id) {
        case 'shotgun':
          // M90 Shotgun silhouette + muzzle pellet cone
          g.fillStyle(0xd8e8f0, 1);
          this.poly(g, [5, 22, 30, 21, 30, 25, 16, 26, 12, 32, 6, 31, 9, 26, 5, 26]);
          g.fillStyle(0x6b7f8e, 1);
          g.fillRect(20, 24, 9, 3.5);
          g.fillStyle(color, 1);
          g.fillRect(10, 19, 20, 2.5);
          g.fillCircle(36, 18, 2.3);
          g.fillCircle(41, 22, 2.5);
          g.fillCircle(36, 27, 2.2);
          g.fillCircle(42, 14, 1.8);
          break;
        case 'sniper':
          // SRS99 long-barrel sniper + cyan optic
          g.fillStyle(0xd8e8f0, 1);
          g.fillRect(4, 24, 40, 3.5);
          g.fillRect(8, 26, 11, 5);
          g.fillStyle(0x526473, 1);
          g.fillRect(15, 18, 12, 5);
          g.fillStyle(0x4fd8ff, 1);
          g.fillCircle(26, 20.5, 2.2);
          g.fillStyle(color, 1);
          g.fillRect(39, 22.5, 5, 2);
          g.lineStyle(1.5, color, 0.8);
          g.lineBetween(27, 27.5, 31, 34);
          break;
        case 'rocket':
          // M41 SPNKr twin-tube launcher + thruster glow
          g.fillStyle(0x5f7382, 1);
          g.fillRect(7, 15, 26, 7);
          g.fillRect(7, 25, 26, 7);
          g.fillStyle(0xbacbd6, 1);
          g.fillRect(16, 13, 6, 21);
          g.fillStyle(color, 1);
          this.poly(g, [33, 15, 43, 18.5, 33, 22]);
          this.poly(g, [33, 25, 43, 28.5, 33, 32]);
          g.fillStyle(0xffd35a, 0.9);
          this.poly(g, [7, 17, 2, 18.5, 7, 20]);
          break;
        case 'hammer':
          // Gravity Hammer head + handle + shockwave arc
          g.fillStyle(0x8899a8, 1);
          this.poly(g, [8, 37, 12, 40, 31, 18, 27, 15]);
          g.fillStyle(0xd8e8f0, 1);
          this.poly(g, [18, 9, 32, 6, 40, 16, 28, 24]);
          g.fillStyle(color, 1);
          this.poly(g, [28, 24, 40, 16, 42, 23, 34, 29]);
          g.lineStyle(2.5, 0x7fffff, 0.85);
          g.beginPath();
          g.arc(32, 20, 14, -0.4, 1.5, false);
          g.strokePath();
          break;
        case 'turret':
          // AIE-486H tripod turret
          g.lineStyle(2.5, 0x8aa0b0, 1);
          g.lineBetween(20, 27, 11, 39);
          g.lineBetween(20, 27, 29, 39);
          g.lineBetween(20, 27, 20, 39);
          g.fillStyle(0xc5d8e5, 1);
          g.fillRoundedRect(10, 17, 18, 11, 3);
          g.fillStyle(0x6c8090, 1);
          g.fillRect(28, 18, 13, 3.5);
          g.fillRect(28, 23, 13, 3.5);
          g.fillStyle(color, 1);
          g.fillCircle(42, 22, 3.2);
          g.fillStyle(0xffffff, 0.9);
          g.fillCircle(17, 22, 2.2);
          break;
        case 'powerDrain':
          // Forerunner EMP sphere + electric rings
          g.fillStyle(color, 0.22);
          g.fillCircle(24, 24, 17);
          g.lineStyle(2, 0x4fd8ff, 0.85);
          g.strokeCircle(24, 24, 14);
          g.fillStyle(0x163847, 1);
          g.fillCircle(24, 24, 9);
          g.lineStyle(2, color, 1);
          g.strokeCircle(24, 24, 9);
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(24, 24, 4);
          g.lineStyle(2, 0x7fffff, 1);
          g.lineBetween(8, 14, 14, 18);
          g.lineBetween(40, 34, 34, 30);
          g.lineBetween(38, 12, 33, 17);
          g.lineBetween(10, 36, 15, 31);
          break;
        case 'crit':
          // VISR tactical crosshair reticle
          g.lineStyle(2.5, color, 1);
          g.strokeCircle(24, 24, 12);
          g.lineBetween(24, 5, 24, 15);
          g.lineBetween(24, 33, 24, 43);
          g.lineBetween(5, 24, 15, 24);
          g.lineBetween(33, 24, 43, 24);
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(24, 24, 3.5);
          break;
        case 'cooldown':
          // Forerunner capacitor / quick-recharge bolt
          g.lineStyle(2.5, color, 0.9);
          g.beginPath();
          g.arc(24, 24, 15, -Math.PI * 0.8, Math.PI * 0.85, false);
          g.strokePath();
          g.fillStyle(color, 1);
          this.poly(g, [27, 10, 17, 25, 24, 25, 21, 38, 32, 22, 24.5, 22]);
          g.fillStyle(0xffffff, 0.85);
          g.fillCircle(14, 15, 2.4);
          break;
        case 'armor':
          // Titanium-A heavy chestplate shield
          g.fillStyle(color, 0.35);
          this.poly(g, [24, 7, 39, 13, 36, 30, 24, 41, 12, 30, 9, 13]);
          g.lineStyle(2.5, color, 1);
          this.poly(g, [24, 7, 39, 13, 36, 30, 24, 41, 12, 30, 9, 13], true);
          g.fillStyle(0xd8e8f0, 0.9);
          this.poly(g, [24, 13, 32, 17, 30, 27, 24, 34, 18, 27, 16, 17]);
          break;
        case 'duration':
          // MJOLNIR fusion core / timer ring
          g.lineStyle(2.5, color, 0.85);
          g.strokeCircle(24, 24, 15);
          g.fillStyle(0x0b2a2b, 1);
          g.fillCircle(24, 24, 10);
          g.fillStyle(color, 1);
          g.fillCircle(24, 24, 6);
          g.fillStyle(0xffffff, 0.95);
          g.fillCircle(24, 24, 2.8);
          g.lineStyle(2.5, 0x7fffff, 1);
          g.lineBetween(24, 9, 24, 13);
          g.lineBetween(39, 24, 35, 24);
          g.lineBetween(24, 39, 24, 35);
          g.lineBetween(9, 24, 13, 24);
          break;
      }
    };

    const colors: Record<PreviewId, number> = {
      shotgun: 0xffd35a,
      sniper: 0xffd35a,
      rocket: 0xff6a4a,
      hammer: 0xff6a4a,
      turret: 0x38f2b8,
      powerDrain: 0x38f2b8,
      crit: 0xffd35a,
      cooldown: 0x7fffff,
      armor: 0xff8c5a,
      duration: 0x38f2b8,
    };

    for (const id of Object.keys(colors) as PreviewId[]) {
      const key = GRIMOIRE_ICON_KEYS[id];
      if (this.textures.exists(key)) continue;
      this.tex(key, 48, 48, (g) => drawPreview(g, id, colors[id]));
    }
  }
}
