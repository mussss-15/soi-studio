import type { PlaybackMode, StudioProject } from '../types/studio';
import { DRUM_LANES, MELODIC_TRACKS } from '../types/studio';

const PPQ = 480;
const TICKS_PER_STEP = PPQ / 4; // 16th note = 120 ticks

function writeVLQ(value: number): number[] {
  let v = Math.max(0, Math.floor(value));
  const bytes: number[] = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    bytes.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return bytes;
}

function uint32BE(n: number): number[] {
  return [(n >>> 24) & 0xff, (n >>> 16) & 0xff, (n >>> 8) & 0xff, n & 0xff];
}

function uint16BE(n: number): number[] {
  return [(n >>> 8) & 0xff, n & 0xff];
}

function encodeTrackChunk(events: number[]): number[] {
  // Append End of Track meta event
  const body = [...events, 0x00, 0xff, 0x2f, 0x00];
  return [0x4d, 0x54, 0x72, 0x6b, ...uint32BE(body.length), ...body];
}

function textMeta(type: number, text: string): number[] {
  const bytes = Array.from(new TextEncoder().encode(text));
  return [0x00, 0xff, type, ...writeVLQ(bytes.length), ...bytes];
}

interface RawMidiEvent {
  tick: number;
  data: number[];
}

function eventsToBytes(raw: RawMidiEvent[]): number[] {
  const sorted = [...raw].sort((a, b) => a.tick - b.tick || a.data[0] - b.data[0]);
  const out: number[] = [];
  let prev = 0;
  for (const ev of sorted) {
    const delta = Math.max(0, Math.round(ev.tick - prev));
    out.push(...writeVLQ(delta), ...ev.data);
    prev = Math.round(ev.tick);
  }
  return out;
}

/**
 * Encodes the current pattern or full song arrangement as a Standard MIDI File (Format 1).
 */
export function encodeMidi(project: StudioProject, mode: PlaybackMode = 'pattern'): Uint8Array {
  const tracks: number[][] = [];

  // Track 0: Tempo & Time Signature meta track
  const microsPerBeat = Math.round(60_000_000 / Math.max(40, project.bpm));
  const metaTrack: number[] = [
    ...textMeta(0x03, project.name || 'SOI Studio'),
    0x00,
    0xff,
    0x51,
    0x03,
    (microsPerBeat >>> 16) & 0xff,
    (microsPerBeat >>> 8) & 0xff,
    microsPerBeat & 0xff,
    0x00,
    0xff,
    0x58,
    0x04,
    0x04,
    0x02,
    0x18,
    0x08, // 4/4
  ];
  tracks.push(encodeTrackChunk(metaTrack));

  // Build list of pattern slices to emit
  const slices: Array<{ startStep: number; slot: keyof StudioProject['patterns']; length: number; muted: string[] }> = [];
  if (mode === 'song' && project.arrangement.length > 0) {
    let cursor = 0;
    for (const blk of project.arrangement) {
      slices.push({
        startStep: cursor,
        slot: blk.patternSlot,
        length: blk.bars * 16,
        muted: blk.mutedChannels ?? [],
      });
      cursor += blk.bars * 16;
    }
  } else {
    const pat = project.patterns[project.activePatternSlot];
    slices.push({
      startStep: 0,
      slot: project.activePatternSlot,
      length: pat.stepsCount,
      muted: [],
    });
  }

  // Drum track (GM Channel 10 -> index 9)
  const drumEvents: RawMidiEvent[] = [];
  for (const slice of slices) {
    if (slice.muted.includes('drums')) continue;
    const pat = project.patterns[slice.slot];
    for (let s = 0; s < slice.length; s++) {
      const pStep = s % pat.stepsCount;
      for (const lane of DRUM_LANES) {
        const cell = pat.drums[lane.id][pStep];
        if (!cell?.active) continue;
        const vel = Math.max(1, Math.min(127, Math.round(cell.velocity * 127)));
        const count = Math.max(1, cell.ratchet);
        const subTicks = TICKS_PER_STEP / count;
        for (let r = 0; r < count; r++) {
          const tickOn = (slice.startStep + s) * TICKS_PER_STEP + Math.round(r * subTicks);
          const tickOff = tickOn + Math.max(16, Math.round(subTicks * 0.6));
          drumEvents.push({ tick: tickOn, data: [0x99, lane.gmNote, vel] });
          drumEvents.push({ tick: tickOff, data: [0x89, lane.gmNote, 0] });
        }
      }
    }
  }
  tracks.push(encodeTrackChunk([...textMeta(0x03, 'Drums'), ...eventsToBytes(drumEvents)]));

  // Melodic tracks
  for (const track of MELODIC_TRACKS) {
    const ch = track.midiChannel; // 1..4
    const evs: RawMidiEvent[] = [];
    for (const slice of slices) {
      if (slice.muted.includes(track.id)) continue;
      const pat = project.patterns[slice.slot];
      const loops = Math.ceil(slice.length / pat.stepsCount);
      for (let lp = 0; lp < loops; lp++) {
        for (const n of pat.melodic[track.id]) {
          const relStep = lp * pat.stepsCount + n.startStep;
          if (relStep >= slice.length) continue;
          const noteNum = Math.max(
            0,
            Math.min(127, n.pitch + project.synths[track.id].octave * 12 + project.synths[track.id].transpose)
          );
          const vel = Math.max(1, Math.min(127, Math.round(n.velocity * 127)));
          const tickOn = (slice.startStep + relStep) * TICKS_PER_STEP;
          const tickOff = tickOn + Math.max(30, Math.round(n.durationSteps * TICKS_PER_STEP));
          evs.push({ tick: tickOn, data: [0x90 | ch, noteNum, vel] });
          evs.push({ tick: tickOff, data: [0x80 | ch, noteNum, 0] });
        }
      }
    }
    tracks.push(encodeTrackChunk([...textMeta(0x03, track.label), ...eventsToBytes(evs)]));
  }

  // MThd header (Format 1)
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    ...uint32BE(6),
    ...uint16BE(1), // format 1
    ...uint16BE(tracks.length),
    ...uint16BE(PPQ),
  ];

  const flat = [...header, ...tracks.flat()];
  return new Uint8Array(flat);
}
