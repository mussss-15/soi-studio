import type {
  ArrangementBlock,
  ChannelMix,
  DrumLaneId,
  FillStyle,
  MasterFx,
  MelodicTrackId,
  MidiNote,
  MixerChannelId,
  PatternData,
  PatternSlotId,
  ScaleId,
  StepCount,
  StudioPreset,
  StudioProject,
  StyleHint,
  SynthParams,
} from '../types/studio';
import { createEmptyPattern, makeId } from '../types/studio';
import { buildFillPattern, setDrumStep } from '../theory/generator';

function addChord(
  arr: MidiNote[],
  pitches: number[],
  startStep: number,
  durationSteps: number,
  velocity: number
): void {
  pitches.forEach((pitch, idx) => {
    arr.push({
      id: makeId('c'),
      pitch,
      startStep,
      durationSteps,
      velocity: Math.max(0.25, Math.min(0.95, velocity - idx * 0.02)),
    });
  });
}

function addNote(
  arr: MidiNote[],
  pitch: number,
  startStep: number,
  durationSteps: number,
  velocity: number
): void {
  arr.push({ id: makeId('n'), pitch, startStep, durationSteps, velocity });
}

function defaultMixer(overrides: Partial<Record<MixerChannelId, Partial<ChannelMix>>> = {}): Record<MixerChannelId, ChannelMix> {
  const base: Record<MixerChannelId, ChannelMix> = {
    drums: { volume: 0.78, pan: 0, muted: false, solo: false, eqLow: 0, eqMid: 0, eqHigh: 0, reverbSend: 0.08, delaySend: 0.02 },
    bass: { volume: 0.74, pan: 0, muted: false, solo: false, eqLow: 1.5, eqMid: -1, eqHigh: -2, reverbSend: 0.04, delaySend: 0 },
    chords: { volume: 0.68, pan: -0.08, muted: false, solo: false, eqLow: -1, eqMid: 0, eqHigh: 1, reverbSend: 0.34, delaySend: 0.16 },
    lead: { volume: 0.56, pan: 0.08, muted: false, solo: false, eqLow: -2, eqMid: 1, eqHigh: 1.5, reverbSend: 0.42, delaySend: 0.28 },
    fx: { volume: 0.46, pan: 0.18, muted: false, solo: false, eqLow: -3, eqMid: 0, eqHigh: 2, reverbSend: 0.55, delaySend: 0.36 },
  };
  for (const k of Object.keys(overrides) as MixerChannelId[]) {
    base[k] = { ...base[k], ...overrides[k] };
  }
  return base;
}

function defaultArrangement(): ArrangementBlock[] {
  return [
    { id: makeId('blk'), section: 'Intro', patternSlot: 'A', bars: 2, mutedChannels: ['drums', 'bass'] },
    { id: makeId('blk'), section: 'Verse', patternSlot: 'A', bars: 4, mutedChannels: ['lead'] },
    { id: makeId('blk'), section: 'Hook', patternSlot: 'B', bars: 4, mutedChannels: [] },
    { id: makeId('blk'), section: 'Bridge', patternSlot: 'C', bars: 2, mutedChannels: ['bass'] },
    { id: makeId('blk'), section: 'Hook', patternSlot: 'B', bars: 4, mutedChannels: [] },
    { id: makeId('blk'), section: 'Outro', patternSlot: 'A', bars: 2, mutedChannels: ['drums', 'lead'] },
  ];
}

function buildPresetProject(config: {
  id: string;
  name: string;
  bpm: number;
  swing: number;
  key: number;
  scale: ScaleId;
  styleHint: StyleHint;
  stepsCount: StepCount;
  fillStyle: FillStyle;
  drumPunch: number;
  spaceWarmth: number;
  synths: Record<MelodicTrackId, SynthParams>;
  mixer?: Partial<Record<MixerChannelId, Partial<ChannelMix>>>;
  masterFx?: Partial<MasterFx>;
  populateA: (p: PatternData) => void;
  populateB: (p: PatternData) => void;
  populateC: (p: PatternData) => void;
}): StudioProject {
  const A = createEmptyPattern(config.stepsCount);
  const B = createEmptyPattern(config.stepsCount);
  const C = createEmptyPattern(config.stepsCount);
  const Fill = createEmptyPattern(config.stepsCount);

  config.populateA(A);
  config.populateB(B);
  config.populateC(C);
  Fill.drums = buildFillPattern(config.stepsCount, config.fillStyle);
  // Carry chords smoothly into Fill slot so live fill transitions stay lush
  Fill.melodic.chords = B.melodic.chords.map((n) => ({ ...n, id: makeId('fc') }));
  Fill.melodic.bass = B.melodic.bass.map((n) => ({ ...n, id: makeId('fb') }));

  const patterns: Record<PatternSlotId, PatternData> = { A, B, C, Fill };
  const masterFx: MasterFx = {
    volume: 0.85,
    compressorThreshold: -14,
    compressorRatio: 3.5,
    stereoWidth: 1.15,
    tapeWarmth: 0.35,
    reverbDecay: 2.2,
    delayFeedback: 0.32,
    delayDivision: '3/16',
    ...config.masterFx,
  };

  const arrangement = defaultArrangement();

  return {
    version: 1,
    presetId: config.id,
    name: config.name,
    bpm: config.bpm,
    swing: config.swing,
    key: config.key,
    scale: config.scale,
    styleHint: config.styleHint,
    activePatternSlot: 'B',
    patterns,
    synths: config.synths,
    mixer: defaultMixer(config.mixer),
    masterFx,
    easyMacros: {
      drumPunch: config.drumPunch,
      spaceWarmth: config.spaceWarmth,
    },
    playbackMode: 'pattern',
    arrangement,
    loopStartBlock: 0,
    loopEndBlock: arrangement.length - 1,
  };
}

function mirrorLaneTo32(lane: DrumLaneId, p: PatternData, steps16: Array<[number, number, (1 | 2 | 3 | 4)?]>): void {
  const bars = Math.max(1, p.stepsCount / 16);
  for (let b = 0; b < bars; b++) {
    for (const [s, v, r] of steps16) {
      setDrumStep(p.drums[lane], b * 16 + s, v, r ?? 1);
    }
  }
}

export const STUDIO_PRESETS: StudioPreset[] = [
  // 1. Default — Smooth Thai 2000s R&B (Web BGM Ready!)
  {
    id: 'velvet-2000s-rnb',
    nameThai: 'นุ่มละมุน 2000s R&B',
    nameEn: 'Velvet 2000s R&B',
    tagThai: 'พื้นหลังเว็บนุ่มๆ',
    descriptionThai: 'เปียโนไฟฟ้าอบอุ่น กลองเบาละมุน ฟังสบาย เปิดคลอเว็บได้ทั้งวันไม่ล้าหู',
    inspirationNote: 'Inspired by YUNGTARR (มีร่มให้ยืม 92 BPM E Maj, Satin 94 BPM) & Thai 2000s R&B pocket',
    accentTone: 'amber',
    project: buildPresetProject({
      id: 'velvet-2000s-rnb',
      name: 'Velvet 2000s R&B',
      bpm: 92,
      swing: 16,
      key: 4, // E Major
      scale: 'major',
      styleHint: 'rnb',
      stepsCount: 32,
      fillStyle: 'roll',
      drumPunch: 30,
      spaceWarmth: 62,
      synths: {
        bass: { engine: 'smooth-sub', attack: 0.015, decay: 0.28, sustain: 0.7, release: 0.28, filterType: 'lowpass', cutoff: 420, resonance: 1.0, glide: 0.035, detune: 0, chorus: 0, octave: 0, transpose: 0 },
        chords: { engine: 'fm-rhodes', attack: 0.018, decay: 0.45, sustain: 0.55, release: 0.55, filterType: 'lowpass', cutoff: 3400, resonance: 0.8, glide: 0, detune: 6, chorus: 0.45, octave: 0, transpose: 0 },
        lead: { engine: 'pluggnb-bell-pad', attack: 0.02, decay: 0.38, sustain: 0.38, release: 0.48, filterType: 'lowpass', cutoff: 4800, resonance: 0.9, glide: 0.028, detune: 9, chorus: 0.55, octave: 0, transpose: 0 },
        fx: { engine: 'thai-pluck', attack: 0.005, decay: 0.28, sustain: 0.1, release: 0.45, filterType: 'lowpass', cutoff: 3800, resonance: 1.2, glide: 0, detune: 5, chorus: 0.4, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.56, reverbSend: 0.14 },
        chords: { volume: 0.76, reverbSend: 0.4, delaySend: 0.2 },
        lead: { volume: 0.46, reverbSend: 0.48, delaySend: 0.32 },
        fx: { volume: 0.34, reverbSend: 0.6, delaySend: 0.4 },
      },
      populateA: (p) => {
        // Gentle F#m9 -> B13 -> Emaj9 -> C#m9
        mirrorLaneTo32('kick', p, [[0, 0.68], [10, 0.48]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.52], [12, 0.56]]);
        mirrorLaneTo32('shaker', p, [[0, 0.32], [2, 0.22], [4, 0.34], [6, 0.2], [8, 0.32], [10, 0.22], [12, 0.34], [14, 0.24]]);
        addChord(p.melodic.chords, [54, 57, 61, 64, 68], 0, 7.5, 0.58); // F#m9
        addChord(p.melodic.chords, [59, 63, 66, 69, 73], 8, 7.5, 0.56); // B9 (dom-feel in E)
        addChord(p.melodic.chords, [52, 56, 59, 63, 66], 16, 7.5, 0.6); // Emaj9
        addChord(p.melodic.chords, [49, 52, 56, 59, 63], 24, 7.5, 0.58); // C#m9
        addNote(p.melodic.bass, 42, 0, 7, 0.76);
        addNote(p.melodic.bass, 35, 8, 7, 0.74);
        addNote(p.melodic.bass, 40, 16, 7, 0.78);
        addNote(p.melodic.bass, 37, 24, 7, 0.75);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.74], [9, 0.45], [10, 0.52]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.58], [12, 0.62]]);
        mirrorLaneTo32('clap', p, [[4, 0.34], [12, 0.36]]);
        mirrorLaneTo32('closedHat', p, [[2, 0.28], [6, 0.32], [10, 0.26], [14, 0.36]]);
        mirrorLaneTo32('shaker', p, [[0, 0.34], [2, 0.24], [4, 0.36], [6, 0.22], [8, 0.34], [10, 0.24], [12, 0.36], [14, 0.26]]);
        setDrumStep(p.drums.crash, 0, 0.26);
        addChord(p.melodic.chords, [54, 57, 61, 64, 68], 0, 7.5, 0.62);
        addChord(p.melodic.chords, [59, 63, 66, 69, 73], 8, 7.5, 0.6);
        addChord(p.melodic.chords, [52, 56, 59, 63, 66], 16, 7.5, 0.64);
        addChord(p.melodic.chords, [49, 52, 56, 59, 63], 24, 7.5, 0.6);
        addNote(p.melodic.bass, 42, 0, 6.5, 0.8);
        addNote(p.melodic.bass, 35, 8, 6.5, 0.78);
        addNote(p.melodic.bass, 40, 16, 6.5, 0.82);
        addNote(p.melodic.bass, 37, 24, 6.5, 0.78);
        // Smooth R&B top melody
        addNote(p.melodic.lead, 73, 0, 3, 0.62);
        addNote(p.melodic.lead, 71, 4, 2, 0.56);
        addNote(p.melodic.lead, 68, 6, 4, 0.64);
        addNote(p.melodic.lead, 66, 12, 3, 0.54);
        addNote(p.melodic.lead, 68, 16, 3, 0.66);
        addNote(p.melodic.lead, 71, 20, 2, 0.58);
        addNote(p.melodic.lead, 75, 22, 4, 0.62);
        addNote(p.melodic.lead, 71, 28, 3, 0.52);
        // Sparse sparkle accents
        addNote(p.melodic.fx, 68, 6, 2, 0.5);
        addNote(p.melodic.fx, 76, 16, 2, 0.45);
        addNote(p.melodic.fx, 71, 26, 2, 0.48);
      },
      populateC: (p) => {
        // Dreamy breakdown bridge
        mirrorLaneTo32('shaker', p, [[0, 0.25], [4, 0.25], [8, 0.25], [12, 0.25]]);
        mirrorLaneTo32('rimshot', p, [[12, 0.44]]);
        addChord(p.melodic.chords, [57, 61, 64, 68, 71], 0, 15.5, 0.58); // Amaj9
        addChord(p.melodic.chords, [56, 59, 63, 66, 70], 16, 15.5, 0.56); // G#m7-ish
        addNote(p.melodic.bass, 45, 0, 14, 0.7);
        addNote(p.melodic.bass, 44, 16, 14, 0.7);
        addNote(p.melodic.lead, 76, 4, 4, 0.55);
        addNote(p.melodic.lead, 73, 12, 4, 0.52);
        addNote(p.melodic.lead, 71, 20, 6, 0.58);
      },
    }),
  },

  // 2. Dreamy Thai SoundCloud / Pluggnb
  {
    id: 'dreamy-soundcloud-pluggnb',
    nameThai: 'ฟุ้งฝัน ซาวด์คลาวด์',
    nameEn: 'Dreamy SoundCloud',
    tagThai: 'ชิลฟุ้ง ลอยๆ',
    descriptionThai: 'เสียงกระดิ่งใสผสมแพดฟุ้งๆ จังหวะช้าสบายสไตล์เพลย์ลิสต์กลางคืน',
    inspirationNote: 'Inspired by N0RMA1 (Only One Pt.2), 16north (cold velvet Eb Maj) & Pluggnb 136 BPM half-time',
    accentTone: 'mint',
    project: buildPresetProject({
      id: 'dreamy-soundcloud-pluggnb',
      name: 'Dreamy SoundCloud',
      bpm: 136,
      swing: 8,
      key: 3, // Eb Major
      scale: 'major',
      styleHint: 'pluggnb',
      stepsCount: 32,
      fillStyle: 'roll',
      drumPunch: 28,
      spaceWarmth: 78,
      synths: {
        bass: { engine: 'smooth-sub', attack: 0.012, decay: 0.3, sustain: 0.72, release: 0.36, filterType: 'lowpass', cutoff: 480, resonance: 0.9, glide: 0.045, detune: 0, chorus: 0, octave: 0, transpose: 0 },
        chords: { engine: 'pluggnb-bell-pad', attack: 0.03, decay: 0.65, sustain: 0.62, release: 0.85, filterType: 'lowpass', cutoff: 4200, resonance: 1.0, glide: 0, detune: 12, chorus: 0.72, octave: 0, transpose: 0 },
        lead: { engine: 'gfunk-glide', attack: 0.035, decay: 0.32, sustain: 0.52, release: 0.48, filterType: 'lowpass', cutoff: 2600, resonance: 1.4, glide: 0.032, detune: 6, chorus: 0.5, octave: 0, transpose: 0 },
        fx: { engine: 'fm-rhodes', attack: 0.01, decay: 0.3, sustain: 0.15, release: 0.6, filterType: 'lowpass', cutoff: 5200, resonance: 0.8, glide: 0, detune: 10, chorus: 0.65, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.52, reverbSend: 0.2 },
        chords: { volume: 0.74, reverbSend: 0.54, delaySend: 0.3 },
        lead: { volume: 0.44, reverbSend: 0.56, delaySend: 0.38 },
        fx: { volume: 0.42, reverbSend: 0.66, delaySend: 0.42 },
      },
      masterFx: { reverbDecay: 3.1, delayFeedback: 0.4, tapeWarmth: 0.42 },
      populateA: (p) => {
        // Half-time plugg feel (clap on step 8 of each 16)
        mirrorLaneTo32('kick', p, [[0, 0.72], [10, 0.5]]);
        mirrorLaneTo32('clap', p, [[8, 0.64]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.36], [2, 0.26], [4, 0.34], [6, 0.24], [8, 0.36], [10, 0.26], [12, 0.34, 2], [14, 0.26]]);
        // EbMaj9 -> Cm9 -> AbMaj9 -> Bb7
        addChord(p.melodic.chords, [51, 55, 58, 62, 65], 0, 7.5, 0.58);
        addChord(p.melodic.chords, [48, 51, 55, 58, 62], 8, 7.5, 0.56);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 16, 7.5, 0.58);
        addChord(p.melodic.chords, [58, 62, 65, 68], 24, 7.5, 0.55);
        addNote(p.melodic.bass, 39, 0, 7, 0.75);
        addNote(p.melodic.bass, 36, 8, 7, 0.74);
        addNote(p.melodic.bass, 44, 16, 7, 0.76);
        addNote(p.melodic.bass, 46, 24, 7, 0.72);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.76], [6, 0.44], [10, 0.58]]);
        mirrorLaneTo32('clap', p, [[8, 0.7]]);
        mirrorLaneTo32('rimshot', p, [[14, 0.44]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.42], [2, 0.28], [4, 0.38], [6, 0.28, 2], [8, 0.42], [10, 0.28], [12, 0.4, 3], [14, 0.28]]);
        setDrumStep(p.drums.openHat, 22, 0.36);
        addChord(p.melodic.chords, [51, 55, 58, 62, 65], 0, 7.5, 0.62);
        addChord(p.melodic.chords, [48, 51, 55, 58, 62], 8, 7.5, 0.6);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 16, 7.5, 0.62);
        addChord(p.melodic.chords, [58, 62, 65, 68], 24, 7.5, 0.58);
        addNote(p.melodic.bass, 39, 0, 6, 0.8);
        addNote(p.melodic.bass, 36, 8, 6, 0.78);
        addNote(p.melodic.bass, 44, 16, 6, 0.8);
        addNote(p.melodic.bass, 46, 24, 6, 0.76);
        addNote(p.melodic.lead, 74, 0, 4, 0.58);
        addNote(p.melodic.lead, 77, 4, 4, 0.6);
        addNote(p.melodic.lead, 75, 10, 4, 0.56);
        addNote(p.melodic.lead, 70, 16, 4, 0.6);
        addNote(p.melodic.lead, 72, 20, 4, 0.58);
        addNote(p.melodic.lead, 74, 26, 5, 0.62);
        addNote(p.melodic.fx, 79, 2, 2, 0.5);
        addNote(p.melodic.fx, 75, 12, 2, 0.45);
        addNote(p.melodic.fx, 77, 18, 2, 0.48);
        addNote(p.melodic.fx, 74, 28, 2, 0.44);
      },
      populateC: (p) => {
        mirrorLaneTo32('clap', p, [[8, 0.42]]);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 0, 15.5, 0.6);
        addChord(p.melodic.chords, [51, 55, 58, 62, 65], 16, 15.5, 0.58);
        addNote(p.melodic.fx, 75, 4, 3, 0.5);
        addNote(p.melodic.fx, 79, 12, 3, 0.46);
        addNote(p.melodic.fx, 74, 22, 4, 0.52);
      },
    }),
  },

  // 3. Midnight Velvet (Ultra-chill nocturnal web BGM)
  {
    id: 'midnight-velvet',
    nameThai: 'ดึกสงัด นุ่มลึก',
    nameEn: 'Midnight Velvet',
    tagThai: 'สงบ เรียบหรู',
    descriptionThai: 'โทนอุ่นนุ่มลึก จังหวะบางเบามาก เหมาะกับเว็บพอร์ตโฟลิโอและแบรนด์หรู',
    inspirationNote: 'Inspired by SURIYA MQT (BU 87 BPM Ab, YUNG TONY STARK 89 BPM Ab) & 16north (2am z3 Ab Maj)',
    accentTone: 'stone',
    project: buildPresetProject({
      id: 'midnight-velvet',
      name: 'Midnight Velvet',
      bpm: 88,
      swing: 12,
      key: 8, // Ab Major
      scale: 'major',
      styleHint: 'midnight',
      stepsCount: 32,
      fillStyle: 'cut-drop',
      drumPunch: 24,
      spaceWarmth: 68,
      synths: {
        bass: { engine: 'smooth-sub', attack: 0.025, decay: 0.35, sustain: 0.72, release: 0.45, filterType: 'lowpass', cutoff: 340, resonance: 0.7, glide: 0.05, detune: 0, chorus: 0, octave: 0, transpose: 0 },
        chords: { engine: 'fm-rhodes', attack: 0.032, decay: 0.55, sustain: 0.62, release: 0.78, filterType: 'lowpass', cutoff: 2100, resonance: 0.6, glide: 0, detune: 8, chorus: 0.5, octave: 0, transpose: 0 },
        lead: { engine: 'thai-pluck', attack: 0.008, decay: 0.34, sustain: 0.12, release: 0.52, filterType: 'lowpass', cutoff: 2600, resonance: 1.0, glide: 0, detune: 4, chorus: 0.35, octave: 0, transpose: 0 },
        fx: { engine: 'pluggnb-bell-pad', attack: 0.08, decay: 0.6, sustain: 0.45, release: 0.9, filterType: 'lowpass', cutoff: 3000, resonance: 0.7, glide: 0, detune: 11, chorus: 0.65, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.46, reverbSend: 0.22 },
        bass: { volume: 0.66 },
        chords: { volume: 0.78, reverbSend: 0.46, delaySend: 0.24 },
        lead: { volume: 0.44, reverbSend: 0.52, delaySend: 0.36 },
        fx: { volume: 0.32, reverbSend: 0.64, delaySend: 0.4 },
      },
      masterFx: { reverbDecay: 2.9, tapeWarmth: 0.5, stereoWidth: 1.2 },
      populateA: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.62]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.46], [12, 0.48]]);
        mirrorLaneTo32('shaker', p, [[2, 0.2], [6, 0.22], [10, 0.2], [14, 0.22]]);
        // Fm9 -> DbMaj9 -> AbMaj9 -> Eb6/9
        addChord(p.melodic.chords, [53, 56, 60, 63, 67], 0, 7.5, 0.56);
        addChord(p.melodic.chords, [49, 53, 56, 60, 63], 8, 7.5, 0.56);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 16, 7.5, 0.58);
        addChord(p.melodic.chords, [51, 55, 58, 60, 65], 24, 7.5, 0.54);
        addNote(p.melodic.bass, 41, 0, 7.5, 0.72);
        addNote(p.melodic.bass, 37, 8, 7.5, 0.72);
        addNote(p.melodic.bass, 44, 16, 7.5, 0.74);
        addNote(p.melodic.bass, 39, 24, 7.5, 0.7);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.68], [10, 0.42]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.52], [12, 0.54]]);
        mirrorLaneTo32('shaker', p, [[0, 0.24], [2, 0.18], [4, 0.26], [6, 0.18], [8, 0.24], [10, 0.18], [12, 0.26], [14, 0.2]]);
        mirrorLaneTo32('closedHat', p, [[6, 0.22], [14, 0.26]]);
        addChord(p.melodic.chords, [53, 56, 60, 63, 67], 0, 7.5, 0.6);
        addChord(p.melodic.chords, [49, 53, 56, 60, 63], 8, 7.5, 0.6);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 16, 7.5, 0.62);
        addChord(p.melodic.chords, [51, 55, 58, 60, 65], 24, 7.5, 0.58);
        addNote(p.melodic.bass, 41, 0, 7, 0.76);
        addNote(p.melodic.bass, 37, 8, 7, 0.76);
        addNote(p.melodic.bass, 44, 16, 7, 0.78);
        addNote(p.melodic.bass, 39, 24, 7, 0.74);
        addNote(p.melodic.lead, 72, 2, 2, 0.52);
        addNote(p.melodic.lead, 68, 6, 3, 0.48);
        addNote(p.melodic.lead, 70, 12, 2, 0.5);
        addNote(p.melodic.lead, 75, 18, 3, 0.54);
        addNote(p.melodic.lead, 72, 24, 4, 0.48);
        addNote(p.melodic.fx, 68, 0, 6, 0.36);
        addNote(p.melodic.fx, 70, 16, 6, 0.36);
      },
      populateC: (p) => {
        addChord(p.melodic.chords, [53, 56, 60, 63, 67], 0, 15.5, 0.54);
        addChord(p.melodic.chords, [56, 60, 63, 67, 70], 16, 15.5, 0.54);
        addNote(p.melodic.fx, 72, 4, 8, 0.4);
        addNote(p.melodic.fx, 75, 20, 8, 0.4);
      },
    }),
  },

  // 4. Thai Pluck Chill (Thai Instrument Fusion)
  {
    id: 'thai-pluck-chill',
    nameThai: 'พิณโมเดิร์น ชิลๆ',
    nameEn: 'Modern Thai Pluck',
    tagThai: 'กลิ่นอายไทยร่วมสมัย',
    descriptionThai: 'ทำนองเครื่องดีดไทยเพนทาโทนิกผสานคอร์ดอุ่น เหมาะกับแบรนด์ไทยและคาเฟ่',
    inspirationNote: 'Inspired by Nonstate / NONZY BEAT / Prod.NOSAY Thai Instrument type beats (D Minor Pentatonic)',
    accentTone: 'amber',
    project: buildPresetProject({
      id: 'thai-pluck-chill',
      name: 'Modern Thai Pluck',
      bpm: 96,
      swing: 14,
      key: 2, // D Minor Pentatonic
      scale: 'pentatonicMinor',
      styleHint: 'thai-chill',
      stepsCount: 32,
      fillStyle: 'west-coast-drop',
      drumPunch: 38,
      spaceWarmth: 58,
      synths: {
        bass: { engine: 'smooth-sub', attack: 0.014, decay: 0.28, sustain: 0.65, release: 0.3, filterType: 'lowpass', cutoff: 450, resonance: 1.0, glide: 0.03, detune: 0, chorus: 0, octave: 0, transpose: 0 },
        chords: { engine: 'fm-rhodes', attack: 0.02, decay: 0.45, sustain: 0.52, release: 0.55, filterType: 'lowpass', cutoff: 3200, resonance: 0.8, glide: 0, detune: 6, chorus: 0.42, octave: 0, transpose: 0 },
        lead: { engine: 'thai-pluck', attack: 0.004, decay: 0.28, sustain: 0.14, release: 0.44, filterType: 'lowpass', cutoff: 4600, resonance: 1.4, glide: 0.018, detune: 5, chorus: 0.38, octave: 0, transpose: 0 },
        fx: { engine: 'pluggnb-bell-pad', attack: 0.04, decay: 0.5, sustain: 0.38, release: 0.72, filterType: 'lowpass', cutoff: 4000, resonance: 0.9, glide: 0, detune: 9, chorus: 0.55, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.62 },
        lead: { volume: 0.64, reverbSend: 0.42, delaySend: 0.34 },
        chords: { volume: 0.68, reverbSend: 0.36 },
      },
      populateA: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.74], [10, 0.58]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.6], [12, 0.62]]);
        mirrorLaneTo32('shaker', p, [[0, 0.36], [2, 0.24], [4, 0.38], [6, 0.24], [8, 0.36], [10, 0.24], [12, 0.38], [14, 0.26]]);
        addChord(p.melodic.chords, [50, 53, 57, 60], 0, 7.5, 0.56); // Dm7
        addChord(p.melodic.chords, [48, 53, 55, 60], 8, 7.5, 0.54); // Csus/C
        addChord(p.melodic.chords, [46, 50, 53, 57], 16, 7.5, 0.56); // BbMaj7
        addChord(p.melodic.chords, [45, 50, 53, 55], 24, 7.5, 0.54); // Am/Dm color
        addNote(p.melodic.bass, 38, 0, 7, 0.78);
        addNote(p.melodic.bass, 36, 8, 7, 0.74);
        addNote(p.melodic.bass, 34, 16, 7, 0.76);
        addNote(p.melodic.bass, 33, 24, 7, 0.74);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.78], [6, 0.48], [10, 0.64]]);
        mirrorLaneTo32('rimshot', p, [[4, 0.64], [12, 0.66]]);
        mirrorLaneTo32('clap', p, [[12, 0.44]]);
        mirrorLaneTo32('shaker', p, [[0, 0.38], [2, 0.26], [4, 0.4], [6, 0.26], [8, 0.38], [10, 0.26], [12, 0.4], [14, 0.28]]);
        mirrorLaneTo32('closedHat', p, [[4, 0.34], [10, 0.32], [14, 0.36, 2]]);
        addChord(p.melodic.chords, [50, 53, 57, 60], 0, 7.5, 0.6);
        addChord(p.melodic.chords, [48, 53, 55, 60], 8, 7.5, 0.58);
        addChord(p.melodic.chords, [46, 50, 53, 57], 16, 7.5, 0.6);
        addChord(p.melodic.chords, [45, 50, 53, 55], 24, 7.5, 0.58);
        addNote(p.melodic.bass, 38, 0, 6, 0.82);
        addNote(p.melodic.bass, 36, 8, 6, 0.78);
        addNote(p.melodic.bass, 34, 16, 6, 0.8);
        addNote(p.melodic.bass, 33, 24, 6, 0.78);
        // Pentatonic Khim / Phin motif (D5, F5, G5, A5, C6)
        addNote(p.melodic.lead, 74, 0, 1.5, 0.78);
        addNote(p.melodic.lead, 77, 2, 1.5, 0.66);
        addNote(p.melodic.lead, 79, 4, 2, 0.82);
        addNote(p.melodic.lead, 77, 6, 1.5, 0.62);
        addNote(p.melodic.lead, 74, 8, 2, 0.72);
        addNote(p.melodic.lead, 72, 11, 1.5, 0.64);
        addNote(p.melodic.lead, 69, 13, 2.5, 0.74);
        addNote(p.melodic.lead, 74, 16, 1.5, 0.76);
        addNote(p.melodic.lead, 79, 18, 1.5, 0.68);
        addNote(p.melodic.lead, 81, 20, 2, 0.82);
        addNote(p.melodic.lead, 79, 22, 1.5, 0.64);
        addNote(p.melodic.lead, 77, 24, 2, 0.74);
        addNote(p.melodic.lead, 74, 27, 2, 0.7);
        addNote(p.melodic.lead, 72, 30, 2, 0.66);
        addNote(p.melodic.fx, 74, 0, 6, 0.4);
        addNote(p.melodic.fx, 77, 16, 6, 0.4);
      },
      populateC: (p) => {
        mirrorLaneTo32('shaker', p, [[0, 0.28], [4, 0.28], [8, 0.28], [12, 0.28]]);
        addChord(p.melodic.chords, [50, 53, 57, 60], 0, 15.5, 0.56);
        addChord(p.melodic.chords, [48, 53, 55, 60], 16, 15.5, 0.54);
        addNote(p.melodic.lead, 74, 2, 3, 0.62);
        addNote(p.melodic.lead, 79, 10, 3, 0.58);
        addNote(p.melodic.lead, 77, 18, 3, 0.6);
        addNote(p.melodic.lead, 72, 26, 4, 0.56);
      },
    }),
  },

  // 5. BKK Nu-Groove (SoundCloud Disco/Pop-R&B Bounce)
  {
    id: 'bkk-nu-groove',
    nameThai: 'สดใส โยกเพลิน',
    nameEn: 'BKK Nu-Groove',
    tagThai: 'สดใส ไลฟ์สไตล์',
    descriptionThai: 'จังหวะดิสโก้-อาร์แอนด์บีเบาสบาย สดใสมีชีวิตชีวา เหมาะกับเว็บร้านค้าและไลฟ์สไตล์',
    inspirationNote: 'Inspired by BETAYOURBITCH (อาหมวย89 #Disco), BULAN & YUNGTARR (โคมไฟระย้า 120 BPM) / BABYBIGBOY (ชอบทรงไหน 120 BPM D)',
    accentTone: 'mint',
    project: buildPresetProject({
      id: 'bkk-nu-groove',
      name: 'BKK Nu-Groove',
      bpm: 116,
      swing: 10,
      key: 2, // D Major
      scale: 'major',
      styleHint: 'disco-groove',
      stepsCount: 32,
      fillStyle: 'snare-build',
      drumPunch: 48,
      spaceWarmth: 45,
      synths: {
        bass: { engine: 'funk-bass', attack: 0.008, decay: 0.19, sustain: 0.45, release: 0.18, filterType: 'lowpass', cutoff: 980, resonance: 2.2, glide: 0.015, detune: 4, chorus: 0.18, octave: 0, transpose: 0 },
        chords: { engine: 'fm-rhodes', attack: 0.01, decay: 0.28, sustain: 0.36, release: 0.34, filterType: 'lowpass', cutoff: 5200, resonance: 0.8, glide: 0, detune: 5, chorus: 0.4, octave: 0, transpose: 0 },
        lead: { engine: 'pluggnb-bell-pad', attack: 0.012, decay: 0.28, sustain: 0.3, release: 0.38, filterType: 'lowpass', cutoff: 6400, resonance: 0.9, glide: 0, detune: 8, chorus: 0.5, octave: 0, transpose: 0 },
        fx: { engine: 'thai-pluck', attack: 0.005, decay: 0.2, sustain: 0.08, release: 0.32, filterType: 'lowpass', cutoff: 5800, resonance: 1.0, glide: 0, detune: 6, chorus: 0.35, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.68 },
        bass: { volume: 0.72 },
        chords: { volume: 0.68, reverbSend: 0.28 },
        lead: { volume: 0.52, reverbSend: 0.34, delaySend: 0.24 },
      },
      populateA: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.76], [4, 0.7], [8, 0.76], [12, 0.72]]);
        mirrorLaneTo32('clap', p, [[4, 0.64], [12, 0.66]]);
        mirrorLaneTo32('shaker', p, [[0, 0.36], [2, 0.28], [4, 0.38], [6, 0.28], [8, 0.36], [10, 0.28], [12, 0.38], [14, 0.28]]);
        // Dmaj7 -> Bm7 -> Em7 -> A7
        addChord(p.melodic.chords, [50, 54, 57, 61], 0, 2.5, 0.64);
        addChord(p.melodic.chords, [50, 54, 57, 61], 4, 2.5, 0.56);
        addChord(p.melodic.chords, [47, 50, 54, 57], 8, 2.5, 0.62);
        addChord(p.melodic.chords, [47, 50, 54, 57], 12, 2.5, 0.54);
        addChord(p.melodic.chords, [52, 55, 59, 62], 16, 2.5, 0.62);
        addChord(p.melodic.chords, [52, 55, 59, 62], 20, 2.5, 0.54);
        addChord(p.melodic.chords, [45, 49, 52, 55], 24, 2.5, 0.62);
        addChord(p.melodic.chords, [45, 49, 52, 55], 28, 2.5, 0.56);
        addNote(p.melodic.bass, 38, 0, 2, 0.8);
        addNote(p.melodic.bass, 50, 4, 1.5, 0.64);
        addNote(p.melodic.bass, 35, 8, 2, 0.78);
        addNote(p.melodic.bass, 47, 12, 1.5, 0.62);
        addNote(p.melodic.bass, 40, 16, 2, 0.8);
        addNote(p.melodic.bass, 52, 20, 1.5, 0.62);
        addNote(p.melodic.bass, 33, 24, 2, 0.78);
        addNote(p.melodic.bass, 45, 28, 1.5, 0.62);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.82], [4, 0.74], [8, 0.82], [12, 0.76]]);
        mirrorLaneTo32('clap', p, [[4, 0.7], [12, 0.72]]);
        mirrorLaneTo32('openHat', p, [[2, 0.44], [6, 0.44], [10, 0.44], [14, 0.48]]);
        mirrorLaneTo32('shaker', p, [[0, 0.42], [2, 0.3], [4, 0.44], [6, 0.3], [8, 0.42], [10, 0.3], [12, 0.44], [14, 0.32]]);
        setDrumStep(p.drums.crash, 0, 0.32);
        addChord(p.melodic.chords, [50, 54, 57, 61], 0, 2.5, 0.66);
        addChord(p.melodic.chords, [50, 54, 57, 61], 4, 2.5, 0.58);
        addChord(p.melodic.chords, [47, 50, 54, 57], 8, 2.5, 0.64);
        addChord(p.melodic.chords, [47, 50, 54, 57], 12, 2.5, 0.56);
        addChord(p.melodic.chords, [52, 55, 59, 62], 16, 2.5, 0.64);
        addChord(p.melodic.chords, [52, 55, 59, 62], 20, 2.5, 0.56);
        addChord(p.melodic.chords, [45, 49, 52, 55], 24, 2.5, 0.64);
        addChord(p.melodic.chords, [45, 49, 52, 55], 28, 2.5, 0.58);
        addNote(p.melodic.bass, 38, 0, 2, 0.82);
        addNote(p.melodic.bass, 50, 4, 1.5, 0.66);
        addNote(p.melodic.bass, 35, 8, 2, 0.8);
        addNote(p.melodic.bass, 47, 12, 1.5, 0.64);
        addNote(p.melodic.bass, 40, 16, 2, 0.82);
        addNote(p.melodic.bass, 52, 20, 1.5, 0.64);
        addNote(p.melodic.bass, 33, 24, 2, 0.8);
        addNote(p.melodic.bass, 45, 28, 1.5, 0.64);
        addNote(p.melodic.lead, 74, 0, 2, 0.66);
        addNote(p.melodic.lead, 78, 2, 2, 0.62);
        addNote(p.melodic.lead, 73, 6, 2, 0.6);
        addNote(p.melodic.lead, 74, 8, 2, 0.64);
        addNote(p.melodic.lead, 71, 12, 3, 0.58);
        addNote(p.melodic.lead, 76, 16, 2, 0.64);
        addNote(p.melodic.lead, 74, 20, 2, 0.6);
        addNote(p.melodic.lead, 73, 24, 4, 0.66);
        addNote(p.melodic.lead, 69, 28, 3, 0.56);
        addNote(p.melodic.fx, 78, 4, 1.5, 0.5);
        addNote(p.melodic.fx, 76, 20, 1.5, 0.5);
      },
      populateC: (p) => {
        mirrorLaneTo32('clap', p, [[4, 0.52], [12, 0.52]]);
        mirrorLaneTo32('shaker', p, [[2, 0.28], [6, 0.28], [10, 0.28], [14, 0.28]]);
        addChord(p.melodic.chords, [55, 59, 62, 66], 0, 14, 0.62);
        addChord(p.melodic.chords, [57, 61, 64, 67], 16, 14, 0.6);
        addNote(p.melodic.lead, 74, 4, 4, 0.6);
        addNote(p.melodic.lead, 78, 20, 4, 0.6);
      },
    }),
  },

  // 6. West Coast / G-Funk Thai Swag
  {
    id: 'westcoast-thai-swag',
    nameThai: 'โยกเด้ง เวสต์โคสต์',
    nameEn: 'West Coast Thai Swag',
    tagThai: 'เท่ห์ เด้ง สแว็ก',
    descriptionThai: 'ซินธ์เสียงลื่นสูงสไตล์ G-Funk เบสเด้งหนึบ กลองโยกมันส์ๆ มีคาแรกเตอร์',
    inspirationNote: 'Inspired by P6ICK x P9D ("Poker" 97 BPM Dm) & Thai Swag / G-Funk 92–97 BPM bounce',
    accentTone: 'coral',
    project: buildPresetProject({
      id: 'westcoast-thai-swag',
      name: 'West Coast Thai Swag',
      bpm: 96,
      swing: 28,
      key: 2, // D Minor
      scale: 'minor',
      styleHint: 'west-coast',
      stepsCount: 32,
      fillStyle: 'west-coast-drop',
      drumPunch: 72,
      spaceWarmth: 38,
      synths: {
        bass: { engine: 'funk-bass', attack: 0.008, decay: 0.22, sustain: 0.62, release: 0.2, filterType: 'lowpass', cutoff: 760, resonance: 3.1, glide: 0.06, detune: 5, chorus: 0.2, octave: 0, transpose: 0 },
        chords: { engine: 'fm-rhodes', attack: 0.014, decay: 0.36, sustain: 0.48, release: 0.42, filterType: 'lowpass', cutoff: 3400, resonance: 0.9, glide: 0, detune: 6, chorus: 0.4, octave: 0, transpose: 0 },
        lead: { engine: 'gfunk-glide', attack: 0.018, decay: 0.28, sustain: 0.72, release: 0.28, filterType: 'lowpass', cutoff: 4200, resonance: 2.0, glide: 0.075, detune: 8, chorus: 0.35, octave: 0, transpose: 0 },
        fx: { engine: 'thai-pluck', attack: 0.005, decay: 0.24, sustain: 0.1, release: 0.4, filterType: 'lowpass', cutoff: 4400, resonance: 1.5, glide: 0, detune: 4, chorus: 0.25, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.84, eqLow: 1.5, eqHigh: 1 },
        bass: { volume: 0.8, eqLow: 2 },
        lead: { volume: 0.56, reverbSend: 0.34, delaySend: 0.26 },
        chords: { volume: 0.62, reverbSend: 0.28 },
      },
      masterFx: { tapeWarmth: 0.42, compressorThreshold: -15, compressorRatio: 4.5 },
      populateA: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.92], [10, 0.82]]);
        mirrorLaneTo32('clap', p, [[4, 0.86], [12, 0.88]]);
        mirrorLaneTo32('snare', p, [[4, 0.46], [12, 0.48]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.58], [2, 0.42], [4, 0.56], [6, 0.4], [8, 0.58], [10, 0.42], [12, 0.56], [14, 0.42]]);
        mirrorLaneTo32('openHat', p, [[14, 0.54]]);
        addChord(p.melodic.chords, [50, 53, 57, 60], 0, 7.5, 0.6); // Dm7
        addChord(p.melodic.chords, [46, 50, 53, 57], 8, 7.5, 0.58); // Bbmaj7
        addChord(p.melodic.chords, [50, 53, 57, 60], 16, 7.5, 0.6); // Dm7
        addChord(p.melodic.chords, [45, 48, 52, 55], 24, 7.5, 0.58); // Am7
        addNote(p.melodic.bass, 38, 0, 3, 0.88);
        addNote(p.melodic.bass, 38, 5, 2, 0.7);
        addNote(p.melodic.bass, 34, 8, 3, 0.86);
        addNote(p.melodic.bass, 41, 13, 2, 0.72);
        addNote(p.melodic.bass, 38, 16, 3, 0.88);
        addNote(p.melodic.bass, 45, 21, 2, 0.7);
        addNote(p.melodic.bass, 33, 24, 3, 0.84);
        addNote(p.melodic.bass, 36, 29, 2, 0.72);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.94], [7, 0.6], [10, 0.86]]);
        mirrorLaneTo32('clap', p, [[4, 0.9], [12, 0.92]]);
        mirrorLaneTo32('snare', p, [[4, 0.54], [12, 0.56]]);
        mirrorLaneTo32('rimshot', p, [[15, 0.56]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.62], [2, 0.44], [4, 0.58], [6, 0.42], [8, 0.62], [10, 0.44], [12, 0.58], [14, 0.44]]);
        mirrorLaneTo32('openHat', p, [[14, 0.6]]);
        setDrumStep(p.drums.crash, 0, 0.4);
        addChord(p.melodic.chords, [50, 53, 57, 60], 0, 7.5, 0.62);
        addChord(p.melodic.chords, [46, 50, 53, 57], 8, 7.5, 0.6);
        addChord(p.melodic.chords, [50, 53, 57, 60], 16, 7.5, 0.62);
        addChord(p.melodic.chords, [45, 48, 52, 55], 24, 7.5, 0.6);
        addNote(p.melodic.bass, 38, 0, 3, 0.9);
        addNote(p.melodic.bass, 38, 5, 2, 0.72);
        addNote(p.melodic.bass, 34, 8, 3, 0.88);
        addNote(p.melodic.bass, 41, 13, 2, 0.74);
        addNote(p.melodic.bass, 38, 16, 3, 0.9);
        addNote(p.melodic.bass, 45, 21, 2, 0.72);
        addNote(p.melodic.bass, 33, 24, 3, 0.86);
        addNote(p.melodic.bass, 36, 29, 2, 0.74);
        // Classic whining G-Funk glide lead line
        addNote(p.melodic.lead, 86, 0, 4, 0.72); // D6
        addNote(p.melodic.lead, 81, 4, 2, 0.68); // A5
        addNote(p.melodic.lead, 79, 6, 4, 0.7);  // G5
        addNote(p.melodic.lead, 77, 10, 3, 0.68); // F5
        addNote(p.melodic.lead, 74, 14, 2, 0.64); // D5
        addNote(p.melodic.lead, 77, 16, 3, 0.7);
        addNote(p.melodic.lead, 79, 19, 3, 0.72);
        addNote(p.melodic.lead, 81, 22, 4, 0.74);
        addNote(p.melodic.lead, 84, 26, 4, 0.72);
        addNote(p.melodic.lead, 81, 30, 2, 0.66);
        addNote(p.melodic.fx, 74, 4, 1.5, 0.5);
        addNote(p.melodic.fx, 77, 20, 1.5, 0.5);
      },
      populateC: (p) => {
        mirrorLaneTo32('rimshot', p, [[4, 0.64], [12, 0.64]]);
        mirrorLaneTo32('kick', p, [[0, 0.78]]);
        addChord(p.melodic.chords, [46, 50, 53, 57], 0, 15, 0.62);
        addChord(p.melodic.chords, [45, 48, 52, 55], 16, 15, 0.6);
        addNote(p.melodic.bass, 34, 0, 14, 0.8);
        addNote(p.melodic.bass, 33, 16, 14, 0.78);
        addNote(p.melodic.lead, 81, 2, 6, 0.66);
        addNote(p.melodic.lead, 79, 18, 6, 0.66);
      },
    }),
  },

  // 7. New Gen Thai Jerk Bounce
  {
    id: 'newgen-thai-jerk',
    nameThai: 'นิวเจน เด้งจัด',
    nameEn: 'New Gen Thai Jerk',
    tagThai: 'กระแทก สายแร็ป',
    descriptionThai: 'จังหวะกระโดดเร็วสไตล์ไทยนิวเจน เสียงไฮแฮทรัวเท่ๆ และเบสหนึบแน่น',
    inspirationNote: 'Inspired by P6ICK x SURIYA MQT ("STORY"), Vvutti ("TOP FLOOR" 172 BPM Em) & Nonstate ("Jaguar" 166 BPM)',
    accentTone: 'coral',
    project: buildPresetProject({
      id: 'newgen-thai-jerk',
      name: 'New Gen Thai Jerk',
      bpm: 170,
      swing: 6,
      key: 4, // E Minor
      scale: 'minor',
      styleHint: 'jerk',
      stepsCount: 32,
      fillStyle: 'roll',
      drumPunch: 78,
      spaceWarmth: 52,
      synths: {
        bass: { engine: 'smooth-sub', attack: 0.008, decay: 0.25, sustain: 0.78, release: 0.22, filterType: 'lowpass', cutoff: 620, resonance: 1.4, glide: 0.04, detune: 0, chorus: 0, octave: 0, transpose: 0 },
        chords: { engine: 'pluggnb-bell-pad', attack: 0.015, decay: 0.42, sustain: 0.48, release: 0.48, filterType: 'lowpass', cutoff: 4600, resonance: 1.0, glide: 0, detune: 11, chorus: 0.6, octave: 0, transpose: 0 },
        lead: { engine: 'thai-pluck', attack: 0.003, decay: 0.22, sustain: 0.12, release: 0.34, filterType: 'lowpass', cutoff: 5800, resonance: 1.5, glide: 0, detune: 6, chorus: 0.4, octave: 0, transpose: 0 },
        fx: { engine: 'gfunk-glide', attack: 0.02, decay: 0.3, sustain: 0.5, release: 0.4, filterType: 'lowpass', cutoff: 3400, resonance: 1.5, glide: 0.04, detune: 8, chorus: 0.5, octave: 1, transpose: 0 },
      },
      mixer: {
        drums: { volume: 0.84, eqLow: 1.5, eqHigh: 1.5 },
        bass: { volume: 0.82, eqLow: 2 },
        chords: { volume: 0.6, reverbSend: 0.42, delaySend: 0.24 },
        lead: { volume: 0.58, reverbSend: 0.42, delaySend: 0.32 },
      },
      masterFx: { compressorThreshold: -16, compressorRatio: 4.5, tapeWarmth: 0.38 },
      populateA: (p) => {
        // Signature fast Jerk clap + syncopated kick bounce
        mirrorLaneTo32('kick', p, [[0, 0.92], [6, 0.82], [10, 0.78]]);
        mirrorLaneTo32('clap', p, [[4, 0.86], [12, 0.88]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.58], [2, 0.42], [4, 0.52], [6, 0.44, 2], [8, 0.58], [10, 0.42], [12, 0.52], [14, 0.48, 3]]);
        addChord(p.melodic.chords, [52, 55, 59, 62], 0, 7.5, 0.58); // Em7
        addChord(p.melodic.chords, [48, 52, 55, 59], 8, 7.5, 0.56); // Cmaj7
        addChord(p.melodic.chords, [50, 54, 57, 62], 16, 7.5, 0.56); // D
        addChord(p.melodic.chords, [47, 50, 54, 57], 24, 7.5, 0.54); // Bm7
        addNote(p.melodic.bass, 40, 0, 5, 0.88);
        addNote(p.melodic.bass, 36, 8, 5, 0.86);
        addNote(p.melodic.bass, 38, 16, 5, 0.86);
        addNote(p.melodic.bass, 35, 24, 5, 0.84);
      },
      populateB: (p) => {
        mirrorLaneTo32('kick', p, [[0, 0.96], [6, 0.86], [10, 0.82]]);
        mirrorLaneTo32('clap', p, [[4, 0.92], [12, 0.94]]);
        mirrorLaneTo32('rimshot', p, [[14, 0.62]]);
        mirrorLaneTo32('closedHat', p, [[0, 0.64], [2, 0.44], [4, 0.58], [6, 0.48, 2], [8, 0.64], [10, 0.44], [12, 0.58], [14, 0.52, 4]]);
        mirrorLaneTo32('openHat', p, [[10, 0.52]]);
        setDrumStep(p.drums.crash, 0, 0.36);
        addChord(p.melodic.chords, [52, 55, 59, 62], 0, 7.5, 0.6);
        addChord(p.melodic.chords, [48, 52, 55, 59], 8, 7.5, 0.58);
        addChord(p.melodic.chords, [50, 54, 57, 62], 16, 7.5, 0.58);
        addChord(p.melodic.chords, [47, 50, 54, 57], 24, 7.5, 0.56);
        addNote(p.melodic.bass, 40, 0, 3, 0.9);
        addNote(p.melodic.bass, 40, 6, 2, 0.78);
        addNote(p.melodic.bass, 36, 8, 3, 0.88);
        addNote(p.melodic.bass, 36, 14, 2, 0.76);
        addNote(p.melodic.bass, 38, 16, 3, 0.88);
        addNote(p.melodic.bass, 38, 22, 2, 0.76);
        addNote(p.melodic.bass, 35, 24, 3, 0.86);
        addNote(p.melodic.bass, 42, 30, 2, 0.76);
        // Glassy pluck hook
        addNote(p.melodic.lead, 76, 0, 1.5, 0.76);
        addNote(p.melodic.lead, 79, 2, 1.5, 0.68);
        addNote(p.melodic.lead, 74, 4, 2, 0.74);
        addNote(p.melodic.lead, 71, 6, 2, 0.68);
        addNote(p.melodic.lead, 72, 8, 1.5, 0.72);
        addNote(p.melodic.lead, 76, 10, 1.5, 0.66);
        addNote(p.melodic.lead, 79, 12, 2.5, 0.76);
        addNote(p.melodic.lead, 78, 16, 2, 0.74);
        addNote(p.melodic.lead, 74, 20, 2, 0.68);
        addNote(p.melodic.lead, 71, 24, 2, 0.72);
        addNote(p.melodic.lead, 74, 28, 3, 0.68);
        addNote(p.melodic.fx, 76, 0, 4, 0.42);
        addNote(p.melodic.fx, 79, 16, 4, 0.42);
      },
      populateC: (p) => {
        mirrorLaneTo32('clap', p, [[4, 0.54], [12, 0.54]]);
        addChord(p.melodic.chords, [48, 52, 55, 59], 0, 15, 0.6);
        addChord(p.melodic.chords, [50, 54, 57, 62], 16, 15, 0.58);
        addNote(p.melodic.fx, 76, 2, 6, 0.48);
        addNote(p.melodic.fx, 74, 18, 6, 0.48);
      },
    }),
  },
];

export function getPresetById(id: string): StudioPreset {
  return STUDIO_PRESETS.find((p) => p.id === id) ?? STUDIO_PRESETS[0];
}
