import type { GameSettings } from '../types/football';

class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private settings: GameSettings['audio'] | null = null;
  private crowdSource: AudioBufferSourceNode | null = null;
  private crowdGain: GainNode | null = null;

  public updateSettings(audio: GameSettings['audio']) {
    this.settings = audio;
    if (this.crowdGain && this.ctx) {
      const vol = this.getChannelGain('crowd');
      this.crowdGain.gain.setTargetAtTime(vol * 0.08, this.ctx.currentTime, 0.1);
    }
  }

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

  private getChannelGain(channel: keyof Omit<GameSettings['audio'], 'muted'>): number {
    if (!this.settings) return 0.6;
    if (this.settings.muted.master || this.settings.muted[channel]) return 0;
    return this.settings.master * this.settings[channel];
  }

  public startStadiumAmbience() {
    const ctx = this.ensureContext();
    if (!ctx || this.crowdSource) return;

    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.03 * white) / 1.03;
      lastOut = data[i];
      data[i] *= 2.5;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = this.getChannelGain('crowd') * 0.08;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();

    this.crowdSource = source;
    this.crowdGain = gain;
  }

  public stopStadiumAmbience() {
    if (this.crowdSource) {
      try {
        this.crowdSource.stop();
        this.crowdSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.crowdSource = null;
      this.crowdGain = null;
    }
  }

  public playKick(power = 0.7) {
    const ctx = this.ensureContext();
    const vol = this.getChannelGain('sfx');
    if (!ctx || vol <= 0.005) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140 + power * 60, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);

    gain.gain.setValueAtTime(vol * (0.28 + power * 0.32), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playPostHit() {
    const ctx = this.ensureContext();
    const vol = this.getChannelGain('sfx');
    if (!ctx || vol <= 0.005) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(410, now + 0.35);

    gain.gain.setValueAtTime(vol * 0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playWhistle(kind: 'kickoff' | 'foul' | 'fulltime' = 'kickoff') {
    const ctx = this.ensureContext();
    const vol = this.getChannelGain('referee');
    if (!ctx || vol <= 0.005) return;

    const bursts = kind === 'fulltime' ? [0, 0.22, 0.44] : kind === 'foul' ? [0, 0.14] : [0];
    const duration = kind === 'fulltime' ? 0.18 : 0.22;

    bursts.forEach((offset, idx) => {
      const t0 = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2850, t0);
      lfo.frequency.value = 38;
      lfoGain.gain.value = 140;

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const len = idx === bursts.length - 1 && kind === 'fulltime' ? 0.42 : duration;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(vol * 0.22, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + len);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      lfo.start(t0);
      osc.stop(t0 + len + 0.02);
      lfo.stop(t0 + len + 0.02);
    });
  }

  public playGoalRoar() {
    const ctx = this.ensureContext();
    const vol = this.getChannelGain('crowd');
    if (!ctx || vol <= 0.005) return;

    const bufferSize = ctx.sampleRate * 2.2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(880, ctx.currentTime + 0.4);
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(vol * 0.42, now + 0.25);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  public playMenuClick() {
    const ctx = this.ensureContext();
    const vol = this.getChannelGain('sfx');
    if (!ctx || vol <= 0.005) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);

    gain.gain.setValueAtTime(vol * 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.055);
  }
}

export const audioEngine = new ProceduralAudioEngine();
