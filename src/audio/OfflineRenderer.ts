import type {
  DrumLaneId,
  MelodicTrackId,
  MixerChannelId,
  PlaybackMode,
  StudioProject,
} from '../types/studio';
import { DRUM_LANES, MELODIC_TRACKS, MIXER_CHANNELS } from '../types/studio';
import { buildStudioMixerGraph } from '../audio/EffectsChain';
import { ProceduralDrumSynth } from '../audio/DrumSynth';
import { ProceduralMelodicSynth } from '../audio/MelodicSynth';
import { applyFadeOut, encodeWav, wrapSeamlessLoop } from '../export/wavEncoder';
import { buildZip } from '../export/zipEncoder';

const SAMPLE_RATE = 44100;

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

async function renderOfflineChannels(
  project: StudioProject,
  mode: PlaybackMode,
  customBuffers: Map<DrumLaneId | MelodicTrackId, AudioBuffer>,
  tailSec: number,
  soloChannel: MixerChannelId | null
): Promise<{ channels: Float32Array[]; contentSamples: number; totalSamples: number }> {
  const stepDuration = 60 / Math.max(40, project.bpm) / 4;

  const slices: Array<{ startStep: number; length: number; slot: keyof StudioProject['patterns']; muted: MixerChannelId[] }> = [];
  let totalSteps = 0;

  if (mode === 'song' && project.arrangement.length > 0) {
    for (const blk of project.arrangement) {
      slices.push({
        startStep: totalSteps,
        length: blk.bars * 16,
        slot: blk.patternSlot,
        muted: blk.mutedChannels ?? [],
      });
      totalSteps += blk.bars * 16;
    }
  } else {
    const pat = project.patterns[project.activePatternSlot];
    slices.push({
      startStep: 0,
      length: pat.stepsCount,
      slot: project.activePatternSlot,
      muted: [],
    });
    totalSteps = pat.stepsCount;
  }

  const contentSec = totalSteps * stepDuration;
  const totalSec = contentSec + tailSec;
  const contentSamples = Math.floor(contentSec * SAMPLE_RATE);
  const totalSamples = Math.ceil(totalSec * SAMPLE_RATE);

  const offCtx = new OfflineAudioContext(2, totalSamples, SAMPLE_RATE);
  const graph = buildStudioMixerGraph(
    offCtx,
    project.mixer,
    project.masterFx,
    project.bpm,
    project.easyMacros.drumPunch,
    false
  );
  graph.updateMixerState(
    project.mixer,
    project.masterFx,
    project.bpm,
    project.easyMacros.drumPunch,
    [],
    soloChannel
  );

  const drumSynth = new ProceduralDrumSynth();
  const melodicSynth = new ProceduralMelodicSynth();
  const rand = seededRand(42069);
  const punch = project.easyMacros.drumPunch;
  const anyGlobalSolo = MIXER_CHANNELS.some((c) => project.mixer[c.id].solo);

  for (const slice of slices) {
    const pat = project.patterns[slice.slot];
    const loops = Math.ceil(slice.length / pat.stepsCount);

    const isChannelActive = (ch: MixerChannelId): boolean => {
      if (soloChannel !== null) return ch === soloChannel;
      if (slice.muted.includes(ch)) return false;
      return anyGlobalSolo ? project.mixer[ch].solo : !project.mixer[ch].muted;
    };

    // Drums
    if (isChannelActive('drums')) {
      for (let s = 0; s < slice.length; s++) {
        const pStep = s % pat.stepsCount;
        const absStep = slice.startStep + s;
        const swingOffset = absStep % 2 === 1 ? (project.swing / 100) * 0.33 * stepDuration : 0;
        const baseTime = absStep * stepDuration + swingOffset;

        for (const lane of DRUM_LANES) {
          const cell = pat.drums[lane.id][pStep];
          if (!cell?.active) continue;
          if (cell.probability < 100 && rand() * 100 > cell.probability) continue;
          if (
            punch < 35 &&
            (lane.id === 'kick' || lane.id === 'snare') &&
            pStep % 8 !== 0 &&
            cell.velocity < 0.62
          ) {
            continue;
          }
          const customBuf = customBuffers.get(lane.id) ?? null;
          const count = Math.max(1, cell.ratchet);
          const subDur = stepDuration / count;
          for (let r = 0; r < count; r++) {
            const vel = count > 1 ? cell.velocity * (0.72 + (r / Math.max(1, count - 1)) * 0.28) : cell.velocity;
            drumSynth.trigger(offCtx, graph.channels.drums.input, lane.id, baseTime + r * subDur, vel, punch, customBuf);
          }
        }
      }
    }

    // Melodic tracks
    for (const track of MELODIC_TRACKS) {
      if (!isChannelActive(track.id)) continue;
      const params = project.synths[track.id];
      const dest = graph.channels[track.id].input;
      const customBuf = customBuffers.get(track.id) ?? null;

      for (let lp = 0; lp < loops; lp++) {
        for (const n of pat.melodic[track.id]) {
          const relStep = lp * pat.stepsCount + n.startStep;
          if (relStep >= slice.length) continue;
          const absStep = slice.startStep + relStep;
          const swingOffset = absStep % 2 === 1 ? (project.swing / 100) * 0.33 * stepDuration : 0;
          const time = absStep * stepDuration + swingOffset;
          melodicSynth.triggerNote(
            offCtx,
            dest,
            track.id,
            n.pitch,
            time,
            n.durationSteps * stepDuration,
            n.velocity,
            params,
            customBuf
          );
        }
      }
    }
  }

  const rendered = await offCtx.startRendering();
  const left = new Float32Array(rendered.getChannelData(0));
  const right = new Float32Array(rendered.getChannelData(1));
  return { channels: [left, right], contentSamples, totalSamples };
}

export async function renderSeamlessLoopWav(
  project: StudioProject,
  customBuffers: Map<DrumLaneId | MelodicTrackId, AudioBuffer>,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  onProgress?.(18);
  const { channels, contentSamples } = await renderOfflineChannels(
    project,
    'pattern',
    customBuffers,
    2.8,
    null
  );
  onProgress?.(78);
  const wrapped = wrapSeamlessLoop(channels, contentSamples);
  onProgress?.(92);
  const wav = encodeWav(wrapped, SAMPLE_RATE);
  onProgress?.(100);
  return wav;
}

export async function renderFullSongWav(
  project: StudioProject,
  customBuffers: Map<DrumLaneId | MelodicTrackId, AudioBuffer>,
  onProgress?: (pct: number) => void
): Promise<Uint8Array> {
  onProgress?.(15);
  const { channels } = await renderOfflineChannels(project, 'song', customBuffers, 2.5, null);
  onProgress?.(80);
  const faded = applyFadeOut(channels, Math.floor(SAMPLE_RATE * 1.6));
  onProgress?.(94);
  const wav = encodeWav(faded, SAMPLE_RATE);
  onProgress?.(100);
  return wav;
}

export async function renderSingleStemWav(
  project: StudioProject,
  channel: MixerChannelId,
  mode: PlaybackMode,
  customBuffers: Map<DrumLaneId | MelodicTrackId, AudioBuffer>
): Promise<Uint8Array> {
  const { channels, contentSamples } = await renderOfflineChannels(
    project,
    mode,
    customBuffers,
    2.4,
    channel
  );
  const processed =
    mode === 'pattern'
      ? wrapSeamlessLoop(channels, contentSamples)
      : applyFadeOut(channels, Math.floor(SAMPLE_RATE * 1.4));
  return encodeWav(processed, SAMPLE_RATE);
}

export async function renderStemsZip(
  project: StudioProject,
  mode: PlaybackMode,
  customBuffers: Map<DrumLaneId | MelodicTrackId, AudioBuffer>,
  onProgress?: (pct: number, status?: string) => void
): Promise<Uint8Array> {
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  const slug = (project.presetId || 'soi-track').toLowerCase().replace(/[^a-z0-9-_]/g, '-');

  for (let i = 0; i < MIXER_CHANNELS.length; i++) {
    const ch = MIXER_CHANNELS[i];
    onProgress?.(Math.round((i / MIXER_CHANNELS.length) * 90), `Rendering ${ch.label} stem...`);
    const wav = await renderSingleStemWav(project, ch.id, mode, customBuffers);
    entries.push({ name: `${slug}-${ch.id}.wav`, data: wav });
  }

  onProgress?.(96, 'Packaging ZIP...');
  const zip = buildZip(entries);
  onProgress?.(100, 'Done');
  return zip;
}
