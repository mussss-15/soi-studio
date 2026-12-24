import type { MelodicTrackId, SynthParams } from '../types/studio';
import { midiToFreq } from '../theory/scales';

interface LiveVoice {
  oscillators: OscillatorNode[];
  envGain: GainNode;
  filter: BiquadFilterNode;
  glideTime: number;
}

/**
 * 100% Procedural Multi-Engine Melodic Synthesizer modeled on timbres observed in RESEARCH_NOTES.md:
 * - fm-rhodes: warm 2000s R&B / Pluggnb electric piano with tine bell harmonic
 * - pluggnb-bell-pad: glassy bell transient over lush detuned pad
 * - gfunk-glide: West Coast whining mono saw/tri lead with smooth portamento
 * - thai-pluck: resonant Khim / Phin inspired plucked string synth
 * - smooth-sub: rounded sine/triangle sub-bass / melodic 808
 * - funk-bass: rubbery filtered saw/square G-Funk synth bass
 * - custom-sample: user-loaded .wav / .mp3 pitched chromatically from C4 (MIDI 60)
 */
export class ProceduralMelodicSynth {
  private lastPitch = new Map<string, number>();
  private liveVoices = new Map<MelodicTrackId, LiveVoice>();

  public resetGlideMemory(): void {
    this.lastPitch.clear();
  }

  public triggerNote(
    ctx: BaseAudioContext,
    dest: AudioNode,
    trackKey: string,
    midi: number,
    time: number,
    durationSec: number,
    velocity: number,
    params: SynthParams,
    customBuffer?: AudioBuffer | null
  ): void {
    const transposedMidi = Math.max(
      18,
      Math.min(108, midi + params.octave * 12 + params.transpose)
    );
    const freq = midiToFreq(transposedMidi);
    const prevFreq = this.lastPitch.get(trackKey) ?? freq;
    this.lastPitch.set(trackKey, freq);

    const vel = Math.max(0.05, Math.min(1, velocity));
    const attack = Math.max(0.002, params.attack);
    const decay = Math.max(0.02, params.decay);
    const sustain = Math.max(0.02, Math.min(1, params.sustain));
    const release = Math.max(0.025, Math.min(2.8, params.release));
    const dur = Math.max(0.05, durationSec);
    const endAt = time + dur + release + 0.08;

    const filter = ctx.createBiquadFilter();
    filter.type = params.filterType;
    filter.frequency.setValueAtTime(Math.max(100, Math.min(18000, params.cutoff)), time);
    filter.Q.setValueAtTime(Math.max(0.4, Math.min(14, params.resonance)), time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);

    // Custom Sample Playback
    if (params.engine === 'custom-sample' && customBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = customBuffer;
      const ratio = Math.pow(2, (transposedMidi - 60) / 12);
      src.playbackRate.setValueAtTime(ratio, time);
      src.connect(filter);
      filter.connect(env);
      env.connect(dest);

      const peak = vel * 0.55;
      env.gain.linearRampToValueAtTime(peak, time + attack);
      env.gain.exponentialRampToValueAtTime(Math.max(0.001, peak * sustain), time + attack + decay);
      env.gain.setValueAtTime(Math.max(0.001, peak * sustain), time + dur);
      env.gain.exponentialRampToValueAtTime(0.0001, time + dur + release);
      src.start(time);
      src.stop(endAt);
      return;
    }

    filter.connect(env);
    env.connect(dest);

    const detuneSpread = params.detune + params.chorus * 12;
    const glide = params.glide;

    if (params.engine === 'fm-rhodes') {
      const peak = vel * 0.28;
      // Carrier + soft harmonic modulator (classic electric piano tine warmth)
      const carrier = ctx.createOscillator();
      carrier.type = 'sine';
      carrier.frequency.setValueAtTime(freq, time);

      const carrier2 = ctx.createOscillator();
      carrier2.type = 'triangle';
      carrier2.frequency.setValueAtTime(freq, time);
      carrier2.detune.setValueAtTime(detuneSpread * 0.6, time);
      const c2Gain = ctx.createGain();
      c2Gain.gain.value = 0.28;

      const mod = ctx.createOscillator();
      mod.type = 'sine';
      mod.frequency.setValueAtTime(freq * 3, time);
      const modGain = ctx.createGain();
      modGain.gain.setValueAtTime(freq * 1.15 * vel, time);
      modGain.gain.exponentialRampToValueAtTime(freq * 0.08, time + Math.min(0.45, decay + 0.12));

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(filter);
      carrier2.connect(c2Gain);
      c2Gain.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, attack, decay, sustain, release);
      [carrier, carrier2, mod].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    } else if (params.engine === 'pluggnb-bell-pad') {
      const peak = vel * 0.24;
      // Warm detuned pad pair
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = 'triangle';
      oscB.type = 'sawtooth';
      oscA.frequency.setValueAtTime(freq, time);
      oscB.frequency.setValueAtTime(freq, time);
      oscA.detune.setValueAtTime(-Math.max(4, detuneSpread * 0.7), time);
      oscB.detune.setValueAtTime(Math.max(4, detuneSpread * 0.7), time);

      const padBGain = ctx.createGain();
      padBGain.gain.value = 0.22;

      // Glassy bell overtone ping
      const bell = ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, time);
      const bellGain = ctx.createGain();
      bellGain.gain.setValueAtTime(0.42, time);
      bellGain.gain.exponentialRampToValueAtTime(0.01, time + 0.28);

      oscA.connect(filter);
      oscB.connect(padBGain);
      padBGain.connect(filter);
      bell.connect(bellGain);
      bellGain.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, attack, decay, sustain, release);
      [oscA, oscB, bell].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    } else if (params.engine === 'gfunk-glide') {
      const peak = vel * 0.24;
      const osc = ctx.createOscillator();
      const oscSub = ctx.createOscillator();
      osc.type = 'sawtooth';
      oscSub.type = 'sine';

      if (glide > 0.002 && Math.abs(prevFreq - freq) > 1) {
        osc.frequency.setValueAtTime(prevFreq, time);
        osc.frequency.exponentialRampToValueAtTime(freq, time + glide);
        oscSub.frequency.setValueAtTime(prevFreq, time);
        oscSub.frequency.exponentialRampToValueAtTime(freq, time + glide);
      } else {
        osc.frequency.setValueAtTime(freq, time);
        oscSub.frequency.setValueAtTime(freq, time);
      }

      osc.detune.setValueAtTime(detuneSpread * 0.4, time);
      const subMix = ctx.createGain();
      subMix.gain.value = 0.48;

      // Subtle whistling vibrato
      const lfo = ctx.createOscillator();
      const lfoG = ctx.createGain();
      lfo.frequency.value = 5.4;
      lfoG.gain.value = freq * 0.007;
      lfo.connect(lfoG);
      lfoG.connect(osc.frequency);

      osc.connect(filter);
      oscSub.connect(subMix);
      subMix.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, attack, decay, sustain, release);
      [osc, oscSub, lfo].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    } else if (params.engine === 'thai-pluck') {
      const peak = vel * 0.34;
      // Resonant plucked string (Khim / Phin character)
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc.type = 'triangle';
      osc2.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc2.frequency.setValueAtTime(freq * 2, time);
      osc2.detune.setValueAtTime(3 + detuneSpread * 0.3, time);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.32, time);
      g2.gain.exponentialRampToValueAtTime(0.02, time + 0.14);

      // Filter pluck envelope
      const startCut = Math.min(14000, params.cutoff * 2.2);
      filter.frequency.setValueAtTime(startCut, time);
      filter.frequency.exponentialRampToValueAtTime(Math.max(400, params.cutoff), time + 0.16);

      osc.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, 0.003, Math.max(0.18, decay), 0.1, Math.max(0.22, release));
      [osc, osc2].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    } else if (params.engine === 'funk-bass') {
      const peak = vel * 0.44;
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'square';

      if (glide > 0.002 && Math.abs(prevFreq - freq) > 1) {
        osc1.frequency.setValueAtTime(prevFreq, time);
        osc1.frequency.exponentialRampToValueAtTime(freq, time + glide);
        osc2.frequency.setValueAtTime(prevFreq * 0.5, time);
        osc2.frequency.exponentialRampToValueAtTime(freq * 0.5, time + glide);
      } else {
        osc1.frequency.setValueAtTime(freq, time);
        osc2.frequency.setValueAtTime(freq * 0.5, time);
      }

      const g2 = ctx.createGain();
      g2.gain.value = 0.55;

      // Rubbery G-Funk envelope filter
      const envTop = Math.min(4800, Math.max(600, params.cutoff * 2.6));
      filter.frequency.setValueAtTime(Math.max(140, params.cutoff * 0.55), time);
      filter.frequency.linearRampToValueAtTime(envTop, time + 0.02);
      filter.frequency.exponentialRampToValueAtTime(Math.max(180, params.cutoff * 0.7), time + 0.22);

      osc1.connect(filter);
      osc2.connect(g2);
      g2.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, Math.min(0.015, attack), decay, sustain, release);
      [osc1, osc2].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    } else {
      // smooth-sub (clean rounded 808 / R&B sub-bass)
      const peak = vel * 0.58;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const harm = ctx.createOscillator();
      harm.type = 'triangle';

      const targetFreq = freq;
      if (glide > 0.002 && Math.abs(prevFreq - freq) > 1) {
        osc.frequency.setValueAtTime(prevFreq, time);
        osc.frequency.exponentialRampToValueAtTime(targetFreq, time + glide);
        harm.frequency.setValueAtTime(prevFreq, time);
        harm.frequency.exponentialRampToValueAtTime(targetFreq, time + glide);
      } else {
        // Gentle sub attack drop
        osc.frequency.setValueAtTime(targetFreq * 1.18, time);
        osc.frequency.exponentialRampToValueAtTime(targetFreq, time + 0.026);
        harm.frequency.setValueAtTime(targetFreq, time);
      }

      const hGain = ctx.createGain();
      hGain.gain.value = 0.14;
      osc.connect(filter);
      harm.connect(hGain);
      hGain.connect(filter);

      this.applyAdsr(env.gain, time, dur, peak, Math.min(0.015, attack), decay, sustain, Math.max(0.12, release));
      [osc, harm].forEach((o) => {
        o.start(time);
        o.stop(endAt);
      });
    }
  }

  private applyAdsr(
    param: AudioParam,
    t: number,
    dur: number,
    peak: number,
    a: number,
    d: number,
    s: number,
    r: number
  ): void {
    const susLevel = Math.max(0.0005, peak * s);
    param.setValueAtTime(0.0001, t);
    param.linearRampToValueAtTime(Math.max(0.001, peak), t + a);
    param.exponentialRampToValueAtTime(susLevel, t + a + d);
    const releaseStart = Math.max(t + a + 0.01, t + dur);
    param.setValueAtTime(susLevel, releaseStart);
    param.exponentialRampToValueAtTime(0.0001, releaseStart + r);
  }

  /**
   * Real-time playable keyboard / X-Y Glide Pad voices.
   */
  public startLiveNote(
    ctx: AudioContext,
    dest: AudioNode,
    trackId: MelodicTrackId,
    midi: number,
    params: SynthParams
  ): void {
    this.stopLiveNote(ctx, trackId);
    const transposedMidi = Math.max(18, Math.min(108, midi + params.octave * 12 + params.transpose));
    const freq = midiToFreq(transposedMidi);
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = params.filterType;
    filter.frequency.setValueAtTime(params.cutoff, now);
    filter.Q.setValueAtTime(params.resonance, now);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(0.28, now + Math.max(0.006, Math.min(0.1, params.attack)));

    const osc1 = ctx.createOscillator();
    osc1.type =
      params.engine === 'gfunk-glide' || params.engine === 'funk-bass'
        ? 'sawtooth'
        : params.engine === 'pluggnb-bell-pad' || params.engine === 'thai-pluck'
          ? 'triangle'
          : 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq, now);
    osc2.detune.setValueAtTime(params.detune * 0.6 + params.chorus * 8, now);

    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(envGain);
    envGain.connect(dest);

    osc1.start(now);
    osc2.start(now);

    this.liveVoices.set(trackId, {
      oscillators: [osc1, osc2],
      envGain,
      filter,
      glideTime: Math.max(0.025, params.glide || 0.045),
    });
  }

  public glideLiveNote(
    ctx: AudioContext,
    trackId: MelodicTrackId,
    midi: number,
    params: SynthParams,
    filterNorm?: number
  ): void {
    const voice = this.liveVoices.get(trackId);
    if (!voice) return;
    const transposedMidi = Math.max(18, Math.min(108, midi + params.octave * 12 + params.transpose));
    const freq = midiToFreq(transposedMidi);
    const now = ctx.currentTime;
    const tc = Math.max(0.012, voice.glideTime * 0.45);
    voice.oscillators.forEach((o) => {
      o.frequency.setTargetAtTime(freq, now, tc);
    });
    if (filterNorm !== undefined) {
      const cutoff = 320 + Math.pow(Math.max(0, Math.min(1, filterNorm)), 2) * 14000;
      voice.filter.frequency.setTargetAtTime(cutoff, now, 0.02);
    }
  }

  public stopLiveNote(ctx: AudioContext, trackId: MelodicTrackId): void {
    const voice = this.liveVoices.get(trackId);
    if (!voice) return;
    const now = ctx.currentTime;
    voice.envGain.gain.cancelScheduledValues(now);
    voice.envGain.gain.setTargetAtTime(0.0001, now, 0.035);
    voice.oscillators.forEach((o) => {
      try {
        o.stop(now + 0.16);
      } catch {
        // already stopped
      }
    });
    this.liveVoices.delete(trackId);
  }
}
