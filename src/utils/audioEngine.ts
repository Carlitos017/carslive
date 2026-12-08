import { MusicTrack } from '../types';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private loopTimer: number | null = null;
  private isMuted = true;
  private currentStyle: MusicTrack['style'] | null = null;
  private step = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.isMuted = muted;
    if (muted) {
      this.stopLoop();
    } else if (this.currentStyle) {
      this.startLoop(this.currentStyle);
    }
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public playTrack(track: MusicTrack, forceUnmute = false) {
    if (forceUnmute) {
      this.isMuted = false;
    }
    this.currentStyle = track.style;
    if (!this.isMuted) {
      this.startLoop(track.style, track.bpm);
    }
  }

  public stopLoop() {
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
  }

  private startLoop(style: MusicTrack['style'], bpm = 115) {
    this.stopLoop();
    const ctx = this.ensureContext();
    if (!ctx) return;

    const stepMs = Math.max(110, Math.floor((60000 / bpm) / 2));
    this.step = 0;

    const scales: Record<MusicTrack['style'], number[]> = {
      'tokyo-lofi': [261.63, 311.13, 349.23, 392.0, 466.16],
      'synth-wave': [220.0, 261.63, 329.63, 392.0, 440.0],
      'urban-rooftop': [196.0, 233.08, 293.66, 349.23, 392.0],
      'kitchen-jazz': [293.66, 349.23, 440.0, 523.25, 587.33],
      'esports-pulse': [164.81, 196.0, 246.94, 329.63, 392.0],
      'founder-anthem': [261.63, 329.63, 392.0, 523.25, 659.25],
    };

    const notes = scales[style];

    this.loopTimer = window.setInterval(() => {
      if (this.isMuted || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;

      // Kick / bass on even beats
      if (this.step % 4 === 0) {
        this.triggerBass(now, notes[0] * 0.5, 0.14);
      } else if (this.step % 4 === 2 && style === 'esports-pulse') {
        this.triggerBass(now, notes[1] * 0.5, 0.1);
      }

      // Melodic pluck
      if (this.step % 2 === 0 || style === 'synth-wave') {
        const idx = (this.step * 3 + (style.length % 3)) % notes.length;
        this.triggerPluck(now, notes[idx], style === 'tokyo-lofi' ? 'sine' : 'triangle', 0.055);
      }

      // Subtle hi-hat
      if (this.step % 2 === 1) {
        this.triggerHat(now, 0.018);
      }

      this.step = (this.step + 1) % 16;
    }, stepMs);
  }

  private triggerBass(time: number, freq: number, gainVal: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.4, time);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq), time + 0.12);
    gain.gain.setValueAtTime(gainVal, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.24);
  }

  private triggerPluck(time: number, freq: number, type: OscillatorType, gainVal: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(gainVal, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  private triggerHat(time: number, gainVal: number) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(5200, time);
    gain.gain.setValueAtTime(gainVal, time);
    gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.03);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.035);
  }

  public playSfx(kind: 'like' | 'gift' | 'coin' | 'pk') {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'like') {
      this.triggerPluck(now, 587.33, 'sine', 0.08);
      this.triggerPluck(now + 0.06, 880, 'sine', 0.08);
    } else if (kind === 'coin') {
      this.triggerPluck(now, 987.77, 'triangle', 0.09);
      this.triggerPluck(now + 0.07, 1318.51, 'triangle', 0.1);
    } else if (kind === 'gift') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.triggerPluck(now + i * 0.06, f, 'triangle', 0.09);
      });
    } else if (kind === 'pk') {
      [392, 523.25, 659.25].forEach((f, i) => {
        this.triggerPluck(now + i * 0.08, f, 'sawtooth', 0.06);
      });
    }
  }
}

export const audioEngine = new AudioEngine();
