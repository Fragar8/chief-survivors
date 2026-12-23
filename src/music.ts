import { BALANCE } from './balance';
import { sfx } from './sfx';

const MUSIC_MUTE_STORAGE_KEY = 'chief_survivors_music_muted';

export type MusicLoadState = 'idle' | 'loading' | 'ready' | 'missing';

export interface MusicStatus {
  loadState: MusicLoadState;
  playing: boolean;
  wantPlaying: boolean;
  ducked: boolean;
  muted: boolean;
  trackUrl: string | null;
}

/**
 * Player musicale gapless basato sulla Web Audio API, collegato al bus di uscita
 * globale di `sfx.ts` (così `[M]` silenzia sia SFX sia Musica e tutto passa dal compressore).
 *
 * Grafo audio:
 *   AudioBufferSourceNode (loop) -> fadeGain -> BiquadFilter (lowpass) -> duckGain -> musicGain -> sfx.outputGain
 *
 * Carica la prima traccia disponibile tra `BALANCE.audio.musicTrackCandidates` (es. `assets/music/theme.mp3`).
 * Se nessun file è presente, resta silenzioso in stato `'missing'` senza errori né blocchi.
 */
export class MusicPlayer {
  private loadState: MusicLoadState = 'idle';
  private trackUrl: string | null = null;
  private buffer: AudioBuffer | null = null;
  private loadPromise: Promise<AudioBuffer | null> | null = null;

  private wantPlaying = false;
  private playing = false;
  private ducked = false;
  private muted = false;
  private sessionId = 0;

  private filter: BiquadFilterNode | null = null;
  private duckGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private connectedCtx: AudioContext | null = null;

  private source: AudioBufferSourceNode | null = null;
  private fadeGain: GainNode | null = null;
  private stopTimer: number | null = null;

  constructor() {
    this.muted = this.readStoredMute();
    if (typeof window !== 'undefined') {
      sfx.onUnlock(() => {
        this.ensureBus();
        void this.ensureLoaded().then((buf) => {
          if (buf && this.wantPlaying && !this.playing) {
            this.startSource(buf);
          }
        });
      });
    }
  }

  private readStoredMute(): boolean {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      return window.localStorage.getItem(MUSIC_MUTE_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private persistMute(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(MUSIC_MUTE_STORAGE_KEY, this.muted ? '1' : '0');
    } catch {
      // Ignore storage errors (e.g. private browsing)
    }
  }

  private ensureBus(): { ctx: AudioContext; filter: BiquadFilterNode; duckGain: GainNode; musicGain: GainNode } | null {
    const bus = sfx.getAudioBus();
    if (!bus) return null;

    if (this.connectedCtx !== bus.ctx || !this.filter || !this.duckGain || !this.musicGain) {
      const filter = bus.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.value = 0.7;
      filter.frequency.value = this.ducked ? BALANCE.audio.musicDuckFilterHz : BALANCE.audio.musicNormalFilterHz;

      const duckGain = bus.ctx.createGain();
      duckGain.gain.value = this.ducked ? BALANCE.audio.musicDuckVolumeMul : 1;

      const musicGain = bus.ctx.createGain();
      musicGain.gain.value = this.muted ? 0 : BALANCE.audio.musicVolume;

      filter.connect(duckGain);
      duckGain.connect(musicGain);
      musicGain.connect(bus.destination);

      this.connectedCtx = bus.ctx;
      this.filter = filter;
      this.duckGain = duckGain;
      this.musicGain = musicGain;
    }

    return {
      ctx: bus.ctx,
      filter: this.filter,
      duckGain: this.duckGain,
      musicGain: this.musicGain,
    };
  }

  private async ensureLoaded(): Promise<AudioBuffer | null> {
    if (this.buffer) return this.buffer;
    if (this.loadState === 'missing') return null;
    if (this.loadPromise) return this.loadPromise;

    const bus = sfx.getAudioBus();
    if (!bus) return null;

    this.loadState = 'loading';
    this.loadPromise = (async () => {
      for (const url of BALANCE.audio.musicTrackCandidates) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const ct = (res.headers.get('content-type') ?? '').toLowerCase();
          if (ct.includes('text/html')) continue;
          const arr = await res.arrayBuffer();
          const decoded = await bus.ctx.decodeAudioData(arr);
          this.buffer = decoded;
          this.trackUrl = url;
          this.loadState = 'ready';
          return decoded;
        } catch {
          // Try next candidate
        }
      }
      this.loadState = 'missing';
      return null;
    })().finally(() => {
      this.loadPromise = null;
    });

    return this.loadPromise;
  }

  private clearStopTimer(): void {
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
  }

  private disposeSourceNow(src: AudioBufferSourceNode | null, fade: GainNode | null): void {
    try {
      src?.stop();
    } catch {
      // Ignore if already stopped
    }
    try {
      src?.disconnect();
      fade?.disconnect();
    } catch {
      // Ignore disconnect errors
    }
  }

  private startSource(buf: AudioBuffer): void {
    const nodes = this.ensureBus();
    if (!nodes || nodes.ctx.state !== 'running') return;

    this.clearStopTimer();
    if (this.source || this.fadeGain) {
      this.disposeSourceNow(this.source, this.fadeGain);
      this.source = null;
      this.fadeGain = null;
    }

    const { ctx, filter, duckGain, musicGain } = nodes;
    const t = ctx.currentTime;

    filter.frequency.setTargetAtTime(
      this.ducked ? BALANCE.audio.musicDuckFilterHz : BALANCE.audio.musicNormalFilterHz,
      t,
      0.04,
    );
    duckGain.gain.setTargetAtTime(this.ducked ? BALANCE.audio.musicDuckVolumeMul : 1, t, 0.04);
    musicGain.gain.setTargetAtTime(this.muted ? 0 : BALANCE.audio.musicVolume, t, 0.02);

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const fade = ctx.createGain();
    fade.gain.setValueAtTime(0.0001, t);
    fade.gain.linearRampToValueAtTime(1, t + Math.max(0.02, BALANCE.audio.musicFadeInSec));

    src.connect(fade);
    fade.connect(filter);
    src.start(t);

    this.source = src;
    this.fadeGain = fade;
    this.playing = true;
  }

  play(opts?: { restart?: boolean }): void {
    const restart = Boolean(opts?.restart);
    this.wantPlaying = true;
    this.setDucked(false);
    sfx.unlock();

    if (this.playing && !restart) {
      const nodes = this.ensureBus();
      if (nodes && this.fadeGain) {
        const t = nodes.ctx.currentTime;
        this.fadeGain.gain.cancelScheduledValues(t);
        this.fadeGain.gain.setTargetAtTime(1, t, 0.06);
      }
      return;
    }

    this.sessionId++;
    const sid = this.sessionId;
    this.clearStopTimer();
    if (this.source || this.fadeGain) {
      this.disposeSourceNow(this.source, this.fadeGain);
      this.source = null;
      this.fadeGain = null;
      this.playing = false;
    }

    if (this.buffer) {
      this.startSource(this.buffer);
      return;
    }

    void this.ensureLoaded().then((buf) => {
      if (buf && this.wantPlaying && this.sessionId === sid) {
        this.startSource(buf);
      }
    });
  }

  stop(fadeSec: number = BALANCE.audio.musicFadeOutSec): void {
    this.wantPlaying = false;
    this.sessionId++;
    this.ducked = false;
    this.clearStopTimer();

    const oldSrc = this.source;
    const oldFade = this.fadeGain;
    this.source = null;
    this.fadeGain = null;
    this.playing = false;

    if (!oldSrc) return;

    const ctx = this.connectedCtx;
    if (ctx && oldFade && fadeSec > 0) {
      const t = ctx.currentTime;
      try {
        oldFade.gain.cancelScheduledValues(t);
        oldFade.gain.setValueAtTime(Math.max(0.0001, oldFade.gain.value), t);
        oldFade.gain.linearRampToValueAtTime(0.0001, t + fadeSec);
        oldSrc.stop(t + fadeSec + 0.03);
      } catch {
        // Ignore scheduling errors
      }
      this.stopTimer = window.setTimeout(() => {
        this.stopTimer = null;
        this.disposeSourceNow(oldSrc, oldFade);
      }, Math.ceil((fadeSec + 0.08) * 1000));
    } else {
      this.disposeSourceNow(oldSrc, oldFade);
    }
  }

  setDucked(ducked: boolean): void {
    this.ducked = ducked;
    const ctx = this.connectedCtx;
    if (!ctx || !this.filter || !this.duckGain) return;
    const t = ctx.currentTime;
    this.filter.frequency.setTargetAtTime(
      ducked ? BALANCE.audio.musicDuckFilterHz : BALANCE.audio.musicNormalFilterHz,
      t,
      0.08,
    );
    this.duckGain.gain.setTargetAtTime(ducked ? BALANCE.audio.musicDuckVolumeMul : 1, t, 0.08);
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.persistMute();
    if (this.connectedCtx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(
        this.muted ? 0 : BALANCE.audio.musicVolume,
        this.connectedCtx.currentTime,
        0.02,
      );
    }
    return this.muted;
  }

  getStatus(): MusicStatus {
    return {
      loadState: this.loadState,
      playing: this.playing,
      wantPlaying: this.wantPlaying,
      ducked: this.ducked,
      muted: this.muted,
      trackUrl: this.trackUrl,
    };
  }
}

export const music = new MusicPlayer();
