import type {
  DrumLaneId,
  FillStyle,
  MelodicTrackId,
  MixerChannelId,
  PatternSlotId,
} from '../types/studio';
import { DRUM_LANES, MELODIC_TRACKS, MIXER_CHANNELS } from '../types/studio';
import { buildFillPattern } from '../theory/generator';
import { useStudioStore } from '../store/useStudioStore';
import { ProceduralDrumSynth } from './DrumSynth';
import { ProceduralMelodicSynth } from './MelodicSynth';
import { buildStudioMixerGraph, type StudioMixerGraph } from './EffectsChain';

export class StudioAudioEngine {
  private ctx: AudioContext | null = null;
  private graph: StudioMixerGraph | null = null;
  private drumSynth = new ProceduralDrumSynth();
  private melodicSynth = new ProceduralMelodicSynth();
  private customBuffers = new Map<DrumLaneId | MelodicTrackId, AudioBuffer>();

  private timerId: number | null = null;
  private isRunning = false;
  private nextNoteTime = 0;
  private absoluteStep = 0;
  private activeFillOverride: { style: FillStyle; remainingSteps: number; startAbsStep: number } | null = null;
  private peakBuffers = new Map<MixerChannelId, Uint8Array<ArrayBuffer>>();

  private readonly scheduleAheadTime = 0.12;
  private readonly lookaheadMs = 25;

  public async unlockAndInit(): Promise<AudioContext> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      const { project } = useStudioStore.getState();
      this.graph = buildStudioMixerGraph(
        this.ctx,
        project.mixer,
        project.masterFx,
        project.bpm,
        project.easyMacros.drumPunch,
        true
      );
    }

    // Strict iOS Safari / Android Chrome unlock on first user gesture
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    try {
      const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
      const src = this.ctx.createBufferSource();
      src.buffer = silent;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // already unlocked
    }

    return this.ctx;
  }

  public getCustomBuffers(): Map<DrumLaneId | MelodicTrackId, AudioBuffer> {
    return this.customBuffers;
  }

  public async loadCustomSample(target: DrumLaneId | MelodicTrackId, file: File): Promise<string> {
    const ctx = await this.unlockAndInit();
    const arrayBuf = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    this.customBuffers.set(target, decoded);
    useStudioStore.getState().setCustomSampleMeta(target, { fileName: file.name });
    return file.name;
  }

  public clearCustomSample(target: DrumLaneId | MelodicTrackId): void {
    this.customBuffers.delete(target);
    useStudioStore.getState().setCustomSampleMeta(target, null);
  }

  public syncMixer(blockMutedChannels?: MixerChannelId[]): void {
    if (!this.graph) return;
    const { project } = useStudioStore.getState();
    this.graph.updateMixerState(
      project.mixer,
      project.masterFx,
      project.bpm,
      project.easyMacros.drumPunch,
      blockMutedChannels
    );
  }

  public async start(): Promise<void> {
    const ctx = await this.unlockAndInit();
    if (this.isRunning) return;
    this.isRunning = true;
    this.absoluteStep = 0;
    this.activeFillOverride = null;
    this.melodicSynth.resetGlideMemory();
    this.nextNoteTime = ctx.currentTime + 0.04;
    useStudioStore.getState().setPlaying(true);

    this.timerId = window.setInterval(() => this.scheduler(), this.lookaheadMs);
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.activeFillOverride = null;
    useStudioStore.getState().setPlaying(false);
    if (this.ctx) {
      for (const t of MELODIC_TRACKS) {
        this.melodicSynth.stopLiveNote(this.ctx, t.id);
      }
    }
  }

  public async togglePlay(): Promise<void> {
    if (this.isRunning) this.stop();
    else await this.start();
  }

  private resolveSongStep(absStep: number): {
    slot: PatternSlotId;
    patternStep: number;
    blockIndex: number;
    mutedChannels: MixerChannelId[];
  } {
    const { project } = useStudioStore.getState();
    const blocks = project.arrangement;
    if (blocks.length === 0) {
      const pat = project.patterns[project.activePatternSlot];
      return {
        slot: project.activePatternSlot,
        patternStep: absStep % pat.stepsCount,
        blockIndex: 0,
        mutedChannels: [],
      };
    }

    const startIdx = Math.max(0, Math.min(blocks.length - 1, project.loopStartBlock));
    const endIdx = Math.max(startIdx, Math.min(blocks.length - 1, project.loopEndBlock));
    const loopBlocks = blocks.slice(startIdx, endIdx + 1);
    const totalSteps = loopBlocks.reduce((sum, b) => sum + b.bars * 16, 0);
    let cursor = absStep % Math.max(16, totalSteps);

    for (let i = 0; i < loopBlocks.length; i++) {
      const b = loopBlocks[i];
      const len = b.bars * 16;
      if (cursor < len) {
        const pat = project.patterns[b.patternSlot];
        return {
          slot: b.patternSlot,
          patternStep: cursor % pat.stepsCount,
          blockIndex: startIdx + i,
          mutedChannels: b.mutedChannels ?? [],
        };
      }
      cursor -= len;
    }

    const fallback = loopBlocks[0];
    return {
      slot: fallback.patternSlot,
      patternStep: 0,
      blockIndex: startIdx,
      mutedChannels: fallback.mutedChannels ?? [],
    };
  }

  private scheduler(): void {
    if (!this.ctx || !this.graph || !this.isRunning) return;

    // Protect against tab sleep / runaway time jump
    if (this.nextNoteTime < this.ctx.currentTime - 0.25) {
      this.nextNoteTime = this.ctx.currentTime + 0.04;
    }

    while (this.nextNoteTime < this.ctx.currentTime + this.scheduleAheadTime) {
      const state = useStudioStore.getState();
      const { project } = state;
      const stepDuration = 60 / Math.max(40, project.bpm) / 4; // 16th note
      const swingOffset =
        this.absoluteStep % 2 === 1 ? (project.swing / 100) * 0.33 * stepDuration : 0;
      const scheduledTime = this.nextNoteTime + swingOffset;

      // Check for live turnaround fill trigger ("กดรัวลูกส่ง!" / Fill Bank)
      const pendingFill = state.consumePendingFill();
      if (pendingFill) {
        this.activeFillOverride = {
          style: pendingFill,
          remainingSteps: 8,
          startAbsStep: this.absoluteStep,
        };
      }

      let slot: PatternSlotId = project.activePatternSlot;
      let patternStep = 0;
      let blockIndex = 0;
      let blockMuted: MixerChannelId[] = [];

      if (project.playbackMode === 'song') {
        const info = this.resolveSongStep(this.absoluteStep);
        slot = info.slot;
        patternStep = info.patternStep;
        blockIndex = info.blockIndex;
        blockMuted = info.mutedChannels;
      } else {
        const pat = project.patterns[slot];
        patternStep = this.absoluteStep % pat.stepsCount;
      }

      this.syncMixer(blockMuted);
      const pattern = project.patterns[slot];
      const punch = project.easyMacros.drumPunch;

      // Drums scheduling (with optional live fill overlay)
      const fillState = this.activeFillOverride;
      if (fillState) {
        const fillPat = buildFillPattern(16, fillState.style);
        const fStep = Math.max(0, Math.min(15, 16 - fillState.remainingSteps));
        for (const lane of DRUM_LANES) {
          const cell = fillPat[lane.id][fStep];
          if (cell?.active) {
            this.scheduleDrumHit(lane.id, scheduledTime, cell.velocity, cell.ratchet, stepDuration, punch);
          }
        }
        fillState.remainingSteps -= 1;
        if (fillState.remainingSteps <= 0) {
          this.activeFillOverride = null;
        }
      } else {
        for (const lane of DRUM_LANES) {
          const cell = pattern.drums[lane.id][patternStep];
          if (!cell || !cell.active) continue;
          // Probability check
          if (cell.probability < 100 && Math.random() * 100 > cell.probability) continue;
          // Easy Mode "ลดความตึกๆ": thin out soft non-downbeat kicks/snares when punch < 35
          if (
            punch < 35 &&
            (lane.id === 'kick' || lane.id === 'snare') &&
            patternStep % 8 !== 0 &&
            cell.velocity < 0.62
          ) {
            continue;
          }
          this.scheduleDrumHit(lane.id, scheduledTime, cell.velocity, cell.ratchet, stepDuration, punch);
        }
      }

      // Melodic tracks scheduling
      for (const track of MELODIC_TRACKS) {
        const notes = pattern.melodic[track.id];
        const synthParams = project.synths[track.id];
        const dest = this.graph.channels[track.id].input;
        const customBuf = this.customBuffers.get(track.id) ?? null;

        for (const note of notes) {
          if (note.startStep === patternStep) {
            this.melodicSynth.triggerNote(
              this.ctx,
              dest,
              track.id,
              note.pitch,
              scheduledTime,
              note.durationSteps * stepDuration,
              note.velocity,
              synthParams,
              customBuf
            );
          }
        }
      }

      // Sync UI playhead smoothly
      const uiDelayMs = Math.max(0, (scheduledTime - this.ctx.currentTime) * 1000);
      const capturedStep = patternStep;
      const capturedBlock = blockIndex;
      window.setTimeout(() => {
        if (this.isRunning) {
          useStudioStore.getState().setPlayhead(capturedStep, capturedBlock);
        }
      }, uiDelayMs);

      this.nextNoteTime += stepDuration;
      this.absoluteStep += 1;
    }
  }

  private scheduleDrumHit(
    lane: DrumLaneId,
    time: number,
    velocity: number,
    ratchet: 1 | 2 | 3 | 4,
    stepDuration: number,
    drumPunch: number
  ): void {
    if (!this.ctx || !this.graph) return;
    const dest = this.graph.channels.drums.input;
    const customBuf = this.customBuffers.get(lane) ?? null;
    const subCount = Math.max(1, ratchet);
    const subStep = stepDuration / subCount;
    for (let r = 0; r < subCount; r++) {
      const rampVel = subCount > 1 ? velocity * (0.72 + (r / Math.max(1, subCount - 1)) * 0.28) : velocity;
      this.drumSynth.trigger(this.ctx, dest, lane, time + r * subStep, rampVel, drumPunch, customBuf);
    }
  }

  // Audition helpers for Drum Pads, Piano Roll clicks & Touch Keyboard / Glide Pad
  public async auditionDrum(lane: DrumLaneId, velocity = 0.82): Promise<void> {
    const ctx = await this.unlockAndInit();
    if (!this.graph) return;
    const { project } = useStudioStore.getState();
    this.syncMixer();
    this.drumSynth.trigger(
      ctx,
      this.graph.channels.drums.input,
      lane,
      ctx.currentTime,
      velocity,
      project.easyMacros.drumPunch,
      this.customBuffers.get(lane) ?? null
    );
  }

  public async auditionNote(track: MelodicTrackId, midi: number, durationSec = 0.35): Promise<void> {
    const ctx = await this.unlockAndInit();
    if (!this.graph) return;
    const { project } = useStudioStore.getState();
    this.syncMixer();
    this.melodicSynth.triggerNote(
      ctx,
      this.graph.channels[track].input,
      `${track}_preview`,
      midi,
      ctx.currentTime,
      durationSec,
      0.78,
      project.synths[track],
      this.customBuffers.get(track) ?? null
    );
  }

  public async startLiveKey(track: MelodicTrackId, midi: number): Promise<void> {
    const ctx = await this.unlockAndInit();
    if (!this.graph) return;
    this.syncMixer();
    const { project } = useStudioStore.getState();
    this.melodicSynth.startLiveNote(
      ctx,
      this.graph.channels[track].input,
      track,
      midi,
      project.synths[track]
    );
  }

  public glideLiveKey(track: MelodicTrackId, midi: number, filterNorm?: number): void {
    if (!this.ctx) return;
    const { project } = useStudioStore.getState();
    this.melodicSynth.glideLiveNote(this.ctx, track, midi, project.synths[track], filterNorm);
  }

  public stopLiveKey(track: MelodicTrackId): void {
    if (!this.ctx) return;
    this.melodicSynth.stopLiveNote(this.ctx, track);
  }

  // Real-time Metering & Visualizer APIs
  public getTrackPeaks(): Record<MixerChannelId, number> {
    const peaks: Record<MixerChannelId, number> = {
      drums: 0,
      bass: 0,
      chords: 0,
      lead: 0,
      fx: 0,
    };
    if (!this.graph) return peaks;
    for (const c of MIXER_CHANNELS) {
      const an = this.graph.channels[c.id].analyser;
      if (!an) continue;
      let buf = this.peakBuffers.get(c.id);
      if (!buf || buf.length !== an.fftSize) {
        buf = new Uint8Array(new ArrayBuffer(an.fftSize));
        this.peakBuffers.set(c.id, buf);
      }
      an.getByteTimeDomainData(buf);
      let max = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = Math.abs(buf[i] - 128) / 128;
        if (v > max) max = v;
      }
      peaks[c.id] = Math.min(1, max * 1.4);
    }
    return peaks;
  }

  public getMasterAnalyser(): AnalyserNode | null {
    return this.graph?.masterAnalyser ?? null;
  }
}

export const audioEngine = new StudioAudioEngine();
