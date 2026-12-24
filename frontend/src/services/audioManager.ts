class AudioManager {
  private ctx: AudioContext | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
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
}

export const audioManager = new AudioManager();
