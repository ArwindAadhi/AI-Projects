class SoundService {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private volume = 0.75;

  public configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = Math.max(0, Math.min(1, volume));
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType = 'sine',
    gainScale = 0.25,
    delaySec = 0,
    slideToFreq?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideToFreq), now + durationSec);
    }

    const peak = Math.max(0.001, gainScale * this.volume);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  private playNoiseBurst(durationSec: number, gainScale = 0.2, filterFreq = 1200, delaySec = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    const now = ctx.currentTime + delaySec;
    gain.gain.setValueAtTime(Math.max(0.001, gainScale * this.volume), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    source.start(now);
  }

  public playCountdownTick(step: 3 | 2 | 1): void {
    const freq = step === 3 ? 520 : step === 2 ? 620 : 740;
    this.playTone(freq, 0.11, 'triangle', 0.22);
  }

  public playShowCue(): void {
    this.playTone(880, 0.12, 'sine', 0.26, 0);
    this.playTone(1174, 0.16, 'sine', 0.22, 0.06);
  }

  public playLock(): void {
    this.playTone(960, 0.07, 'sine', 0.18);
  }

  public playBatHit(runs: number): void {
    // Crisp wooden bat thwack
    this.playNoiseBurst(0.09, 0.32, 1600);
    this.playTone(210, 0.08, 'triangle', 0.25, 0, 110);

    if (runs >= 6) {
      // Six celebration + crowd roar
      this.playTone(523.25, 0.14, 'triangle', 0.2, 0.07);
      this.playTone(659.25, 0.14, 'triangle', 0.2, 0.16);
      this.playTone(783.99, 0.24, 'triangle', 0.22, 0.25);
      this.playTone(1046.5, 0.35, 'sine', 0.22, 0.34);
      this.playNoiseBurst(0.65, 0.18, 900, 0.12);
    } else if (runs >= 4) {
      // Four celebration
      this.playTone(523.25, 0.12, 'triangle', 0.18, 0.08);
      this.playTone(659.25, 0.18, 'triangle', 0.2, 0.18);
      this.playNoiseBurst(0.38, 0.12, 1000, 0.12);
    } else if (runs > 0) {
      this.playTone(440 + runs * 35, 0.1, 'sine', 0.14, 0.05);
    }
  }

  public playDot(): void {
    this.playTone(180, 0.1, 'sine', 0.16, 0, 130);
  }

  public playWicket(): void {
    // Stumps rattle + dramatic descend
    this.playNoiseBurst(0.18, 0.35, 2200, 0);
    this.playNoiseBurst(0.14, 0.25, 2600, 0.08);
    this.playTone(340, 0.18, 'sawtooth', 0.18, 0.04, 140);
    this.playTone(220, 0.28, 'triangle', 0.22, 0.16, 95);
  }

  public playInningsBreak(): void {
    this.playTone(440, 0.14, 'triangle', 0.18, 0);
    this.playTone(554.37, 0.14, 'triangle', 0.18, 0.12);
    this.playTone(659.25, 0.25, 'triangle', 0.2, 0.24);
  }

  public playVictory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === 3 ? 0.45 : 0.16, 'triangle', 0.24, idx * 0.12);
    });
    this.playNoiseBurst(0.8, 0.16, 1100, 0.25);
  }

  public playDefeat(): void {
    this.playTone(392, 0.18, 'triangle', 0.2, 0);
    this.playTone(349.23, 0.18, 'triangle', 0.2, 0.16);
    this.playTone(293.66, 0.35, 'triangle', 0.22, 0.32, 220);
  }
}

export const soundService = new SoundService();
