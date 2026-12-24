export type AppMode = 'easy' | 'pro';
export type PlaybackMode = 'pattern' | 'song';
export type PatternSlotId = 'A' | 'B' | 'C' | 'Fill';
export type StepCount = 16 | 32 | 64;

export type DrumLaneId =
  | 'kick'
  | 'snare'
  | 'clap'
  | 'closedHat'
  | 'openHat'
  | 'rimshot'
  | 'shaker'
  | 'crash';

export type MelodicTrackId = 'bass' | 'chords' | 'lead' | 'fx';
export type MixerChannelId = 'drums' | MelodicTrackId;

export type SynthEngineType =
  | 'fm-rhodes'
  | 'pluggnb-bell-pad'
  | 'gfunk-glide'
  | 'thai-pluck'
  | 'smooth-sub'
  | 'funk-bass'
  | 'custom-sample';

export type ScaleId =
  | 'major'
  | 'minor'
  | 'pentatonicMinor'
  | 'pentatonicMajor'
  | 'dorian'
  | 'rnbSoul';

export type ChordQuality = 'Maj7' | 'Min7' | 'Min9' | 'Maj9' | 'Min11' | 'Dom7';

export type StyleHint =
  | 'rnb'
  | 'pluggnb'
  | 'midnight'
  | 'thai-chill'
  | 'disco-groove'
  | 'west-coast'
  | 'jerk';

export type FillStyle = 'roll' | 'snare-build' | 'west-coast-drop' | 'cut-drop';

export interface DrumStep {
  active: boolean;
  velocity: number; // 0..1
  ratchet: 1 | 2 | 3 | 4;
  probability: number; // 0..100
}

export interface MidiNote {
  id: string;
  pitch: number; // MIDI note 24..96
  startStep: number; // integer step offset (0..stepsCount-1)
  durationSteps: number; // >= 0.5
  velocity: number; // 0..1
}

export interface PatternData {
  stepsCount: StepCount;
  drums: Record<DrumLaneId, DrumStep[]>;
  melodic: Record<MelodicTrackId, MidiNote[]>;
}

export interface SynthParams {
  engine: SynthEngineType;
  attack: number; // seconds 0.002..1.5
  decay: number; // seconds 0.02..2.5
  sustain: number; // 0..1
  release: number; // seconds 0.02..3.0
  filterType: 'lowpass' | 'highpass';
  cutoff: number; // Hz 120..18000
  resonance: number; // Q 0.5..14
  glide: number; // seconds 0..0.25
  detune: number; // cents 0..35
  chorus: number; // 0..1
  octave: number; // -2..2
  transpose: number; // -12..12
}

export interface ChannelMix {
  volume: number; // 0..1
  pan: number; // -1..1
  muted: boolean;
  solo: boolean;
  eqLow: number; // dB -12..12
  eqMid: number; // dB -12..12
  eqHigh: number; // dB -12..12
  reverbSend: number; // 0..1
  delaySend: number; // 0..1
}

export interface MasterFx {
  volume: number; // 0..1
  compressorThreshold: number; // dB -24..0
  compressorRatio: number; // 1..20
  stereoWidth: number; // 0..1.5
  tapeWarmth: number; // 0..1
  reverbDecay: number; // seconds 0.4..4.5
  delayFeedback: number; // 0..0.75
  delayDivision: '1/8' | '3/16' | '1/4';
}

export type SectionType = 'Intro' | 'Verse' | 'Hook' | 'Bridge' | 'Outro';

export interface ArrangementBlock {
  id: string;
  section: SectionType;
  patternSlot: PatternSlotId;
  bars: number; // 1..8
  mutedChannels?: MixerChannelId[];
}

export interface EasyMacros {
  drumPunch: number; // 0..100 (0 = เบานุ่ม, 100 = ตึ้บแน่น)
  spaceWarmth: number; // 0..100 (0 = ชัดใส, 100 = ฟุ้งละมุน)
}

export interface CustomSampleMeta {
  fileName: string;
}

export interface StudioProject {
  version: 1;
  presetId: string;
  name: string;
  bpm: number; // 60..200
  swing: number; // 0..60 %
  key: number; // 0=C .. 11=B
  scale: ScaleId;
  styleHint: StyleHint;
  activePatternSlot: PatternSlotId;
  patterns: Record<PatternSlotId, PatternData>;
  synths: Record<MelodicTrackId, SynthParams>;
  mixer: Record<MixerChannelId, ChannelMix>;
  masterFx: MasterFx;
  easyMacros: EasyMacros;
  playbackMode: PlaybackMode;
  arrangement: ArrangementBlock[];
  loopStartBlock: number;
  loopEndBlock: number;
}

export interface StudioPreset {
  id: string;
  nameThai: string;
  nameEn: string;
  tagThai: string;
  descriptionThai: string;
  inspirationNote: string;
  accentTone: 'amber' | 'mint' | 'coral' | 'stone';
  project: StudioProject;
}

export const DRUM_LANES: { id: DrumLaneId; label: string; short: string; gmNote: number }[] = [
  { id: 'kick', label: 'Kick', short: 'KCK', gmNote: 36 },
  { id: 'snare', label: 'Snare', short: 'SNR', gmNote: 38 },
  { id: 'clap', label: 'Clap', short: 'CLP', gmNote: 39 },
  { id: 'closedHat', label: 'Closed Hat', short: 'CHH', gmNote: 42 },
  { id: 'openHat', label: 'Open Hat', short: 'OHH', gmNote: 46 },
  { id: 'rimshot', label: 'Rimshot', short: 'RIM', gmNote: 37 },
  { id: 'shaker', label: 'Shaker', short: 'SHK', gmNote: 70 },
  { id: 'crash', label: 'Crash / FX', short: 'CRS', gmNote: 49 },
];

export const MELODIC_TRACKS: { id: MelodicTrackId; label: string; labelThai: string; midiChannel: number }[] = [
  { id: 'bass', label: 'Bass', labelThai: 'เบส', midiChannel: 1 },
  { id: 'chords', label: 'Chords', labelThai: 'คอร์ด', midiChannel: 2 },
  { id: 'lead', label: 'Lead / Pluck', labelThai: 'ทำนอง', midiChannel: 3 },
  { id: 'fx', label: 'Bell / FX', labelThai: 'เสียงเสริม', midiChannel: 4 },
];

export const MIXER_CHANNELS: { id: MixerChannelId; label: string; labelThai: string }[] = [
  { id: 'drums', label: 'Drums', labelThai: 'กลอง' },
  { id: 'bass', label: 'Bass', labelThai: 'เบส' },
  { id: 'chords', label: 'Chords', labelThai: 'คอร์ด' },
  { id: 'lead', label: 'Lead', labelThai: 'ทำนอง' },
  { id: 'fx', label: 'FX / Bell', labelThai: 'เสียงเสริม' },
];

export const PATTERN_SLOTS: PatternSlotId[] = ['A', 'B', 'C', 'Fill'];

export const SYNTH_ENGINES: { id: SynthEngineType; label: string; hint: string }[] = [
  { id: 'fm-rhodes', label: 'FM Rhodes EP', hint: '2000s R&B / Warm Tines' },
  { id: 'pluggnb-bell-pad', label: 'Pluggnb Bell + Pad', hint: 'Dreamy SoundCloud shimmer' },
  { id: 'gfunk-glide', label: 'G-Funk Glide Lead', hint: 'West Coast whining mono synth' },
  { id: 'thai-pluck', label: 'Thai Pluck', hint: 'Khim / Phin resonant string' },
  { id: 'smooth-sub', label: 'Smooth Sub / 808', hint: 'Rounded pitch-envelope sub' },
  { id: 'funk-bass', label: 'Funk Synth Bass', hint: 'Rubbery low-pass West Coast bass' },
  { id: 'custom-sample', label: 'Custom Sample', hint: 'Uploaded .wav / .mp3' },
];

export function createEmptyDrumStep(): DrumStep {
  return { active: false, velocity: 0.8, ratchet: 1, probability: 100 };
}

export function createEmptyDrumLane(length: number): DrumStep[] {
  return Array.from({ length }, () => createEmptyDrumStep());
}

export function createEmptyPattern(stepsCount: StepCount = 32): PatternData {
  return {
    stepsCount,
    drums: {
      kick: createEmptyDrumLane(stepsCount),
      snare: createEmptyDrumLane(stepsCount),
      clap: createEmptyDrumLane(stepsCount),
      closedHat: createEmptyDrumLane(stepsCount),
      openHat: createEmptyDrumLane(stepsCount),
      rimshot: createEmptyDrumLane(stepsCount),
      shaker: createEmptyDrumLane(stepsCount),
      crash: createEmptyDrumLane(stepsCount),
    },
    melodic: {
      bass: [],
      chords: [],
      lead: [],
      fx: [],
    },
  };
}

export function makeId(prefix = 'n'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function cloneProject(p: StudioProject): StudioProject {
  return JSON.parse(JSON.stringify(p)) as StudioProject;
}
