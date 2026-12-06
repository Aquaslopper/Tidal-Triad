// PS2-era inspired synthesized Web Audio SFX for Final Fantasy X mood
import { loadVolume, normalizeVolume, saveVolume } from './settings';

class SoundSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private ambientLfo: OscillatorNode | null = null;
  public muted: boolean = false;
  public ambientPlaying: boolean = false;
  public volume: number = loadVolume();

  /** Master level applies to both effects and surf, without changing their mix. */
  public setVolume(value: number) {
    this.volume = normalizeVolume(value);
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(0.42 * this.volume, this.ctx.currentTime);
    }
    saveVolume(this.volume);
  }

  public stopOceanAmbient() {
    if (this.ambientSource) {
      try {
        this.ambientSource.stop();
        this.ambientSource.disconnect();
      } catch { /* ignore */ }
      this.ambientSource = null;
    }
    if (this.ambientLfo) {
      try {
        this.ambientLfo.stop();
        this.ambientLfo.disconnect();
      } catch { /* ignore */ }
      this.ambientLfo = null;
    }
    this.ambientGain?.disconnect();
    this.ambientGain = null;
    this.ambientPlaying = false;
  }

  private initCtx() {
    if (!this.ctx) {
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioContextClass();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  /** Softer overall output so the retro effects sit gently under the game. */
  private out(ctx: AudioContext) {
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = 0.42 * this.volume;
      this.master.connect(ctx.destination);
    }
    return this.master;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.ambientGain) {
      this.ambientGain.gain.setValueAtTime(this.muted ? 0 : 0.06, this.ctx?.currentTime || 0);
    }
    return this.muted;
  }

  // PS2 cursor tick
  public cursor() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1320, ctx.currentTime + 0.04);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch { /* audio not allowed yet */ }
  }

  // PS2 confirm / card select chime
  public select() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      [523.25, 783.99, 1046.5].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.04);
        gain.gain.setValueAtTime(0.12, t + idx * 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.04 + 0.25);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + idx * 0.04);
        osc.stop(t + idx * 0.04 + 0.25);
      });
    } catch { /* ignore */ }
  }

  // Back / Cancel
  public cancel() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch { /* ignore */ }
  }

  // Satisfying card snap / beach sand placement thud
  public placeCard() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      // low thud
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.12);
      gain.gain.setValueAtTime(0.3, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      osc.start();
      osc.stop(t + 0.14);

      // card flick click
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'square';
      click.frequency.setValueAtTime(900, t);
      click.frequency.exponentialRampToValueAtTime(100, t + 0.03);
      clickGain.gain.setValueAtTime(0.15, t);
      clickGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      click.connect(clickGain);
      clickGain.connect(this.out(ctx));
      click.start();
      click.stop(t + 0.03);
    } catch { /* ignore */ }
  }

  // FFX magical card flip chime (sphere grid sound)
  public flip() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      // Shimmering arpeggio
      const notes = [659.25, 880, 1174.66, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t + idx * 0.03);
        gain.gain.setValueAtTime(0.15, t + idx * 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.03 + 0.3);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + idx * 0.03);
        osc.stop(t + idx * 0.03 + 0.3);
      });
    } catch { /* ignore */ }
  }

  // Same / Plus combo fanfare
  public combo() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      const chords = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chords.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t + idx * 0.05);
        gain.gain.setValueAtTime(0.18, t + idx * 0.05);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.05 + 0.45);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + idx * 0.05);
        osc.stop(t + idx * 0.05 + 0.45);
      });
    } catch { /* ignore */ }
  }

  // Chain Attack: rising tide sweep as captures roll across the board
  public chain() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      const notes = [392, 523.25, 659.25, 783.99, 1046.5, 1318.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t + idx * 0.045);
        gain.gain.setValueAtTime(0.08, t + idx * 0.045);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.35);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + idx * 0.045);
        osc.stop(t + idx * 0.045 + 0.35);
      });
    } catch { /* ignore */ }
  }

  // Victory fanfare (FF inspired brass/bell synth)
  public victory() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      // Classic triumphant fanfare notes: C - C - C - C - G# - A# - C
      const melody = [
        { f: 523.25, d: 0.12, w: 0.0 },
        { f: 523.25, d: 0.12, w: 0.14 },
        { f: 523.25, d: 0.12, w: 0.28 },
        { f: 523.25, d: 0.28, w: 0.42 },
        { f: 415.30, d: 0.28, w: 0.72 },
        { f: 466.16, d: 0.28, w: 1.02 },
        { f: 523.25, d: 0.60, w: 1.32 },
        { f: 659.25, d: 0.60, w: 1.32 },
        { f: 783.99, d: 0.80, w: 1.32 },
      ];
      melody.forEach(({ f, d, w }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + w);
        gain.gain.setValueAtTime(0.2, t + w);
        gain.gain.exponentialRampToValueAtTime(0.001, t + w + d);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + w);
        osc.stop(t + w + d);
      });
    } catch { /* ignore */ }
  }

  // Defeat melancholic tone (FFX Zanarkand chord flavor)
  public defeat() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      const notes = [
        { f: 440, w: 0 },
        { f: 392, w: 0.3 },
        { f: 349.23, w: 0.6 },
        { f: 293.66, w: 0.9 },
        { f: 220, w: 1.3 },
      ];
      notes.forEach(({ f, w }) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t + w);
        gain.gain.setValueAtTime(0.18, t + w);
        gain.gain.exponentialRampToValueAtTime(0.001, t + w + 0.6);
        osc.connect(gain);
        gain.connect(this.out(ctx));
        osc.start(t + w);
        osc.stop(t + w + 0.6);
      });
    } catch { /* ignore */ }
  }

  // Blitzball referee whistle!
  public whistle() {
    if (this.muted) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2600, t);
      osc.frequency.exponentialRampToValueAtTime(3200, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(2800, t + 0.25);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.out(ctx));
      osc.start(t);
      osc.stop(t + 0.28);
    } catch { /* ignore */ }
  }

  // Continuous soothing tropical ocean waves / surf ambient synthesizer
  public startOceanAmbient() {
    if (this.ambientPlaying) return;
    try {
      this.initCtx();
      const ctx = this.ctx!;
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      // Lowpass filter simulating ocean surf rolling in and out
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(350, ctx.currentTime);

      // LFO for surf wave rhythm
      const lfo = ctx.createOscillator();
      lfo.frequency.setValueAtTime(0.15, ctx.currentTime); // ~6.6 second wave cycle
      const lfoGain = ctx.createGain();
      lfoGain.gain.setValueAtTime(220, ctx.currentTime);
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(this.muted ? 0 : 0.06, ctx.currentTime);

      whiteNoise.connect(filter);
      filter.connect(gain);
      gain.connect(this.out(ctx));

      whiteNoise.start();
      lfo.start();

      this.ambientSource = whiteNoise;
      this.ambientLfo = lfo;
      this.ambientGain = gain;
      this.ambientPlaying = true;
    } catch { /* user gesture needed */ }
  }
}

export const sound = new SoundSystem();
