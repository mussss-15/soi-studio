import type { DrumLaneId } from '../types/studio';

function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 0.6): AudioBuffer {
  const length = Math.max(128, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 1337;
  for (let i = 0; i < length; i++) {
    seed = (seed * 16807) % 2147483647;
    data[i] = ((seed - 1) / 2147483646) * 2 - 1;
  }
  return buffer;
}

export class ProceduralDrumSynth {
  private noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
  private openHatVoice: { gain: GainNode; src: AudioBufferSourceNode } | null = null;

  private getNoise(ctx: BaseAudioContext): AudioBuffer {
    let buf = this.noiseCache.get(ctx);
    if (!buf) {
      buf = createNoiseBuffer(ctx, 1.0);
      this.noiseCache.set(ctx, buf);
    }
    return buf;
  }

  public trigger(
    ctx: BaseAudioContext,
    dest: AudioNode,
    lane: DrumLaneId,
    time: number,
    velocity: number,
    drumPunch = 50,
    customBuffer?: AudioBuffer | null
  ): void {
    const vel = Math.max(0.05, Math.min(1, velocity));
    const punchNorm = Math.max(0, Math.min(1, drumPunch / 100));

    // If user uploaded a custom sample for this pad
    if (customBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = customBuffer;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vel * (0.65 + punchNorm * 0.4), time);
      src.connect(g);
      g.connect(dest);
      src.start(time);
      return;
    }

    switch (lane) {
      case 'kick':
        this.playKick(ctx, dest, time, vel, punchNorm);
        break;
      case 'snare':
        this.playSnare(ctx, dest, time, vel, punchNorm);
        break;
      case 'clap':
        this.playClap(ctx, dest, time, vel, punchNorm);
        break;
      case 'closedHat':
        this.playClosedHat(ctx, dest, time, vel, punchNorm);
        break;
      case 'openHat':
        this.playOpenHat(ctx, dest, time, vel, punchNorm);
        break;
      case 'rimshot':
        this.playRimshot(ctx, dest, time, vel, punchNorm);
        break;
      case 'shaker':
        this.playShaker(ctx, dest, time, vel, punchNorm);
        break;
      case 'crash':
        this.playCrash(ctx, dest, time, vel, punchNorm);
        break;
    }
  }

  private playKick(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    // Easy Mode "เบานุ่ม" softens start pitch sweep, click transient, and sub weight
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';

    const startFreq = 98 + punch * 82;
    const endFreq = 44 + punch * 8;
    const decay = 0.19 + punch * 0.2;
    const peakGain = vel * (0.52 + punch * 0.48);

    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.055 + (1 - punch) * 0.03);

    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(peakGain, t + 0.004 + (1 - punch) * 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);

    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + decay + 0.04);

    // Punchy beater click (almost silent when punch < 0.35 for gentle web BGM)
    if (punch > 0.2) {
      const click = ctx.createOscillator();
      const clickGain = ctx.createGain();
      click.type = 'triangle';
      click.frequency.setValueAtTime(320 + punch * 600, t);
      click.frequency.exponentialRampToValueAtTime(80, t + 0.018);
      clickGain.gain.setValueAtTime(vel * (punch - 0.15) * 0.28, t);
      clickGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.022);
      click.connect(clickGain);
      clickGain.connect(dest);
      click.start(t);
      click.stop(t + 0.03);
    }
  }

  private playSnare(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    // Body tone
    const osc = ctx.createOscillator();
    const oscG = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195 + punch * 35, t);
    osc.frequency.exponentialRampToValueAtTime(115, t + 0.09);
    oscG.gain.setValueAtTime(vel * (0.28 + punch * 0.16), t);
    oscG.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(oscG);
    oscG.connect(dest);
    osc.start(t);
    osc.stop(t + 0.15);

    // Wire noise
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800 + punch * 1400;
    bp.Q.value = 0.8;
    const ng = ctx.createGain();
    const nDecay = 0.1 + punch * 0.09;
    ng.gain.setValueAtTime(vel * (0.25 + punch * 0.28), t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + nDecay);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(dest);
    noise.start(t);
    noise.stop(t + nDecay + 0.03);
  }

  private playClap(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    // Multi-tap West Coast / New Gen clap
    const taps = [0, 0.011, 0.022, 0.034];
    taps.forEach((offset, idx) => {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoise(ctx);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1350 + punch * 650;
      bp.Q.value = 1.4;
      const g = ctx.createGain();
      const isTail = idx === taps.length - 1;
      const dur = isTail ? 0.13 + punch * 0.08 : 0.028;
      const amp = vel * (isTail ? 0.34 + punch * 0.2 : 0.22 + punch * 0.12);
      g.gain.setValueAtTime(0.001, t + offset);
      g.gain.linearRampToValueAtTime(amp, t + offset + 0.002);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + dur);
      noise.connect(bp);
      bp.connect(g);
      g.connect(dest);
      noise.start(t + offset);
      noise.stop(t + offset + dur + 0.02);
    });
  }

  private playClosedHat(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    // Choke open hat when closed hat strikes (live playback only)
    if (this.openHatVoice && !(ctx instanceof OfflineAudioContext)) {
      try {
        this.openHatVoice.gain.gain.cancelScheduledValues(t);
        this.openHatVoice.gain.gain.setTargetAtTime(0.0005, t, 0.012);
      } catch {
        // ignore if already ended
      }
      this.openHatVoice = null;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5600 + punch * 2200;
    const g = ctx.createGain();
    const decay = 0.032 + punch * 0.025;
    g.gain.setValueAtTime(vel * (0.14 + punch * 0.16), t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    noise.connect(hp);
    hp.connect(g);
    g.connect(dest);
    noise.start(t);
    noise.stop(t + decay + 0.015);
  }

  private playOpenHat(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5200 + punch * 1400;
    const g = ctx.createGain();
    const decay = 0.24 + punch * 0.16;
    g.gain.setValueAtTime(vel * (0.14 + punch * 0.14), t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
    noise.connect(hp);
    hp.connect(g);
    g.connect(dest);
    noise.start(t);
    noise.stop(t + decay + 0.03);
    if (!(ctx instanceof OfflineAudioContext)) {
      this.openHatVoice = { gain: g, src: noise };
    }
  }

  private playRimshot(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(840 + punch * 160, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.032);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    bp.Q.value = 2.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vel * (0.28 + punch * 0.16), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(bp);
    bp.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  private playShaker(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 6400 + punch * 1200;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vel * (0.12 + punch * 0.08), t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);
    noise.connect(bp);
    bp.connect(g);
    g.connect(dest);
    noise.start(t);
    noise.stop(t + 0.08);
  }

  private playCrash(
    ctx: BaseAudioContext,
    dest: AudioNode,
    t: number,
    vel: number,
    punch: number
  ): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoise(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3800 + punch * 1200;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vel * (0.16 + punch * 0.14), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, t + 0.95);
    noise.connect(hp);
    hp.connect(g);
    g.connect(dest);
    noise.start(t);
    noise.stop(t + 1.0);
  }
}
