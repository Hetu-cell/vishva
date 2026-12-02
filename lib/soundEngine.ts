/**
 * Lightweight Web Audio synthesizer for cosmic ambient pads,
 * morph chimes, and celebratory firework crackles/booms.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private padOscs: OscillatorNode[] = [];
  private padTimer: number | null = null;
  private enabled = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public setEnabled(next: boolean): void {
    this.enabled = next;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(next ? 0.5 : 0, now, 0.18);

    if (next && this.padOscs.length === 0) {
      this.startAmbientPad(ctx);
    }
  }

  private startAmbientPad(ctx: AudioContext): void {
    if (!this.master) return;
    const padGain = ctx.createGain();
    padGain.gain.value = 0.09;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 620;
    padGain.connect(filter);
    filter.connect(this.master);

    // Warm Fmaj9 ambient chord frequencies
    const freqs = [174.61, 220.0, 261.63, 329.63, 392.0];
    this.padOscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? "sine" : "triangle";
      osc.frequency.value = freq;
      osc.detune.value = (idx - 2) * 4;
      osc.connect(padGain);
      osc.start();
      return osc;
    });

    // Gentle harmonic drift between Fmaj9 and Dm9
    let step = 0;
    const chords = [
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [146.83, 220.0, 261.63, 329.63, 440.0],
    ];
    this.padTimer = window.setInterval(() => {
      if (!this.ctx || !this.enabled) return;
      step = (step + 1) % chords.length;
      const t = this.ctx.currentTime;
      this.padOscs.forEach((osc, i) => {
        osc.frequency.setTargetAtTime(chords[step][i], t, 1.4);
      });
    }, 6500);
  }

  public playMorphChime(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master) return;

    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, idx) => {
      const start = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.085, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.35);

      osc.connect(gain);
      gain.connect(this.master!);
      osc.start(start);
      osc.stop(start + 1.4);
    });
  }

  public playLaunch(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(500, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.42);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.46);
  }

  public playExplosion(intensity = 1, withCrackle = false): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.master || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const level = Math.min(1.2, Math.max(0.4, intensity));

    // Sub-bass boom thump
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = "sine";
    boomOsc.frequency.setValueAtTime(115, now);
    boomOsc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    boomGain.gain.setValueAtTime(0.24 * level, now);
    boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    boomOsc.connect(boomGain);
    boomGain.connect(this.master);
    boomOsc.start(now);
    boomOsc.stop(now + 0.5);

    // Filtered burst noise
    const burst = ctx.createBufferSource();
    burst.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(1400, now);
    lp.frequency.exponentialRampToValueAtTime(240, now + 0.65);

    const burstGain = ctx.createGain();
    burstGain.gain.setValueAtTime(0.18 * level, now);
    burstGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.7);
    burst.connect(lp);
    lp.connect(burstGain);
    burstGain.connect(this.master);
    burst.start(now);
    burst.stop(now + 0.72);

    // Secondary sparkling Diwali-style crackles
    if (withCrackle) {
      const pops = 6;
      for (let i = 0; i < pops; i++) {
        const delay = 0.16 + Math.random() * 0.5;
        const popTime = now + delay;
        const crackle = ctx.createBufferSource();
        crackle.buffer = this.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.value = 2600 + Math.random() * 2400;

        const cGain = ctx.createGain();
        cGain.gain.setValueAtTime(0.055 * level, popTime);
        cGain.gain.exponentialRampToValueAtTime(0.0001, popTime + 0.055);
        crackle.connect(hp);
        hp.connect(cGain);
        cGain.connect(this.master);
        crackle.start(popTime);
        crackle.stop(popTime + 0.06);
      }
    }
  }

  public dispose(): void {
    if (this.padTimer !== null) {
      window.clearInterval(this.padTimer);
      this.padTimer = null;
    }
    this.padOscs.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // Ignore already stopped oscillators
      }
    });
    this.padOscs = [];
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
