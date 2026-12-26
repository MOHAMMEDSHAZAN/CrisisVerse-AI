class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private musicEnabled = false;
  private musicOsc: OscillatorNode | null = null;
  private musicGain: GainNode | null = null;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.stopAmbient();
    } else if (this.musicEnabled) {
      this.startAmbient();
    }
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (enabled && this.enabled) {
      this.startAmbient();
    } else {
      this.stopAmbient();
    }
  }

  isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private startAmbient(): void {
    if (!this.enabled || !this.musicEnabled || this.musicOsc) return;
    try {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 110;
      gain.gain.setValueAtTime(0.012, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      this.musicOsc = osc;
      this.musicGain = gain;
    } catch {
      // Ignore audio autoplay restrictions
    }
  }

  private stopAmbient(): void {
    try {
      this.musicOsc?.stop();
      this.musicOsc?.disconnect();
      this.musicGain?.disconnect();
    } catch {
      // Ignore stop errors
    }
    this.musicOsc = null;
    this.musicGain = null;
  }

  private playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gain = 0.05) {
    if (!this.enabled || typeof window === 'undefined') return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, this.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + durationMs / 1000);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start();
      osc.stop(this.ctx.currentTime + durationMs / 1000);
    } catch {
      // Ignore audio autoplay restrictions
    }
  }

  playClick(): void {
    this.playTone(620, 45, 'triangle', 0.03);
  }

  playDispatch(): void {
    this.playTone(520, 80, 'sine', 0.05);
    window.setTimeout(() => this.playTone(780, 110, 'sine', 0.05), 75);
  }

  playAlert(): void {
    this.playTone(440, 140, 'sawtooth', 0.03);
  }

  playSuccess(): void {
    this.playTone(523, 100, 'triangle', 0.05);
    window.setTimeout(() => this.playTone(659, 100, 'triangle', 0.05), 95);
    window.setTimeout(() => this.playTone(784, 180, 'triangle', 0.06), 190);
  }

  playRescue(): void {
    this.playTone(660, 80, 'sine', 0.04);
    window.setTimeout(() => this.playTone(880, 120, 'sine', 0.04), 80);
  }

  playFailure(): void {
    this.playTone(320, 160, 'sawtooth', 0.04);
    window.setTimeout(() => this.playTone(220, 220, 'sawtooth', 0.04), 160);
  }
}

export const audioManager = new AudioManager();
