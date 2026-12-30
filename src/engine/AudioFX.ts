// Lightweight procedural Web Audio synthesizer for Nowhere & Back Again

class SoundFX {
  private ctx: AudioContext | null = null;
  muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (Ctor) this.ctx = new Ctor();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'triangle', gainVal = 0.12, delay = 0): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    gain.gain.setValueAtTime(gainVal, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  swing(): void {
    this.tone(310, 110, 0.11, 'triangle', 0.12);
  }
  shoot(): void {
    this.tone(680, 220, 0.13, 'sawtooth', 0.09);
  }
  hit(): void {
    this.tone(190, 70, 0.12, 'square', 0.13);
  }
  hurt(): void {
    this.tone(160, 55, 0.22, 'sawtooth', 0.16);
  }
  dig(): void {
    this.tone(240, 120, 0.09, 'square', 0.1);
  }
  pickup(): void {
    this.tone(520, 780, 0.1, 'sine', 0.11);
  }
  coin(): void {
    this.tone(880, 1320, 0.12, 'sine', 0.11);
  }
  chime(): void {
    this.tone(523, 659, 0.14, 'sine', 0.11, 0);
    this.tone(659, 1046, 0.22, 'sine', 0.11, 0.12);
  }
  jump(): void {
    this.tone(210, 440, 0.14, 'sine', 0.1);
  }
  heal(): void {
    this.tone(440, 660, 0.18, 'sine', 0.1);
  }
  roar(): void {
    this.tone(130, 45, 0.55, 'sawtooth', 0.2);
  }
}

export const sfx = new SoundFX();
