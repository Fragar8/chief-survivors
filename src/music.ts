import { BALANCE } from './balance';
import { sfx } from './sfx';

const MUSIC_MUTE_STORAGE_KEY = 'chief_survivors_music_muted';

export type MusicLoadState = 'idle' | 'loading' | 'ready' | 'missing';

export type MusicTrackId = keyof typeof BALANCE.audio.musicTracks;

interface TrackState {
  loadState: MusicLoadState;
  url: string | null;
  buffer: AudioBuffer | null;
  promise: Promise<AudioBuffer | null> | null;
  loopEndSec: number; // 0 = fine del file
}

export interface MusicStatus {
  track: MusicTrackId;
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
 * Brani: `home` (menu) e uno per campagna (`battle`, `halo2`), con i file in `BALANCE.audio.musicTracks`.
 * Se il file di un brano non è presente, resta silenzioso in stato `'missing'` senza errori né blocchi.
 */
export class MusicPlayer {
  private readonly tracks: Record<MusicTrackId, TrackState> = {
    home: { loadState: 'idle', url: null, buffer: null, promise: null, loopEndSec: 0 },
    battle: { loadState: 'idle', url: null, buffer: null, promise: null, loopEndSec: 0 },
    halo2: { loadState: 'idle', url: null, buffer: null, promise: null, loopEndSec: 0 },
  };
  private track: MusicTrackId = 'battle';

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

  constructor() {
    this.muted = this.readStoredMute();
    if (typeof window !== 'undefined') {
      sfx.onUnlock(() => {
        this.ensureBus();
        const id = this.track;
        void this.ensureLoaded(id).then((buf) => {
          if (buf && this.wantPlaying && !this.playing && this.track === id) {
            this.startSource(buf);
          }
          // Dal menu prepara già il brano della missione, così parte subito
          if (this.track === 'home') void this.ensureLoaded('battle');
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

  private async ensureLoaded(id: MusicTrackId): Promise<AudioBuffer | null> {
    const track = this.tracks[id];
    if (track.buffer) return track.buffer;
    if (track.loadState === 'missing') return null;
    if (track.promise) return track.promise;

    const bus = sfx.getAudioBus();
    if (!bus) return null;

    track.loadState = 'loading';
    track.promise = (async () => {
      for (const url of BALANCE.audio.musicTracks[id]) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const ct = (res.headers.get('content-type') ?? '').toLowerCase();
          if (ct.includes('text/html')) continue;
          const arr = await res.arrayBuffer();
          const decoded = await bus.ctx.decodeAudioData(arr);
          track.loopEndSec = this.fadeOutEnd(decoded, BALANCE.audio.musicEndFadeSec[id]);
          track.buffer = decoded;
          track.url = url;
          track.loadState = 'ready';
          return decoded;
        } catch {
          // Try next candidate
        }
      }
      track.loadState = 'missing';
      return null;
    })().finally(() => {
      track.promise = null;
    });

    return track.promise;
  }

  /**
   * Sfuma a zero la coda del brano, direttamente nei campioni: vale a ogni giro del loop.
   * Ignora il silenzio finale del file e restituisce il punto (in secondi) da cui ripartire.
   */
  private fadeOutEnd(buf: AudioBuffer, seconds: number): number {
    if (seconds <= 0) return 0;
    const channels = Array.from({ length: buf.numberOfChannels }, (_, c) => buf.getChannelData(c));
    let end = buf.length;
    while (end > 0 && channels.every((d) => Math.abs(d[end - 1]) < 0.001)) end--;
    const n = Math.min(end, Math.floor(seconds * buf.sampleRate));
    if (n <= 0) return 0;
    for (const data of channels) {
      const tail = data.subarray(end - n, end);
      for (let i = 0; i < n; i++) tail[i] *= Math.cos((((i + 1) / n) * Math.PI) / 2);
    }
    return end / buf.sampleRate;
  }

  /** Un brano decodificato occupa decine di MB: in missione resta in memoria solo quello in uso (più il menu). */
  private releaseOtherBattleTracks(keep: MusicTrackId): void {
    for (const id of Object.keys(this.tracks) as MusicTrackId[]) {
      const track = this.tracks[id];
      if (id === 'home' || id === keep || !track.buffer) continue;
      track.buffer = null;
      track.loadState = 'idle';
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
    src.loopEnd = this.tracks[this.track].loopEndSec;

    const fade = ctx.createGain();
    fade.gain.setValueAtTime(0.0001, t);
    fade.gain.linearRampToValueAtTime(BALANCE.audio.musicTrackVolumeMul[this.track], t + Math.max(0.02, BALANCE.audio.musicFadeInSec));

    src.connect(fade);
    fade.connect(filter);
    src.start(t);

    this.source = src;
    this.fadeGain = fade;
    this.playing = true;
  }

  play(opts?: { restart?: boolean; track?: MusicTrackId }): void {
    const restart = Boolean(opts?.restart);
    const id = opts?.track ?? 'battle';
    if (id !== this.track) {
      // Cambio brano: il vecchio sfuma mentre entra il nuovo
      this.stop();
      this.track = id;
    }
    if (id !== 'home') this.releaseOtherBattleTracks(id);
    this.wantPlaying = true;
    this.setDucked(false);
    sfx.unlock();

    if (this.playing && !restart) {
      const nodes = this.ensureBus();
      if (nodes && this.fadeGain) {
        const t = nodes.ctx.currentTime;
        this.fadeGain.gain.cancelScheduledValues(t);
        this.fadeGain.gain.setTargetAtTime(BALANCE.audio.musicTrackVolumeMul[id], t, 0.06);
      }
      return;
    }

    this.sessionId++;
    const sid = this.sessionId;
    if (this.source || this.fadeGain) {
      this.disposeSourceNow(this.source, this.fadeGain);
      this.source = null;
      this.fadeGain = null;
      this.playing = false;
    }

    const ready = this.tracks[id].buffer;
    if (ready) {
      this.startSource(ready);
      return;
    }

    void this.ensureLoaded(id).then((buf) => {
      if (buf && this.wantPlaying && !this.playing && this.sessionId === sid) {
        this.startSource(buf);
      }
    });
  }

  stop(fadeSec: number = BALANCE.audio.musicFadeOutSec): void {
    this.wantPlaying = false;
    this.sessionId++;
    this.ducked = false;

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
        oldSrc.onended = () => this.disposeSourceNow(oldSrc, oldFade);
        oldSrc.stop(t + fadeSec + 0.03);
      } catch {
        this.disposeSourceNow(oldSrc, oldFade);
      }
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
      track: this.track,
      loadState: this.tracks[this.track].loadState,
      playing: this.playing,
      wantPlaying: this.wantPlaying,
      ducked: this.ducked,
      muted: this.muted,
      trackUrl: this.tracks[this.track].url,
    };
  }
}

export const music = new MusicPlayer();
