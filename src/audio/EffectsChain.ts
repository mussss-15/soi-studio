import type { ChannelMix, MasterFx, MixerChannelId } from '../types/studio';
import { MIXER_CHANNELS } from '../types/studio';

function seededNoise(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates a warm stereo procedural hall/plate Impulse Response (zero external audio files).
 */
export function createProceduralReverbIR(
  ctx: BaseAudioContext,
  durationSec = 2.1,
  decayRate = 2.4
): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(256, Math.floor(sampleRate * Math.max(0.35, Math.min(4.8, durationSec))));
  const ir = ctx.createBuffer(2, length, sampleRate);
  const rand = seededNoise(9421);

  for (let ch = 0; ch < 2; ch++) {
    const data = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decayRate);
      // Slight pre-delay ramp for clean separation
      const attack = i < sampleRate * 0.015 ? i / (sampleRate * 0.015) : 1;
      const white = rand() * 2 - 1;
      // Progressive high-frequency damping
      const coeff = 0.25 + 0.55 * (1 - t);
      lp = lp + coeff * (white - lp);
      data[i] = lp * env * attack * 0.55;
    }
  }
  return ir;
}

/**
 * Soft analog tape saturation transfer curve.
 */
export function createTapeCurve(warmth: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buf = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buf);
  const drive = 1 + Math.max(0, Math.min(1, warmth)) * 2.2;
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

export function getDelayTimeSec(bpm: number, division: MasterFx['delayDivision']): number {
  const beat = 60 / Math.max(40, bpm);
  switch (division) {
    case '1/8':
      return beat * 0.5;
    case '3/16':
      return beat * 0.75;
    case '1/4':
      return beat;
  }
}

export interface ChannelStripNodes {
  input: GainNode;
  eqLow: BiquadFilterNode;
  eqMid: BiquadFilterNode;
  eqHigh: BiquadFilterNode;
  panner: StereoPannerNode;
  fader: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  analyser: AnalyserNode | null;
}

export interface StudioMixerGraph {
  channels: Record<MixerChannelId, ChannelStripNodes>;
  drumWarmthFilter: BiquadFilterNode;
  reverbNode: ConvolverNode;
  reverbReturn: GainNode;
  delayNodeL: DelayNode;
  delayNodeR: DelayNode;
  delayFeedbackL: GainNode;
  delayFeedbackR: GainNode;
  delayFilter: BiquadFilterNode;
  delayReturn: GainNode;
  tapeShaper: WaveShaperNode;
  midGain: GainNode;
  sideGain: GainNode;
  compressor: DynamicsCompressorNode;
  limiter: DynamicsCompressorNode;
  masterGain: GainNode;
  masterAnalyser: AnalyserNode | null;
  updateMixerState: (
    mixer: Record<MixerChannelId, ChannelMix>,
    masterFx: MasterFx,
    bpm: number,
    drumPunch: number,
    blockMutedChannels?: MixerChannelId[],
    soloOverrideChannel?: MixerChannelId | null
  ) => void;
  updateReverbDecay: (decay: number) => void;
}

export function buildStudioMixerGraph(
  ctx: BaseAudioContext,
  mixer: Record<MixerChannelId, ChannelMix>,
  masterFx: MasterFx,
  bpm: number,
  drumPunch: number,
  withAnalysers: boolean
): StudioMixerGraph {
  const masterBus = ctx.createGain();
  masterBus.gain.value = 0.9;

  // Tape/Warmth saturator
  const tapeShaper = ctx.createWaveShaper();
  tapeShaper.curve = createTapeCurve(masterFx.tapeWarmth);
  tapeShaper.oversample = '2x';

  // Mid/Side Stereo Width Matrix
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);

  // Mid = 0.5*(L+R), Side = 0.5*(L-R)
  const midSum = ctx.createGain();
  midSum.gain.value = 0.5;
  const sideSumL = ctx.createGain();
  sideSumL.gain.value = 0.5;
  const sideSumR = ctx.createGain();
  sideSumR.gain.value = -0.5;

  const midGain = ctx.createGain();
  midGain.gain.value = 1;
  const sideGain = ctx.createGain();
  sideGain.gain.value = masterFx.stereoWidth;
  const sideInvert = ctx.createGain();
  sideInvert.gain.value = -1;

  // Compressor (glue) -> Brickwall Limiter (zero clipping)
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = masterFx.compressorThreshold;
  compressor.ratio.value = masterFx.compressorRatio;
  compressor.attack.value = 0.012;
  compressor.release.value = 0.14;
  compressor.knee.value = 6;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -1.2;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.06;
  limiter.knee.value = 0;

  const masterGain = ctx.createGain();
  masterGain.gain.value = masterFx.volume;

  const masterAnalyser = withAnalysers ? ctx.createAnalyser() : null;
  if (masterAnalyser) {
    masterAnalyser.fftSize = 1024;
    masterAnalyser.smoothingTimeConstant = 0.82;
  }

  // Wire Master Bus
  masterBus.connect(tapeShaper);
  tapeShaper.connect(splitter);

  splitter.connect(midSum, 0);
  splitter.connect(midSum, 1);
  midSum.connect(midGain);

  splitter.connect(sideSumL, 0);
  splitter.connect(sideSumR, 1);
  sideSumL.connect(sideGain);
  sideSumR.connect(sideGain);
  sideGain.connect(sideInvert);

  // L = Mid + Side, R = Mid - Side
  midGain.connect(merger, 0, 0);
  sideGain.connect(merger, 0, 0);
  midGain.connect(merger, 0, 1);
  sideInvert.connect(merger, 0, 1);

  merger.connect(compressor);
  compressor.connect(limiter);
  limiter.connect(masterGain);

  if (masterAnalyser) {
    masterGain.connect(masterAnalyser);
    masterAnalyser.connect(ctx.destination);
  } else {
    masterGain.connect(ctx.destination);
  }

  // Shared Reverb Send Bus
  const reverbNode = ctx.createConvolver();
  reverbNode.buffer = createProceduralReverbIR(ctx, masterFx.reverbDecay, 2.3);
  const reverbHP = ctx.createBiquadFilter();
  reverbHP.type = 'highpass';
  reverbHP.frequency.value = 180;
  const reverbReturn = ctx.createGain();
  reverbReturn.gain.value = 0.65;
  reverbHP.connect(reverbNode);
  reverbNode.connect(reverbReturn);
  reverbReturn.connect(masterBus);

  // Shared Stereo Ping-Pong Delay Bus
  const dTime = Math.min(1.5, getDelayTimeSec(bpm, masterFx.delayDivision));
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 3400;
  const delayNodeL = ctx.createDelay(2.0);
  delayNodeL.delayTime.value = dTime;
  const delayNodeR = ctx.createDelay(2.0);
  delayNodeR.delayTime.value = dTime;
  const delayFeedbackL = ctx.createGain();
  delayFeedbackL.gain.value = masterFx.delayFeedback;
  const delayFeedbackR = ctx.createGain();
  delayFeedbackR.gain.value = masterFx.delayFeedback;
  const delayMerger = ctx.createChannelMerger(2);
  const delayReturn = ctx.createGain();
  delayReturn.gain.value = 0.52;

  delayFilter.connect(delayNodeL);
  delayNodeL.connect(delayFeedbackL);
  delayFeedbackL.connect(delayNodeR);
  delayNodeR.connect(delayFeedbackR);
  delayFeedbackR.connect(delayNodeL);
  delayNodeL.connect(delayMerger, 0, 0);
  delayNodeR.connect(delayMerger, 0, 1);
  delayMerger.connect(delayReturn);
  delayReturn.connect(masterBus);

  // Drum Bus Warmth LPF (smoothly controlled by Easy Mode "ความหนักของกลอง")
  const drumWarmthFilter = ctx.createBiquadFilter();
  drumWarmthFilter.type = 'lowpass';
  drumWarmthFilter.frequency.value = 2400 + (drumPunch / 100) * 15600;
  drumWarmthFilter.Q.value = 0.6;

  // Build 5 Channel Strips
  const channels = {} as Record<MixerChannelId, ChannelStripNodes>;
  for (const ch of MIXER_CHANNELS) {
    const input = ctx.createGain();
    input.gain.value = 1;

    const eqLow = ctx.createBiquadFilter();
    eqLow.type = 'lowshelf';
    eqLow.frequency.value = 110;

    const eqMid = ctx.createBiquadFilter();
    eqMid.type = 'peaking';
    eqMid.frequency.value = 1200;
    eqMid.Q.value = 0.9;

    const eqHigh = ctx.createBiquadFilter();
    eqHigh.type = 'highshelf';
    eqHigh.frequency.value = 5200;

    const panner = ctx.createStereoPanner();
    const fader = ctx.createGain();

    const reverbSend = ctx.createGain();
    const delaySend = ctx.createGain();

    const analyser = withAnalysers ? ctx.createAnalyser() : null;
    if (analyser) {
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
    }

    if (ch.id === 'drums') {
      input.connect(drumWarmthFilter);
      drumWarmthFilter.connect(eqLow);
    } else {
      input.connect(eqLow);
    }

    eqLow.connect(eqMid);
    eqMid.connect(eqHigh);
    eqHigh.connect(panner);
    panner.connect(fader);

    if (analyser) {
      fader.connect(analyser);
      analyser.connect(masterBus);
    } else {
      fader.connect(masterBus);
    }

    // Post-fader sends
    fader.connect(reverbSend);
    reverbSend.connect(reverbHP);
    fader.connect(delaySend);
    delaySend.connect(delayFilter);

    channels[ch.id] = {
      input,
      eqLow,
      eqMid,
      eqHigh,
      panner,
      fader,
      reverbSend,
      delaySend,
      analyser,
    };
  }

  let lastTapeWarmth = masterFx.tapeWarmth;
  let lastReverbDecay = masterFx.reverbDecay;

  const updateMixerState: StudioMixerGraph['updateMixerState'] = (
    nextMixer,
    nextMaster,
    nextBpm,
    nextDrumPunch,
    blockMutedChannels,
    soloOverrideChannel
  ) => {
    const now = ctx.currentTime;
    const anySolo =
      soloOverrideChannel != null || MIXER_CHANNELS.some((c) => nextMixer[c.id].solo);

    for (const c of MIXER_CHANNELS) {
      const m = nextMixer[c.id];
      const strip = channels[c.id];
      const isBlockMuted = blockMutedChannels?.includes(c.id) ?? false;
      const isAudible =
        soloOverrideChannel != null
          ? c.id === soloOverrideChannel
          : !isBlockMuted && (anySolo ? m.solo : !m.muted);

      const targetVol = isAudible ? m.volume : 0;
      strip.fader.gain.setTargetAtTime(targetVol, now, 0.015);
      strip.panner.pan.setTargetAtTime(m.pan, now, 0.015);
      strip.eqLow.gain.setTargetAtTime(m.eqLow, now, 0.02);
      strip.eqMid.gain.setTargetAtTime(m.eqMid, now, 0.02);
      strip.eqHigh.gain.setTargetAtTime(m.eqHigh, now, 0.02);
      strip.reverbSend.gain.setTargetAtTime(m.reverbSend, now, 0.02);
      strip.delaySend.gain.setTargetAtTime(m.delaySend, now, 0.02);
    }

    // Smooth drum warmth filter synced with Easy Mode "ความหนักของกลอง"
    const drumCutoff = 2100 + Math.pow(Math.max(0, Math.min(100, nextDrumPunch)) / 100, 1.3) * 15900;
    drumWarmthFilter.frequency.setTargetAtTime(drumCutoff, now, 0.03);

    // Master FX updates
    if (Math.abs(nextMaster.tapeWarmth - lastTapeWarmth) > 0.02) {
      tapeShaper.curve = createTapeCurve(nextMaster.tapeWarmth);
      lastTapeWarmth = nextMaster.tapeWarmth;
    }

    sideGain.gain.setTargetAtTime(nextMaster.stereoWidth, now, 0.025);
    compressor.threshold.setTargetAtTime(nextMaster.compressorThreshold, now, 0.025);
    compressor.ratio.setTargetAtTime(nextMaster.compressorRatio, now, 0.025);
    masterGain.gain.setTargetAtTime(nextMaster.volume, now, 0.02);

    const nextDelay = Math.min(1.5, getDelayTimeSec(nextBpm, nextMaster.delayDivision));
    delayNodeL.delayTime.setTargetAtTime(nextDelay, now, 0.04);
    delayNodeR.delayTime.setTargetAtTime(nextDelay, now, 0.04);
    delayFeedbackL.gain.setTargetAtTime(Math.min(0.75, nextMaster.delayFeedback), now, 0.025);
    delayFeedbackR.gain.setTargetAtTime(Math.min(0.75, nextMaster.delayFeedback), now, 0.025);

    if (Math.abs(nextMaster.reverbDecay - lastReverbDecay) > 0.25) {
      reverbNode.buffer = createProceduralReverbIR(ctx, nextMaster.reverbDecay, 2.3);
      lastReverbDecay = nextMaster.reverbDecay;
    }
  };

  const updateReverbDecay = (decay: number) => {
    reverbNode.buffer = createProceduralReverbIR(ctx, decay, 2.3);
    lastReverbDecay = decay;
  };

  updateMixerState(mixer, masterFx, bpm, drumPunch);

  return {
    channels,
    drumWarmthFilter,
    reverbNode,
    reverbReturn,
    delayNodeL,
    delayNodeR,
    delayFeedbackL,
    delayFeedbackR,
    delayFilter,
    delayReturn,
    tapeShaper,
    midGain,
    sideGain,
    compressor,
    limiter,
    masterGain,
    masterAnalyser,
    updateMixerState,
    updateReverbDecay,
  };
}
