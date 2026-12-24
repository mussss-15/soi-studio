import { create } from 'zustand';
import type {
  AppMode,
  ArrangementBlock,
  ChannelMix,
  CustomSampleMeta,
  DrumLaneId,
  DrumStep,
  FillStyle,
  MasterFx,
  MelodicTrackId,
  MidiNote,
  MixerChannelId,
  PatternSlotId,
  PlaybackMode,
  ScaleId,
  SectionType,
  StepCount,
  StudioProject,
  SynthParams,
} from '../types/studio';
import {
  cloneProject,
  createEmptyDrumLane,
  makeId,
  MIXER_CHANNELS,
} from '../types/studio';
import { getPresetById, STUDIO_PRESETS } from '../presets/presets';
import {
  buildFillPattern,
  randomizeChordsAndBass,
  randomizeDrums,
  randomizeMelody,
} from '../theory/generator';

const STORAGE_KEY = 'soi-studio-project-v1';
const MAX_HISTORY = 40;

export interface ToastNotice {
  id: number;
  message: string;
  tone: 'info' | 'success' | 'warn';
}

export interface StudioState {
  mode: AppMode;
  project: StudioProject;
  isPlaying: boolean;
  currentStep: number;
  currentBlockIndex: number;
  selectedMelodicTrack: MelodicTrackId;
  selectedDrumLane: DrumLaneId;
  selectedStepIndex: number;
  pendingFillStyle: FillStyle | null;
  exportModalOpen: boolean;
  customSamples: Partial<Record<DrumLaneId | MelodicTrackId, CustomSampleMeta>>;
  historyPast: StudioProject[];
  historyFuture: StudioProject[];
  toast: ToastNotice | null;

  // UI & Transport
  setMode: (mode: AppMode) => void;
  setPlaying: (playing: boolean) => void;
  setPlayhead: (step: number, blockIndex?: number) => void;
  setExportModalOpen: (open: boolean) => void;
  setSelectedMelodicTrack: (track: MelodicTrackId) => void;
  setSelectedDrumLane: (lane: DrumLaneId) => void;
  setSelectedStepIndex: (step: number) => void;
  triggerFill: (style?: FillStyle) => void;
  consumePendingFill: () => FillStyle | null;
  showToast: (message: string, tone?: 'info' | 'success' | 'warn') => void;
  clearToast: () => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;

  // Presets & Project management
  applyPreset: (presetId: string) => void;
  setProjectName: (name: string) => void;
  setBpm: (bpm: number) => void;
  setSwing: (swing: number) => void;
  setKeyAndScale: (key: number, scale: ScaleId) => void;
  setPlaybackMode: (mode: PlaybackMode) => void;
  setActivePatternSlot: (slot: PatternSlotId) => void;
  setStepsCount: (count: StepCount) => void;
  copyPatternToSlot: (targetSlot: PatternSlotId) => void;

  // Easy Mode Macros (real-time synced with Pro Mode!)
  setDrumPunch: (value: number) => void;
  setSpaceWarmth: (value: number) => void;
  smartRemix: (target: 'melody' | 'drums' | 'chords') => void;

  // Drum Sequencer
  toggleDrumStep: (lane: DrumLaneId, step: number) => void;
  updateDrumStep: (lane: DrumLaneId, step: number, patch: Partial<DrumStep>) => void;
  clearDrumLane: (lane: DrumLaneId) => void;

  // Piano Roll
  addMidiNote: (track: MelodicTrackId, note: Omit<MidiNote, 'id'>) => void;
  addMidiNotesBatch: (track: MelodicTrackId, notes: Array<Omit<MidiNote, 'id'>>) => void;
  updateMidiNote: (track: MelodicTrackId, noteId: string, patch: Partial<MidiNote>) => void;
  removeMidiNote: (track: MelodicTrackId, noteId: string) => void;
  clearMelodicTrack: (track: MelodicTrackId) => void;

  // Synth Rack
  updateSynth: (track: MelodicTrackId, patch: Partial<SynthParams>) => void;
  setCustomSampleMeta: (target: DrumLaneId | MelodicTrackId, meta: CustomSampleMeta | null) => void;

  // Mixer & Master FX
  updateChannelMix: (channel: MixerChannelId, patch: Partial<ChannelMix>) => void;
  toggleChannelMute: (channel: MixerChannelId) => void;
  toggleChannelSolo: (channel: MixerChannelId) => void;
  updateMasterFx: (patch: Partial<MasterFx>) => void;

  // Arrangement Timeline
  addArrangementBlock: (section: SectionType, patternSlot: PatternSlotId, bars?: number) => void;
  updateArrangementBlock: (blockId: string, patch: Partial<ArrangementBlock>) => void;
  removeArrangementBlock: (blockId: string) => void;
  setLoopMarkers: (startBlock: number, endBlock: number) => void;

  // Persistence
  saveToLocalStorage: () => boolean;
  loadFromLocalStorage: () => boolean;
  exportProjectJson: () => string;
  importProjectJson: (jsonStr: string) => boolean;
}

function pushHistory(state: StudioState): { historyPast: StudioProject[]; historyFuture: StudioProject[] } {
  const nextPast = [...state.historyPast, cloneProject(state.project)];
  if (nextPast.length > MAX_HISTORY) nextPast.shift();
  return { historyPast: nextPast, historyFuture: [] };
}

function resizeDrumLane(lane: DrumStep[], nextLen: StepCount): DrumStep[] {
  if (lane.length === nextLen) return lane;
  if (lane.length > nextLen) return lane.slice(0, nextLen);
  const res = createEmptyDrumLane(nextLen);
  for (let i = 0; i < nextLen; i++) {
    res[i] = { ...lane[i % lane.length] };
  }
  return res;
}

function isValidProject(obj: unknown): obj is StudioProject {
  if (!obj || typeof obj !== 'object') return false;
  const p = obj as Partial<StudioProject>;
  return (
    p.version === 1 &&
    typeof p.bpm === 'number' &&
    p.bpm >= 40 &&
    p.bpm <= 240 &&
    typeof p.key === 'number' &&
    !!p.patterns &&
    !!p.patterns.A &&
    !!p.synths &&
    !!p.mixer &&
    !!p.masterFx &&
    Array.isArray(p.arrangement)
  );
}

const initialPreset = STUDIO_PRESETS[0];

export const useStudioStore = create<StudioState>((set, get) => ({
  mode: 'easy',
  project: cloneProject(initialPreset.project),
  isPlaying: false,
  currentStep: 0,
  currentBlockIndex: 0,
  selectedMelodicTrack: 'lead',
  selectedDrumLane: 'kick',
  selectedStepIndex: 0,
  pendingFillStyle: null,
  exportModalOpen: false,
  customSamples: {},
  historyPast: [],
  historyFuture: [],
  toast: null,

  setMode: (mode) => set({ mode }),
  setPlaying: (isPlaying) => set({ isPlaying, ...(isPlaying ? {} : { currentStep: 0, currentBlockIndex: 0 }) }),
  setPlayhead: (currentStep, blockIndex) =>
    set((s) => ({
      currentStep,
      currentBlockIndex: blockIndex ?? s.currentBlockIndex,
    })),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
  setSelectedMelodicTrack: (selectedMelodicTrack) => set({ selectedMelodicTrack }),
  setSelectedDrumLane: (selectedDrumLane) => set({ selectedDrumLane }),
  setSelectedStepIndex: (selectedStepIndex) => set({ selectedStepIndex }),

  triggerFill: (style = 'roll') => set({ pendingFillStyle: style }),
  consumePendingFill: () => {
    const f = get().pendingFillStyle;
    if (f) set({ pendingFillStyle: null });
    return f;
  },

  showToast: (message, tone = 'info') =>
    set({ toast: { id: Date.now() + Math.floor(Math.random() * 1000), message, tone } }),
  clearToast: () => set({ toast: null }),

  undo: () =>
    set((state) => {
      if (state.historyPast.length === 0) return state;
      const previous = state.historyPast[state.historyPast.length - 1];
      return {
        project: cloneProject(previous),
        historyPast: state.historyPast.slice(0, -1),
        historyFuture: [cloneProject(state.project), ...state.historyFuture.slice(0, MAX_HISTORY - 1)],
      };
    }),

  redo: () =>
    set((state) => {
      if (state.historyFuture.length === 0) return state;
      const next = state.historyFuture[0];
      return {
        project: cloneProject(next),
        historyPast: [...state.historyPast, cloneProject(state.project)],
        historyFuture: state.historyFuture.slice(1),
      };
    }),

  applyPreset: (presetId) =>
    set((state) => {
      const preset = getPresetById(presetId);
      return {
        ...pushHistory(state),
        project: cloneProject(preset.project),
        currentStep: 0,
        currentBlockIndex: 0,
        selectedStepIndex: 0,
      };
    }),

  setProjectName: (name) =>
    set((state) => ({
      project: { ...state.project, name },
    })),

  setBpm: (bpm) =>
    set((state) => ({
      project: { ...state.project, bpm: Math.round(Math.max(60, Math.min(200, bpm))) },
    })),

  setSwing: (swing) =>
    set((state) => ({
      project: { ...state.project, swing: Math.round(Math.max(0, Math.min(60, swing))) },
    })),

  setKeyAndScale: (key, scale) =>
    set((state) => ({
      ...pushHistory(state),
      project: { ...state.project, key: ((key % 12) + 12) % 12, scale },
    })),

  setPlaybackMode: (playbackMode) =>
    set((state) => ({
      project: { ...state.project, playbackMode },
      currentBlockIndex: 0,
    })),

  setActivePatternSlot: (activePatternSlot) =>
    set((state) => ({
      project: { ...state.project, activePatternSlot },
      selectedStepIndex: 0,
    })),

  setStepsCount: (stepsCount) =>
    set((state) => {
      const p = cloneProject(state.project);
      const slot = p.patterns[p.activePatternSlot];
      slot.stepsCount = stepsCount;
      (Object.keys(slot.drums) as DrumLaneId[]).forEach((lane) => {
        slot.drums[lane] = resizeDrumLane(slot.drums[lane], stepsCount);
      });
      (Object.keys(slot.melodic) as MelodicTrackId[]).forEach((track) => {
        slot.melodic[track] = slot.melodic[track].filter((n) => n.startStep < stepsCount);
      });
      return { ...pushHistory(state), project: p, selectedStepIndex: 0 };
    }),

  copyPatternToSlot: (targetSlot) =>
    set((state) => {
      const p = cloneProject(state.project);
      const src = p.patterns[p.activePatternSlot];
      p.patterns[targetSlot] = JSON.parse(JSON.stringify(src));
      return { ...pushHistory(state), project: p };
    }),

  // Real-time synced Easy <-> Pro Macro: Drum Punch ("ความหนักของกลอง")
  setDrumPunch: (value) =>
    set((state) => {
      const v = Math.round(Math.max(0, Math.min(100, value)));
      const norm = v / 100;
      const p = cloneProject(state.project);
      p.easyMacros.drumPunch = v;
      // Smoothly translate into real Pro Mode mixer parameters (drum level, EQ high warmth, bass weight)
      p.mixer.drums.volume = Number((0.42 + norm * 0.46).toFixed(2));
      p.mixer.drums.eqLow = Number((-4 + norm * 6.5).toFixed(1));
      p.mixer.drums.eqHigh = Number((-5 + norm * 7).toFixed(1));
      p.mixer.bass.eqLow = Number((-1.5 + norm * 4.5).toFixed(1));
      return { project: p };
    }),

  // Real-time synced Easy <-> Pro Macro: Space & Warmth ("ความฟุ้ง / ความละมุน")
  setSpaceWarmth: (value) =>
    set((state) => {
      const v = Math.round(Math.max(0, Math.min(100, value)));
      const norm = v / 100;
      const p = cloneProject(state.project);
      p.easyMacros.spaceWarmth = v;
      p.mixer.chords.reverbSend = Number((0.12 + norm * 0.62).toFixed(2));
      p.mixer.chords.delaySend = Number((0.04 + norm * 0.34).toFixed(2));
      p.mixer.lead.reverbSend = Number((0.14 + norm * 0.66).toFixed(2));
      p.mixer.lead.delaySend = Number((0.08 + norm * 0.44).toFixed(2));
      p.mixer.fx.reverbSend = Number((0.2 + norm * 0.68).toFixed(2));
      p.mixer.fx.delaySend = Number((0.1 + norm * 0.46).toFixed(2));
      p.mixer.drums.reverbSend = Number((0.04 + norm * 0.24).toFixed(2));
      p.masterFx.tapeWarmth = Number((0.12 + norm * 0.58).toFixed(2));
      p.masterFx.reverbDecay = Number((0.9 + norm * 2.8).toFixed(2));
      return { project: p };
    }),

  smartRemix: (target) =>
    set((state) => {
      const p = cloneProject(state.project);
      const slot = p.patterns[p.activePatternSlot];
      if (target === 'melody') {
        slot.melodic.lead = randomizeMelody(p.key, p.scale, slot.stepsCount, p.styleHint);
      } else if (target === 'chords') {
        const res = randomizeChordsAndBass(p.key, p.scale, slot.stepsCount, p.styleHint);
        slot.melodic.chords = res.chords;
        slot.melodic.bass = res.bass;
      } else {
        slot.drums = randomizeDrums(slot.stepsCount, p.styleHint, p.easyMacros.drumPunch);
        p.patterns.Fill.drums = buildFillPattern(
          p.patterns.Fill.stepsCount,
          p.styleHint === 'west-coast' ? 'west-coast-drop' : p.styleHint === 'midnight' ? 'cut-drop' : 'roll'
        );
      }
      return { ...pushHistory(state), project: p };
    }),

  toggleDrumStep: (lane, step) =>
    set((state) => {
      const p = cloneProject(state.project);
      const cell = p.patterns[p.activePatternSlot].drums[lane][step];
      if (!cell) return state;
      cell.active = !cell.active;
      if (cell.active && cell.velocity < 0.2) cell.velocity = 0.78;
      return { ...pushHistory(state), project: p, selectedDrumLane: lane, selectedStepIndex: step };
    }),

  updateDrumStep: (lane, step, patch) =>
    set((state) => {
      const p = cloneProject(state.project);
      const cell = p.patterns[p.activePatternSlot].drums[lane][step];
      if (!cell) return state;
      p.patterns[p.activePatternSlot].drums[lane][step] = { ...cell, ...patch };
      return { project: p };
    }),

  clearDrumLane: (lane) =>
    set((state) => {
      const p = cloneProject(state.project);
      const slot = p.patterns[p.activePatternSlot];
      slot.drums[lane] = createEmptyDrumLane(slot.stepsCount);
      return { ...pushHistory(state), project: p };
    }),

  addMidiNote: (track, note) =>
    set((state) => {
      const p = cloneProject(state.project);
      const list = p.patterns[p.activePatternSlot].melodic[track];
      list.push({ ...note, id: makeId('mn') });
      return { ...pushHistory(state), project: p };
    }),

  addMidiNotesBatch: (track, notes) =>
    set((state) => {
      const p = cloneProject(state.project);
      const list = p.patterns[p.activePatternSlot].melodic[track];
      for (const n of notes) {
        list.push({ ...n, id: makeId('mn') });
      }
      return { ...pushHistory(state), project: p };
    }),

  updateMidiNote: (track, noteId, patch) =>
    set((state) => {
      const p = cloneProject(state.project);
      const list = p.patterns[p.activePatternSlot].melodic[track];
      const idx = list.findIndex((n) => n.id === noteId);
      if (idx === -1) return state;
      list[idx] = { ...list[idx], ...patch };
      return { project: p };
    }),

  removeMidiNote: (track, noteId) =>
    set((state) => {
      const p = cloneProject(state.project);
      p.patterns[p.activePatternSlot].melodic[track] = p.patterns[p.activePatternSlot].melodic[track].filter(
        (n) => n.id !== noteId
      );
      return { ...pushHistory(state), project: p };
    }),

  clearMelodicTrack: (track) =>
    set((state) => {
      const p = cloneProject(state.project);
      p.patterns[p.activePatternSlot].melodic[track] = [];
      return { ...pushHistory(state), project: p };
    }),

  updateSynth: (track, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        synths: {
          ...state.project.synths,
          [track]: { ...state.project.synths[track], ...patch },
        },
      },
    })),

  setCustomSampleMeta: (target, meta) =>
    set((state) => {
      const next = { ...state.customSamples };
      if (meta) next[target] = meta;
      else delete next[target];
      return { customSamples: next };
    }),

  updateChannelMix: (channel, patch) =>
    set((state) => ({
      project: {
        ...state.project,
        mixer: {
          ...state.project.mixer,
          [channel]: { ...state.project.mixer[channel], ...patch },
        },
      },
    })),

  toggleChannelMute: (channel) =>
    set((state) => ({
      project: {
        ...state.project,
        mixer: {
          ...state.project.mixer,
          [channel]: { ...state.project.mixer[channel], muted: !state.project.mixer[channel].muted },
        },
      },
    })),

  toggleChannelSolo: (channel) =>
    set((state) => ({
      project: {
        ...state.project,
        mixer: {
          ...state.project.mixer,
          [channel]: { ...state.project.mixer[channel], solo: !state.project.mixer[channel].solo },
        },
      },
    })),

  updateMasterFx: (patch) =>
    set((state) => ({
      project: {
        ...state.project,
        masterFx: { ...state.project.masterFx, ...patch },
      },
    })),

  addArrangementBlock: (section, patternSlot, bars = 4) =>
    set((state) => {
      const p = cloneProject(state.project);
      p.arrangement.push({
        id: makeId('blk'),
        section,
        patternSlot,
        bars,
        mutedChannels: section === 'Intro' || section === 'Outro' ? ['drums'] : [],
      });
      p.loopEndBlock = p.arrangement.length - 1;
      return { ...pushHistory(state), project: p };
    }),

  updateArrangementBlock: (blockId, patch) =>
    set((state) => {
      const p = cloneProject(state.project);
      const idx = p.arrangement.findIndex((b) => b.id === blockId);
      if (idx === -1) return state;
      p.arrangement[idx] = { ...p.arrangement[idx], ...patch };
      return { ...pushHistory(state), project: p };
    }),

  removeArrangementBlock: (blockId) =>
    set((state) => {
      if (state.project.arrangement.length <= 1) return state;
      const p = cloneProject(state.project);
      p.arrangement = p.arrangement.filter((b) => b.id !== blockId);
      p.loopStartBlock = Math.min(p.loopStartBlock, p.arrangement.length - 1);
      p.loopEndBlock = Math.min(Math.max(p.loopStartBlock, p.loopEndBlock), p.arrangement.length - 1);
      return { ...pushHistory(state), project: p };
    }),

  setLoopMarkers: (startBlock, endBlock) =>
    set((state) => {
      const max = Math.max(0, state.project.arrangement.length - 1);
      const start = Math.max(0, Math.min(max, startBlock));
      const end = Math.max(start, Math.min(max, endBlock));
      return { project: { ...state.project, loopStartBlock: start, loopEndBlock: end } };
    }),

  saveToLocalStorage: () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(get().project));
      return true;
    } catch {
      return false;
    }
  },

  loadFromLocalStorage: () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed: unknown = JSON.parse(raw);
      if (!isValidProject(parsed)) return false;
      set((s) => ({ ...pushHistory(s), project: parsed, currentStep: 0, currentBlockIndex: 0 }));
      return true;
    } catch {
      return false;
    }
  },

  exportProjectJson: () => JSON.stringify(get().project, null, 2),

  importProjectJson: (jsonStr) => {
    try {
      const parsed: unknown = JSON.parse(jsonStr);
      if (!isValidProject(parsed)) return false;
      // Ensure all mixer channels exist
      for (const ch of MIXER_CHANNELS) {
        if (!parsed.mixer[ch.id]) return false;
      }
      set((s) => ({ ...pushHistory(s), project: parsed, currentStep: 0, currentBlockIndex: 0 }));
      return true;
    } catch {
      return false;
    }
  },
}));
