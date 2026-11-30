import type { SimEvent } from './types';

export class SoundSynth {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private vary(base: number): number {
    return base * (0.92 + Math.random() * 0.16);
  }

  private playTone(
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number,
    delay = 0
  ): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, filterFreq: number, gainPeak: number, delay = 0): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + delay;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  public playEvent(event: SimEvent): void {
    if (this.muted) return;
    this.unlock();
    switch (event.type) {
      case 'swing':
        this.playNoise(0.09, this.vary(950), 0.08);
        this.playTone('triangle', this.vary(260), 110, 0.08, 0.05);
        break;
      case 'chop':
        this.playTone('triangle', this.vary(185), 72, 0.11, 0.18);
        this.playNoise(0.08, this.vary(580), 0.14);
        break;
      case 'mine':
        this.playTone('square', this.vary(860), this.vary(1240), 0.07, 0.09);
        this.playNoise(0.06, 2200, 0.1);
        break;
      case 'harvest':
        this.playNoise(0.11, this.vary(1800), 0.1);
        this.playTone('sine', this.vary(520), 680, 0.08, 0.07);
        break;
      case 'pickup':
        this.playTone('sine', this.vary(580), this.vary(860), 0.09, 0.09);
        break;
      case 'stoke':
        this.playNoise(0.28, 420, 0.16);
        this.playTone('sawtooth', 140, 320, 0.24, 0.09);
        this.playTone('sine', 330, 520, 0.22, 0.08, 0.06);
        break;
      case 'eat':
        this.playTone('sine', 420, 560, 0.08, 0.09);
        this.playTone('sine', 560, 740, 0.1, 0.09, 0.08);
        break;
      case 'build':
        this.playTone('triangle', 150, 95, 0.12, 0.16);
        this.playTone('triangle', 260, 380, 0.14, 0.12, 0.07);
        break;
      case 'dash':
        this.playNoise(0.14, 1200, 0.12);
        this.playTone('sine', 320, 140, 0.12, 0.07);
        break;
      case 'enemy_windup':
        if (event.kind === 'brute') {
          this.playTone('sawtooth', 95, 165, 0.34, 0.12);
        } else if (event.kind === 'spitter') {
          this.playTone('sine', 320, 620, 0.28, 0.08);
        } else {
          this.playTone('sawtooth', 210, 360, 0.2, 0.09);
        }
        break;
      case 'enemy_hit':
        this.playTone('sawtooth', this.vary(220), 85, 0.12, 0.15);
        this.playNoise(0.08, 700, 0.12);
        break;
      case 'enemy_ko':
        this.playTone('sawtooth', 240, 62, 0.22, 0.18);
        this.playNoise(0.18, 520, 0.15);
        this.playTone('sine', 520, 780, 0.16, 0.07, 0.08);
        break;
      case 'player_hurt':
        this.playTone('sawtooth', 170, 55, 0.22, 0.22);
        this.playNoise(0.14, 340, 0.18);
        break;
      case 'turret_fire':
        this.playTone('triangle', this.vary(640), 210, 0.1, 0.09);
        break;
      case 'spitter_fire':
        this.playTone('sine', 480, 220, 0.14, 0.08);
        break;
      case 'night_start':
        this.playTone('triangle', 220, 146, 0.55, 0.14);
        this.playTone('sine', 165, 110, 0.65, 0.12, 0.18);
        break;
      case 'dawn_start':
        this.playTone('sine', 392, 523, 0.25, 0.11);
        this.playTone('sine', 523, 659, 0.32, 0.11, 0.16);
        break;
      case 'victory':
        this.playTone('triangle', 392, 392, 0.18, 0.13, 0);
        this.playTone('triangle', 494, 494, 0.18, 0.13, 0.15);
        this.playTone('triangle', 587, 587, 0.18, 0.13, 0.3);
        this.playTone('triangle', 784, 784, 0.45, 0.16, 0.45);
        break;
      case 'defeat':
        this.playTone('sawtooth', 220, 165, 0.26, 0.14, 0);
        this.playTone('sawtooth', 165, 110, 0.38, 0.14, 0.22);
        this.playTone('triangle', 110, 72, 0.5, 0.15, 0.44);
        break;
    }
  }
}
