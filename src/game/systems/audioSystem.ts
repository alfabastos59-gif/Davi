import { ASSETS, AudioSettings, SceneMusicTheme, TrashKind } from '../../types/game';

type EmbeddedTheme = 'stage1' | 'action';

class HybridAudioSystem {
  private beachAudio: HTMLAudioElement | null = null;
  // Trilhas originais embutidas como dados (src/assets/audio/*TrackData.ts),
  // carregadas sob demanda só quando a fase pede a música.
  private embeddedAudio = new Map<EmbeddedTheme, HTMLAudioElement>();
  private embeddedLoading = new Map<EmbeddedTheme, Promise<HTMLAudioElement>>();
  private sfxPools = new Map<string, HTMLAudioElement[]>();
  private ctx: AudioContext | null = null;
  private unlocked = false;
  private currentTheme: SceneMusicTheme = 'none';
  private synthTimer: number | null = null;
  private synthStep = 0;
  private lastPointsSfxAt = 0;

  private settings: AudioSettings = {
    musicEnabled: true,
    sfxEnabled: true,
    musicVolume: 0.42,
    sfxVolume: 0.78,
  };

  constructor() {
    if (typeof window === 'undefined') return;
    this.beachAudio = new Audio(ASSETS.audio.beachMusic);
    this.beachAudio.loop = true;
    this.beachAudio.preload = 'auto';
    this.beachAudio.volume = this.settings.musicVolume;

    this.createPool('pickup', ASSETS.audio.pickup, 4);
    this.createPool('hit', ASSETS.audio.hit, 4);
    this.createPool('turbo', ASSETS.audio.turbo, 3);
    this.createPool('fanfare', ASSETS.audio.fanfare, 2);
  }

  private createPool(key: string, url: string, count: number) {
    const arr: HTMLAudioElement[] = [];
    for (let i = 0; i < count; i++) {
      const a = new Audio(url);
      a.preload = 'auto';
      a.volume = this.settings.sfxVolume;
      arr.push(a);
    }
    this.sfxPools.set(key, arr);
  }

  public unlock() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
        } catch {
          // ignore
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.syncMusicPlayback();
  }

  public applySettings(next: AudioSettings) {
    this.settings = { ...next };
    if (this.beachAudio) {
      this.beachAudio.volume = this.settings.musicEnabled ? this.settings.musicVolume : 0;
    }
    this.embeddedAudio.forEach((a) => {
      a.volume = this.settings.musicEnabled ? this.settings.musicVolume : 0;
    });
    this.sfxPools.forEach((pool) => {
      pool.forEach((a) => {
        a.volume = this.settings.sfxEnabled ? this.settings.sfxVolume : 0;
      });
    });
    this.syncMusicPlayback();
  }

  public setTheme(theme: SceneMusicTheme) {
    if (this.currentTheme === theme) {
      this.syncMusicPlayback();
      return;
    }
    this.currentTheme = theme;
    this.synthStep = 0;
    this.stopSynthLoop();
    if (this.beachAudio && theme !== 'beach') {
      this.beachAudio.pause();
    }
    this.embeddedAudio.forEach((a, t) => {
      if (t !== theme) {
        a.pause();
        a.currentTime = 0;
      }
    });
    this.syncMusicPlayback();
  }

  private pauseEmbedded() {
    this.embeddedAudio.forEach((a) => a.pause());
  }

  private loadEmbedded(theme: EmbeddedTheme): Promise<HTMLAudioElement> {
    const ready = this.embeddedAudio.get(theme);
    if (ready) return Promise.resolve(ready);
    const loading = this.embeddedLoading.get(theme);
    if (loading) return loading;
    const promise = (async () => {
      const mod =
        theme === 'stage1'
          ? await import('../../assets/audio/praiaTrackData')
          : await import('../../assets/audio/corridaTrackData');
      const base64 =
        theme === 'stage1'
          ? (mod as { PRAIA_TRACK_MP3_BASE64: string }).PRAIA_TRACK_MP3_BASE64
          : (mod as { CORRIDA_TRACK_MP3_BASE64: string }).CORRIDA_TRACK_MP3_BASE64;
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' }));
      const audio = new Audio(url);
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = this.settings.musicVolume;
      this.embeddedAudio.set(theme, audio);
      return audio;
    })();
    this.embeddedLoading.set(theme, promise);
    return promise.finally(() => this.embeddedLoading.delete(theme));
  }

  private playEmbedded(theme: EmbeddedTheme) {
    void this.loadEmbedded(theme)
      .then((audio) => {
        if (
          this.currentTheme !== theme ||
          !this.unlocked ||
          !this.settings.musicEnabled ||
          this.settings.musicVolume <= 0.005
        ) {
          return;
        }
        audio.volume = this.settings.musicVolume;
        if (audio.paused) audio.play().catch(() => {});
      })
      .catch(() => {});
  }

  private stopSynthLoop() {
    if (this.synthTimer !== null) {
      window.clearInterval(this.synthTimer);
      this.synthTimer = null;
    }
  }

  private syncMusicPlayback() {
    if (!this.unlocked || !this.settings.musicEnabled || this.settings.musicVolume <= 0.005) {
      this.beachAudio?.pause();
      this.pauseEmbedded();
      this.stopSynthLoop();
      return;
    }

    if (this.currentTheme === 'beach') {
      this.stopSynthLoop();
      this.pauseEmbedded();
      if (this.beachAudio) {
        this.beachAudio.volume = this.settings.musicVolume;
        if (this.beachAudio.paused) {
          this.beachAudio.play().catch(() => {});
        }
      }
      return;
    }

    if (this.currentTheme === 'stage1' || this.currentTheme === 'action') {
      this.stopSynthLoop();
      this.beachAudio?.pause();
      this.embeddedAudio.forEach((a, t) => {
        if (t !== this.currentTheme) a.pause();
      });
      this.playEmbedded(this.currentTheme);
      return;
    }

    this.beachAudio?.pause();
    this.pauseEmbedded();
    if (this.currentTheme === 'none') {
      this.stopSynthLoop();
      return;
    }

    if (this.synthTimer === null) {
      const tempoMs =
        this.currentTheme === 'circus'
          ? 155
          : this.currentTheme === 'boss'
            ? 210
            : this.currentTheme === 'cave'
              ? 320
              : this.currentTheme === 'victory'
                ? 240
                : 270;

      // Playful circus calliope melody inspired by classic carnival/circus march ("Entry of the Gladiators" feel!)
      const circusLead = [
        523.25, 493.88, 466.16, 440, 415.3, 440, 466.16, 493.88,
        523.25, 659.25, 783.99, 659.25, 587.33, 523.25, 493.88, 392,
        587.33, 554.37, 523.25, 493.88, 466.16, 493.88, 523.25, 587.33,
        659.25, 783.99, 880, 783.99, 698.46, 659.25, 587.33, 0,
        783.99, 739.99, 698.46, 659.25, 698.46, 783.99, 880, 783.99,
        1046.5, 987.77, 880, 783.99, 698.46, 659.25, 587.33, 523.25,
      ];
      const circusBass = [130.81, 196, 130.81, 196, 146.83, 196, 146.83, 196, 174.61, 130.81, 196, 130.81];

      const melodies: Record<Exclude<SceneMusicTheme, 'beach' | 'stage1' | 'action' | 'none'>, number[]> = {
        reef: [392, 493.88, 587.33, 493.88, 440, 523.25, 659.25, 523.25, 392, 440, 493.88, 587.33, 659.25, 587.33, 493.88, 440],
        cave: [261.63, 311.13, 392, 311.13, 293.66, 349.23, 440, 349.23, 246.94, 293.66, 369.99, 293.66, 261.63, 311.13, 392, 523.25],
        boss: [220, 220, 261.63, 220, 293.66, 261.63, 246.94, 196, 220, 220, 329.63, 293.66, 261.63, 246.94, 220, 164.81],
        circus: circusLead,
        victory: [523.25, 659.25, 783.99, 1046.5, 783.99, 880, 1046.5, 0, 587.33, 739.99, 880, 1174.66, 1046.5, 987.77, 1046.5, 0],
      };

      const notes = melodies[this.currentTheme];
      const wave: OscillatorType =
        this.currentTheme === 'boss'
          ? 'sawtooth'
          : this.currentTheme === 'cave'
            ? 'sine'
            : 'triangle';

      this.synthTimer = window.setInterval(() => {
        if (!this.settings.musicEnabled || this.settings.musicVolume <= 0.005 || !this.ctx) return;
        const step = this.synthStep;
        const freq = notes[step % notes.length];
        this.synthStep++;

        if (this.currentTheme === 'circus') {
          const vol = this.settings.musicVolume;
          // Bright calliope lead (triangle + soft square harmonic)
          if (freq > 0) {
            this.playTone(freq, (tempoMs / 1000) * 0.78, 'triangle', vol * 0.14);
            this.playTone(freq * 2, (tempoMs / 1000) * 0.45, 'square', vol * 0.032);
          }
          // Classic bouncy circus "OOM - PAH" accompaniment
          if (step % 4 === 0) {
            const bass = circusBass[Math.floor(step / 4) % circusBass.length];
            this.playTone(bass, (tempoMs / 1000) * 1.15, 'triangle', vol * 0.18);
          } else if (step % 4 === 2) {
            // Crisp carnival "pah" chord stab
            const isG = Math.floor(step / 8) % 2 === 1;
            const c1 = isG ? 293.66 : 261.63;
            const c2 = isG ? 392 : 329.63;
            this.playTone(c1, (tempoMs / 1000) * 0.48, 'square', vol * 0.035);
            this.playTone(c2, (tempoMs / 1000) * 0.48, 'square', vol * 0.035);
          }
          return;
        }

        if (freq > 0) {
          this.playTone(
            freq,
            (tempoMs / 1000) * 0.85,
            wave,
            this.settings.musicVolume * (this.currentTheme === 'boss' ? 0.09 : 0.14),
          );
          if (this.synthStep % 2 === 0) {
            this.playTone(
              freq * 0.5,
              (tempoMs / 1000) * 0.9,
              'sine',
              this.settings.musicVolume * 0.12,
            );
          }
        }
      }, tempoMs);
    }
  }

  private playPool(key: string, rate = 1, gainScale = 1) {
    if (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0.005) return;
    const pool = this.sfxPools.get(key);
    if (!pool || pool.length === 0) return;
    const el = pool.find((a) => a.paused || a.ended) || pool[0];
    try {
      el.currentTime = 0;
      el.playbackRate = rate;
      el.volume = Math.min(1, this.settings.sfxVolume * gainScale);
      el.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
    endFreq?: number,
  ) {
    if (!this.ctx) return;
    try {
      const start = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);
      if (endFreq !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
      }
      gain.gain.setValueAtTime(Math.max(0.0001, volume), start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + duration + 0.02);
    } catch {
      // ignore
    }
  }

  private sfxVol(mult: number) {
    return this.settings.sfxEnabled ? this.settings.sfxVolume * mult : 0;
  }

  public playPoints() {
    if (!this.settings.sfxEnabled || this.settings.sfxVolume <= 0.005) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastPointsSfxAt < 55) return;
    this.lastPointsSfxAt = now;

    // Bright rising 2-note 8-bit/arcade chime: quick B5 -> resonant E6 ("ba-DING!")
    this.playTone(987.77, 0.075, 'triangle', this.sfxVol(0.24), 0);
    this.playTone(1318.51, 0.28, 'triangle', this.sfxVol(0.26), 0.068);
    this.playTone(2637.02, 0.22, 'sine', this.sfxVol(0.08), 0.072);
  }

  public playTrash(kind: TrashKind) {
    if (!this.settings.sfxEnabled) return;
    if (kind === 'bottle') {
      this.playPool('pickup', 0.95, 0.6);
    } else if (kind === 'cap') {
      this.playPool('pickup', 1.12, 0.6);
    } else {
      this.playPool('pickup', 1.28, 0.65);
    }
    this.playPoints();
  }

  public playCoin() {
    if (!this.settings.sfxEnabled) return;
    this.playPoints();
  }

  public playWaterSplash() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(220, 0.14, 'sine', this.sfxVol(0.14), 0, 95);
    this.playTone(340, 0.12, 'triangle', this.sfxVol(0.08), 0.03, 180);
  }

  public playPurchase() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(523.25, 0.09, 'triangle', this.sfxVol(0.22), 0);
    this.playTone(659.25, 0.09, 'triangle', this.sfxVol(0.22), 0.07);
    this.playTone(783.99, 0.18, 'triangle', this.sfxVol(0.25), 0.14);
  }

  public playJump(isDouble = false) {
    if (!this.settings.sfxEnabled) return;
    this.playTone(isDouble ? 420 : 280, 0.14, 'triangle', this.sfxVol(0.18), 0, isDouble ? 760 : 540);
  }

  public playThrowPopsicle() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(620, 0.12, 'sine', this.sfxVol(0.2), 0, 260);
  }

  public playFreeze() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(1174, 0.22, 'sine', this.sfxVol(0.22), 0, 587);
    this.playTone(1567, 0.28, 'triangle', this.sfxVol(0.16), 0.06, 987);
  }

  public playExplosion() {
    if (!this.settings.sfxEnabled) return;
    this.playPool('turbo', 0.82, 0.9);
    this.playPool('hit', 0.7, 0.9);
  }

  public playPowerBoost() {
    if (!this.settings.sfxEnabled) return;
    this.playPool('turbo', 1.1, 0.85);
  }

  public playCrabHit() {
    if (!this.settings.sfxEnabled) return;
    // Comical cartoon impact + springy boing ("BONK-boiiing-wop!")
    this.playTone(190, 0.08, 'triangle', this.sfxVol(0.28), 0, 75);
    this.playTone(255, 0.14, 'triangle', this.sfxVol(0.24), 0.055, 655);
    this.playTone(655, 0.24, 'sine', this.sfxVol(0.22), 0.19, 215);
    this.playTone(510, 0.13, 'sine', this.sfxVol(0.11), 0.06, 1060);
    this.playTone(1060, 0.18, 'triangle', this.sfxVol(0.09), 0.18, 350);
  }

  public playCrabAttack() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(210, 0.16, 'sawtooth', this.sfxVol(0.16), 0, 120);
  }

  public playPlayerHurt() {
    if (!this.settings.sfxEnabled) return;
    this.playPool('hit', 0.75, 0.9);
  }

  public playCheckpoint() {
    if (!this.settings.sfxEnabled) return;
    this.playPool('fanfare', 1.15, 0.75);
  }

  public playVictory() {
    if (!this.settings.sfxEnabled) return;
    this.playPool('fanfare', 1.0, 0.9);
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
      this.playTone(n, i === 3 ? 0.45 : 0.14, 'triangle', this.sfxVol(0.22), i * 0.12),
    );
  }

  public playClick() {
    if (!this.settings.sfxEnabled) return;
    this.playTone(640, 0.055, 'sine', this.sfxVol(0.12));
  }
}

export const audioSystem = new HybridAudioSystem();
