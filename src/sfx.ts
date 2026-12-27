import { BALANCE } from './balance';

/**
 * Sintetizzatore audio procedurale basato su Web Audio API (nessun file MP3/WAV esterno).
 *
 * Architettura del grafo audio:
 *   oscillatori / noise buffer -> filtri / gain inviluppo -> masterGain (SFX) -> outputGain (mute globale) -> DynamicsCompressor -> speaker
 *   musica (src/music.ts) -----------------------------------------------------> outputGain (mute globale) -> DynamicsCompressor -> speaker
 *
 * Nota browser: l'AudioContext parte `suspended` finché non avviene una gesture dell'utente,
 * quindi registriamo listener globali di sblocco al primo click/tasto/touch.
 */
export class SoundSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private outputGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlockListeners = new Set<() => void>();
  private suspendedByVisibility = false;
  // Rate-limiting (ms) per evitare clipping quando armi rapide sparano molti colpi insieme
  private lastShootAt = 0;
  private lastNeedlerAt = 0;
  private lastDroneZapAt = 0;
  private lastTurretAt = 0;
  private lastUiMoveAt = 0;

  // Nodi persistenti del suono continuo di ricarica scudo (chiusi quando lo scudo è pieno o interrotto)
  private rechargeOsc1: OscillatorNode | null = null;
  private rechargeOsc2: OscillatorNode | null = null;
  private rechargeFilter: BiquadFilterNode | null = null;
  private rechargeGain: GainNode | null = null;

  readonly counts = {
    shoot: 0,
    shieldBreak: 0,
    shieldLowBeep: 0,
    shieldRechargeStart: 0,
    shieldFull: 0,
    explosion: 0,
    levelUp: 0,
    pick: 0,
    crateBreak: 0,
    pickup: 0,
    chestOpen: 0,
    gravityPull: 0,
    needler: 0,
    supercombine: 0,
    laser: 0,
    droneZap: 0,
    alarmPulse: 0,
    victory: 0,
    activeCamo: 0,
    shotgun: 0,
    sniper: 0,
    rocket: 0,
    hammer: 0,
    turret: 0,
    emp: 0,
  };

  constructor() {
    if (typeof window !== 'undefined') {
      const onGesture = () => this.unlock();
      window.addEventListener('pointerdown', onGesture, { capture: true, passive: true });
      window.addEventListener('keydown', onGesture, { capture: true, passive: true });
      window.addEventListener('touchstart', onGesture, { capture: true, passive: true });
      // Su iOS il tocco sblocca l'audio solo quando il dito si solleva
      window.addEventListener('pointerup', onGesture, { capture: true, passive: true });
      window.addEventListener('touchend', onGesture, { capture: true, passive: true });
      window.addEventListener('click', onGesture, { capture: true, passive: true });
      const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
      if (nav.userActivation?.hasBeenActive) {
        this.unlock();
      }
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', () => {
          if (!this.ctx) return;
          if (document.hidden) {
            if (this.ctx.state === 'running') {
              this.suspendedByVisibility = true;
              this.ctx.suspend().catch(() => {});
            }
          } else if (this.suspendedByVisibility) {
            this.suspendedByVisibility = false;
            this.ctx
              .resume()
              .then(() => this.notifyUnlock())
              .catch(() => {});
          }
        });
      }
    }
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.value = BALANCE.audio.sfxMasterVolume;
      const output = ctx.createGain();
      output.gain.value = this.muted ? 0 : 1;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;
      master.connect(output);
      output.connect(comp);
      comp.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
      this.outputGain = output;
      this.noiseBuffer = this.createNoiseBuffer(ctx);
    }
    // iOS usa anche lo stato 'interrupted' (chiamata, blocco schermo): va ripreso allo stesso modo
    if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') {
      this.ctx
        .resume()
        .then(() => this.notifyUnlock())
        .catch(() => {});
    } else if (this.ctx.state === 'running') {
      this.notifyUnlock();
    }
  }

  /** Bus di uscita globale condiviso (es. per `MusicPlayer`), soggetto al mute globale `[M]` e al compressore. */
  getAudioBus(): { ctx: AudioContext; destination: GainNode } | null {
    if (!this.ctx || !this.outputGain) return null;
    return { ctx: this.ctx, destination: this.outputGain };
  }

  /** Registra un callback invocato quando l'AudioContext diventa `running`. Restituisce la funzione di unsubscribe. */
  onUnlock(listener: () => void): () => void {
    this.unlockListeners.add(listener);
    if (this.ctx?.state === 'running') {
      try {
        listener();
      } catch {
        // Ignore listener errors
      }
    }
    return () => {
      this.unlockListeners.delete(listener);
    };
  }

  private notifyUnlock(): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    for (const listener of this.unlockListeners) {
      try {
        listener();
      } catch {
        // Ignore listener errors
      }
    }
  }

  getContextState(): AudioContextState | 'uninitialized' {
    return this.ctx ? this.ctx.state : 'uninitialized';
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ctx && this.outputGain) {
      this.outputGain.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.015);
    }
    if (this.muted) this.stopShieldRecharge();
    return this.muted;
  }

  isRecharging(): boolean {
    return this.rechargeOsc1 !== null;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  playShoot(projectiles = 1): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const nowMs = performance.now();
    if (nowMs - this.lastShootAt < 45) return;
    this.lastShootAt = nowMs;

    const t = ctx.currentTime;

    // Bandpass noise burst (crisp rifle crack)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.4;
    filter.frequency.setValueAtTime(1900, t);
    filter.frequency.exponentialRampToValueAtTime(850, t + 0.055);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.06);

    // Ballistic triangle punch
    const jitter = 1 + (Math.random() - 0.5) * 0.12;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(230 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(62 * jitter, t + 0.05);
    const oGain = ctx.createGain();
    const peak = Math.min(0.34, 0.24 + Math.max(0, projectiles - 1) * 0.03);
    oGain.gain.setValueAtTime(peak, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.06);

    this.counts.shoot++;
  }

  playShieldBreak(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    // Descending power-down sawtooth
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.28);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, t);
    filter.frequency.exponentialRampToValueAtTime(300, t + 0.28);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.24, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);
    osc.connect(filter);
    filter.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.3);

    // Energy shatter burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.Q.value = 1.6;
    nFilter.frequency.setValueAtTime(1400, t);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.22, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.19);

    this.counts.shieldBreak++;
  }

  playShieldLowBeep(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(980, t);
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1470, t);

    const g1 = ctx.createGain();
    g1.gain.setValueAtTime(0.0001, t);
    g1.gain.linearRampToValueAtTime(0.16, t + 0.006);
    g1.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(0.06, t + 0.006);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(this.masterGain);
    g2.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.09);
    osc2.stop(t + 0.09);

    this.counts.shieldLowBeep++;
  }

  updateShieldRecharge(ratio: number): void {
    const r = Math.max(0, Math.min(1, ratio));
    const ctx = this.ready();
    if (!ctx || !this.masterGain) {
      this.stopShieldRecharge();
      return;
    }

    const t = ctx.currentTime;
    const baseFreq = 240 + r * 440;

    if (!this.rechargeOsc1 || !this.rechargeOsc2 || !this.rechargeGain || !this.rechargeFilter) {
      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(baseFreq, t);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(baseFreq * 1.5, t);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.12, t + 0.07);

      const subMix = ctx.createGain();
      subMix.gain.value = 0.35;

      osc1.connect(filter);
      osc2.connect(subMix);
      subMix.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc1.start(t);
      osc2.start(t);

      this.rechargeOsc1 = osc1;
      this.rechargeOsc2 = osc2;
      this.rechargeFilter = filter;
      this.rechargeGain = gain;
      this.counts.shieldRechargeStart++;
    } else {
      this.rechargeOsc1.frequency.setTargetAtTime(baseFreq, t, 0.03);
      this.rechargeOsc2.frequency.setTargetAtTime(baseFreq * 1.5, t, 0.03);
    }
  }

  stopShieldRecharge(): void {
    const osc1 = this.rechargeOsc1;
    const osc2 = this.rechargeOsc2;
    const filter = this.rechargeFilter;
    const gain = this.rechargeGain;

    this.rechargeOsc1 = null;
    this.rechargeOsc2 = null;
    this.rechargeFilter = null;
    this.rechargeGain = null;

    if (!osc1 && !osc2 && !gain) return;
    const ctx = this.ctx;
    if (ctx && gain) {
      const t = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.linearRampToValueAtTime(0.0001, t + 0.035);
      } catch {
        // Ignore scheduling errors on already-closed nodes
      }
      const stopAt = t + 0.04;
      try {
        osc1?.stop(stopAt);
        osc2?.stop(stopAt);
      } catch {
        // Ignore if already stopped
      }
      window.setTimeout(() => {
        try {
          osc1?.disconnect();
          osc2?.disconnect();
          filter?.disconnect();
          gain.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }, 60);
    } else {
      try {
        osc1?.stop();
        osc2?.stop();
        osc1?.disconnect();
        osc2?.disconnect();
        filter?.disconnect();
        gain?.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    }
  }

  playShieldFull(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const notes = [660, 990];
    notes.forEach((freq, i) => {
      const start = t + i * 0.055;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.15, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(start);
      osc.stop(start + 0.15);
    });
    this.counts.shieldFull++;
  }

  playExplosion(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    // Sub-bass thump
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + 0.34);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.48, t);
    subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
    sub.connect(subGain);
    subGain.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.36);

    // Filtered noise blast
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(2400, t);
    nFilter.frequency.exponentialRampToValueAtTime(200, t + 0.4);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.38, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.42);

    // Plasma shimmer
    const plasma = ctx.createOscillator();
    plasma.type = 'sawtooth';
    plasma.frequency.setValueAtTime(920, t);
    plasma.frequency.exponentialRampToValueAtTime(170, t + 0.26);
    const pFilter = ctx.createBiquadFilter();
    pFilter.type = 'bandpass';
    pFilter.Q.value = 3;
    pFilter.frequency.setValueAtTime(1200, t);
    pFilter.frequency.exponentialRampToValueAtTime(260, t + 0.26);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.18, t);
    pGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    plasma.connect(pFilter);
    pFilter.connect(pGain);
    pGain.connect(this.masterGain);
    plasma.start(t);
    plasma.stop(t + 0.28);

    this.counts.explosion++;
  }

  playLevelUp(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const start = t + i * 0.07;
      const dur = i === notes.length - 1 ? 0.36 : 0.24;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(freq, start);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      const triMix = ctx.createGain();
      triMix.gain.value = 0.3;

      osc1.connect(gain);
      osc2.connect(triMix);
      triMix.connect(gain);
      gain.connect(this.masterGain!);

      osc1.start(start);
      osc2.start(start);
      osc1.stop(start + dur + 0.02);
      osc2.stop(start + dur + 0.02);
    });
    this.counts.levelUp++;
  }

  playUpgradePick(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587, t);
    osc.frequency.exponentialRampToValueAtTime(880, t + 0.09);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.12);
    this.counts.pick++;
  }

  playCrateBreak(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(400, t + 0.14);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.24, t);
    nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.15);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.12);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.2, t);
    oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.14);
    this.counts.crateBreak++;
  }

  playPickup(kind: 'medkit' | 'shieldCell' | 'xpMagnet'): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    if (kind === 'medkit') {
      const notes = [440, 660];
      notes.forEach((f, i) => {
        const s = t + i * 0.06;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, s);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, s);
        g.gain.linearRampToValueAtTime(0.16, s + 0.008);
        g.gain.exponentialRampToValueAtTime(0.001, s + 0.16);
        osc.connect(g);
        g.connect(this.masterGain!);
        osc.start(s);
        osc.stop(s + 0.17);
      });
    } else if (kind === 'shieldCell') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, t);
      osc.frequency.exponentialRampToValueAtTime(1040, t + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.23);
    } else {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, t);
      osc.frequency.exponentialRampToValueAtTime(1100, t + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.29);
    }
    this.counts.pickup++;
  }

  playChestOpen(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
    notes.forEach((f, i) => {
      const s = t + i * 0.065;
      const dur = i === notes.length - 1 ? 0.42 : 0.2;
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, s);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, s);
      g.gain.linearRampToValueAtTime(0.17, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, s + dur);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(s);
      osc.stop(s + dur + 0.02);
    });
    this.counts.chestOpen++;
  }

  playGravityPull(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(95, t);
    osc1.frequency.exponentialRampToValueAtTime(190, t + 0.26);
    osc1.frequency.exponentialRampToValueAtTime(70, t + 0.45);
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(140, t);
    osc2.frequency.exponentialRampToValueAtTime(280, t + 0.26);
    osc2.frequency.exponentialRampToValueAtTime(100, t + 0.45);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.22, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.47);
    osc2.stop(t + 0.47);
    this.counts.gravityPull++;
  }

  playNeedler(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastNeedlerAt < 55) return;
    this.lastNeedlerAt = nowMs;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const j = 1 + (Math.random() - 0.5) * 0.14;
    osc.frequency.setValueAtTime(1400 * j, t);
    osc.frequency.exponentialRampToValueAtTime(820 * j, t + 0.055);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.058);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.062);
    this.counts.needler++;
  }

  playSupercombine(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.Q.value = 2.2;
    nf.frequency.setValueAtTime(2200, t);
    nf.frequency.exponentialRampToValueAtTime(600, t + 0.22);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.26, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.23);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(260, t + 0.2);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.23);
    this.counts.supercombine++;
  }

  playLaserBeam(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(520, t);
    osc1.frequency.exponentialRampToValueAtTime(75, t + 0.34);
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(260, t);
    osc2.frequency.exponentialRampToValueAtTime(48, t + 0.36);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2800, t);
    f.frequency.exponentialRampToValueAtTime(420, t + 0.35);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
    osc1.connect(f);
    osc2.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.38);
    osc2.stop(t + 0.38);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.22, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    noise.connect(f);
    noise.start(t);
    noise.stop(t + 0.3);
    this.counts.laser++;
  }

  playDroneZap(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastDroneZapAt < 70) return;
    this.lastDroneZapAt = nowMs;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1100, t);
    osc.frequency.exponentialRampToValueAtTime(480, t + 0.045);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.11, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.052);
    this.counts.droneZap++;
  }

  /** Segnale d'allarme bitonale periodico usato durante la fuga finale dal reattore. */
  playAlarmPulse(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(440, t);
    osc1.frequency.linearRampToValueAtTime(620, t + 0.14);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(220, t);
    osc2.frequency.linearRampToValueAtTime(310, t + 0.14);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.13, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(this.masterGain);
    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.17);
    osc2.stop(t + 0.17);
    this.counts.alarmPulse++;
  }

  /** Arpeggio sci-fi di vittoria (Do5 → Mi5 → Sol5 → Do6) riprodotto all'estrazione riuscita. */
  playVictory(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 -> E5 -> G5 -> C6
    notes.forEach((freq, i) => {
      const start = t + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const shimmer = ctx.createOscillator();
      shimmer.type = 'sine';
      shimmer.frequency.setValueAtTime(freq * 2, start);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, start + (i === notes.length - 1 ? 0.65 : 0.42));

      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.0001, start);
      sg.gain.linearRampToValueAtTime(0.04, start + 0.03);
      sg.gain.exponentialRampToValueAtTime(0.001, start + 0.45);

      osc.connect(g);
      shimmer.connect(sg);
      g.connect(this.masterGain!);
      sg.connect(this.masterGain!);
      osc.start(start);
      shimmer.start(start);
      osc.stop(start + 0.68);
      shimmer.stop(start + 0.48);
    });
    this.counts.victory++;
  }

  /** Effetto sonoro Mimetizzazione Attiva dell'Arbiter. */
  playActiveCamo(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, t);
    osc.frequency.exponentialRampToValueAtTime(280, t + 0.35);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1480, t);
    osc2.frequency.exponentialRampToValueAtTime(420, t + 0.32);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.14, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);

    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, t);
    g2.gain.linearRampToValueAtTime(0.06, t + 0.02);
    g2.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.Q.value = 3.2;
    nf.frequency.setValueAtTime(2600, t);
    nf.frequency.exponentialRampToValueAtTime(700, t + 0.35);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.1, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

    osc.connect(g);
    osc2.connect(g2);
    g.connect(this.masterGain);
    g2.connect(this.masterGain);
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(this.masterGain);

    osc.start(t);
    osc2.start(t);
    noise.start(t);
    osc.stop(t + 0.4);
    osc2.stop(t + 0.36);
    noise.stop(t + 0.38);
    this.counts.activeCamo++;
  }

  /** Colpo ravvicinato del fucile a pompa M90 / Scattershot. */
  playShotgun(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(2200, t);
    f.frequency.exponentialRampToValueAtTime(260, t + 0.16);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    noise.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.18);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.14);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.3, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
    this.counts.shotgun++;
  }

  /** Colpo perforante SRS99 / Raggio Binario. */
  playSniper(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(2800, t);
    f.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.3, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
    noise.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.24);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(920, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.22, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.21);
    this.counts.sniper++;
  }

  /** Lancio razzo M41 SPNKr / Hydra. */
  playRocketLaunch(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 0.9;
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(2100, t + 0.14);
    f.frequency.exponentialRampToValueAtTime(420, t + 0.28);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    noise.connect(f);
    f.connect(ng);
    ng.connect(this.masterGain);
    noise.start(t);
    noise.stop(t + 0.31);
    this.counts.rocket++;
  }

  /** Schianto del Martello Gravitazionale / Pugno di Rukt. */
  playHammerSlam(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.28);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.42, t);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(t);
    sub.stop(t + 0.31);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.22);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.18, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.25);
    this.counts.hammer++;
  }

  /** Raffica rapida della Torretta AIE-486H / Gauss M68. */
  playTurretShoot(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastTurretAt < 75) return;
    this.lastTurretAt = nowMs;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340 + Math.random() * 60, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.04);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
    osc.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.048);
    this.counts.turret++;
  }

  /** Impulso EMP del Drenaggio Energetico / Campo Rigeneratore. */
  playEmpPulse(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, t);
    osc.frequency.exponentialRampToValueAtTime(120, t + 0.24);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.27);
    this.counts.emp++;
  }

  /** Micro-tick discreto per navigazione menu con gamepad/frecce. */
  playUiMove(): void {
    const ctx = this.ready();
    if (!ctx || !this.masterGain) return;
    const nowMs = performance.now();
    if (nowMs - this.lastUiMoveAt < 35) return;
    this.lastUiMoveAt = nowMs;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.025);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.055, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.028);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.03);
  }
}

export const sfx = new SoundSynth();
