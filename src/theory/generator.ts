import type {
  DrumLaneId,
  DrumStep,
  FillStyle,
  MidiNote,
  ScaleId,
  StepCount,
  StyleHint,
} from '../types/studio';
import { createEmptyDrumLane, makeId } from '../types/studio';
import { buildDiatonicChord } from './chords';
import { getScaleNotesInRange, snapToScale } from './scales';

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length) % arr.length];
}

export function setDrumStep(
  lane: DrumStep[],
  step: number,
  velocity: number,
  ratchet: 1 | 2 | 3 | 4 = 1,
  probability = 100
): void {
  if (step < 0 || step >= lane.length) return;
  lane[step] = {
    active: true,
    velocity: Math.max(0.1, Math.min(1, velocity)),
    ratchet,
    probability,
  };
}

const PROGRESSIONS: Record<string, number[][]> = {
  rnb: [
    [1, 4, 0, 5],
    [5, 3, 1, 4],
    [0, 5, 1, 4],
    [3, 4, 2, 5],
  ],
  minor: [
    [0, 5, 2, 6],
    [0, 3, 5, 4],
    [5, 6, 0, 0],
    [0, 6, 5, 3],
  ],
  thai: [
    [0, 2, 3, 4],
    [0, 3, 2, 0],
    [0, 4, 3, 2],
  ],
};

export function randomizeChordsAndBass(
  rootKey: number,
  scale: ScaleId,
  stepsCount: StepCount,
  styleHint: StyleHint,
  rand: () => number = Math.random
): { chords: MidiNote[]; bass: MidiNote[] } {
  const pool =
    styleHint === 'thai-chill'
      ? PROGRESSIONS.thai
      : scale === 'minor' || scale === 'pentatonicMinor'
        ? PROGRESSIONS.minor
        : PROGRESSIONS.rnb;

  const degProg = pick(pool, rand);
  const bars = Math.max(1, stepsCount / 16);
  const stepsPerChord = bars === 1 ? 4 : bars === 2 ? 8 : 16;
  const chordCount = Math.floor(stepsCount / stepsPerChord);

  const chords: MidiNote[] = [];
  const bass: MidiNote[] = [];

  for (let i = 0; i < chordCount; i++) {
    const deg = degProg[i % degProg.length];
    const start = i * stepsPerChord;
    const isRich = scale !== 'pentatonicMinor' && scale !== 'pentatonicMajor';
    const extensions = isRich ? (rand() > 0.35 ? [0, 2, 4, 6, 8] : [0, 2, 4, 6]) : [0, 2, 3, 5];
    const { rootMidi, notes } = buildDiatonicChord(rootKey, scale, deg, 3, extensions);

    // Subtle syncopation for upbeat styles
    const chordStart =
      styleHint === 'disco-groove' && i % 2 === 1 && start + 2 < stepsCount ? start : start;
    const dur = Math.max(2, stepsPerChord - (styleHint === 'disco-groove' ? 2 : 0.25));

    for (const pitch of notes) {
      chords.push({
        id: makeId('ch'),
        pitch: snapToScale(pitch, rootKey, scale),
        startStep: chordStart,
        durationSteps: dur,
        velocity: 0.56 + rand() * 0.16,
      });
    }

    // Matching bass root (shifted down into bass register 33..52)
    let bassPitch = rootMidi - 12;
    while (bassPitch > 50) bassPitch -= 12;
    while (bassPitch < 33) bassPitch += 12;
    bassPitch = snapToScale(bassPitch, rootKey, scale);

    if (styleHint === 'jerk' || styleHint === 'west-coast') {
      bass.push({
        id: makeId('bs'),
        pitch: bassPitch,
        startStep: start,
        durationSteps: Math.min(3, stepsPerChord),
        velocity: 0.88,
      });
      if (stepsPerChord >= 8) {
        bass.push({
          id: makeId('bs'),
          pitch: bassPitch,
          startStep: start + 3,
          durationSteps: 2,
          velocity: 0.72,
        });
        bass.push({
          id: makeId('bs'),
          pitch: snapToScale(bassPitch + 7, rootKey, scale),
          startStep: start + 6,
          durationSteps: 2,
          velocity: 0.68,
        });
      }
    } else if (styleHint === 'disco-groove') {
      for (let off = 0; off < stepsPerChord; off += 4) {
        bass.push({
          id: makeId('bs'),
          pitch: off === 4 ? snapToScale(bassPitch + 12, rootKey, scale) : bassPitch,
          startStep: start + off,
          durationSteps: 2,
          velocity: off === 0 ? 0.86 : 0.7,
        });
      }
    } else {
      bass.push({
        id: makeId('bs'),
        pitch: bassPitch,
        startStep: start,
        durationSteps: Math.max(2, stepsPerChord - 1),
        velocity: 0.8,
      });
    }
  }

  return { chords, bass };
}

export function randomizeMelody(
  rootKey: number,
  scale: ScaleId,
  stepsCount: StepCount,
  styleHint: StyleHint,
  rand: () => number = Math.random
): MidiNote[] {
  const minMidi = styleHint === 'west-coast' ? 67 : 60;
  const maxMidi = styleHint === 'west-coast' ? 86 : 81;
  const palette = getScaleNotesInRange(rootKey, scale, minMidi, maxMidi);
  if (palette.length === 0) return [];

  const notes: MidiNote[] = [];
  const stepGrid = styleHint === 'thai-chill' || styleHint === 'jerk' ? 2 : 2;
  let currentIdx = Math.floor(palette.length * 0.45);
  const density =
    styleHint === 'midnight'
      ? 0.28
      : styleHint === 'pluggnb'
        ? 0.36
        : styleHint === 'thai-chill'
          ? 0.45
          : 0.42;

  // Build an 8- or 16-step motif and repeat with light variation for memorability
  const motifLen = Math.min(16, stepsCount);
  const motif: Array<{ offset: number; idx: number; dur: number; vel: number }> = [];

  for (let s = 0; s < motifLen; s += stepGrid) {
    if (rand() < density || s === 0) {
      const jump = pick([-2, -1, 0, 1, 2, 3], rand);
      currentIdx = Math.max(0, Math.min(palette.length - 1, currentIdx + jump));
      const dur = styleHint === 'west-coast' ? pick([2, 4, 6], rand) : pick([1, 2, 3, 4], rand);
      motif.push({
        offset: s,
        idx: currentIdx,
        dur,
        vel: 0.58 + rand() * 0.26,
      });
    }
  }

  const repeats = Math.floor(stepsCount / motifLen);
  for (let r = 0; r < repeats; r++) {
    for (const m of motif) {
      // Slight tasteful variation on second pass
      const vary = r % 2 === 1 && rand() < 0.25 ? (rand() > 0.5 ? 1 : -1) : 0;
      const idx = Math.max(0, Math.min(palette.length - 1, m.idx + vary));
      const startStep = r * motifLen + m.offset;
      if (startStep >= stepsCount) continue;
      notes.push({
        id: makeId('ld'),
        pitch: palette[idx],
        startStep,
        durationSteps: Math.min(m.dur, stepsCount - startStep),
        velocity: Math.min(0.95, m.vel),
      });
    }
  }

  return notes;
}

export function buildFillPattern(stepsCount: StepCount, fillStyle: FillStyle): Record<DrumLaneId, DrumStep[]> {
  const drums: Record<DrumLaneId, DrumStep[]> = {
    kick: createEmptyDrumLane(stepsCount),
    snare: createEmptyDrumLane(stepsCount),
    clap: createEmptyDrumLane(stepsCount),
    closedHat: createEmptyDrumLane(stepsCount),
    openHat: createEmptyDrumLane(stepsCount),
    rimshot: createEmptyDrumLane(stepsCount),
    shaker: createEmptyDrumLane(stepsCount),
    crash: createEmptyDrumLane(stepsCount),
  };

  const end = stepsCount;
  if (fillStyle === 'roll') {
    setDrumStep(drums.kick, Math.max(0, end - 8), 0.78);
    setDrumStep(drums.snare, Math.max(0, end - 6), 0.62);
    setDrumStep(drums.snare, Math.max(0, end - 4), 0.72, 2);
    setDrumStep(drums.snare, Math.max(0, end - 2), 0.85, 3);
    setDrumStep(drums.clap, Math.max(0, end - 1), 0.9, 2);
    setDrumStep(drums.closedHat, Math.max(0, end - 4), 0.65, 3);
    setDrumStep(drums.closedHat, Math.max(0, end - 2), 0.75, 4);
    setDrumStep(drums.openHat, Math.max(0, end - 8), 0.6);
  } else if (fillStyle === 'snare-build') {
    for (let i = Math.max(0, end - 12); i < end; i++) {
      const progress = (i - (end - 12)) / 12;
      const ratchet: 1 | 2 | 3 | 4 = i >= end - 2 ? 4 : i >= end - 4 ? 2 : 1;
      setDrumStep(drums.snare, i, 0.35 + progress * 0.6, ratchet);
    }
    setDrumStep(drums.kick, Math.max(0, end - 12), 0.7);
    setDrumStep(drums.kick, Math.max(0, end - 8), 0.8);
    setDrumStep(drums.kick, Math.max(0, end - 4), 0.9);
  } else if (fillStyle === 'west-coast-drop') {
    setDrumStep(drums.kick, Math.max(0, end - 8), 0.9);
    setDrumStep(drums.rimshot, Math.max(0, end - 6), 0.75);
    setDrumStep(drums.rimshot, Math.max(0, end - 5), 0.68);
    setDrumStep(drums.clap, Math.max(0, end - 4), 0.88);
    setDrumStep(drums.snare, Math.max(0, end - 2), 0.82, 2);
    setDrumStep(drums.openHat, Math.max(0, end - 1), 0.72);
  } else {
    // cut-drop: clean silence with crisp final pickup hit
    setDrumStep(drums.rimshot, Math.max(0, end - 3), 0.6);
    setDrumStep(drums.clap, Math.max(0, end - 2), 0.78);
    setDrumStep(drums.kick, Math.max(0, end - 1), 0.86);
  }

  return drums;
}

export function randomizeDrums(
  stepsCount: StepCount,
  styleHint: StyleHint,
  drumPunch = 50,
  rand: () => number = Math.random
): Record<DrumLaneId, DrumStep[]> {
  const drums: Record<DrumLaneId, DrumStep[]> = {
    kick: createEmptyDrumLane(stepsCount),
    snare: createEmptyDrumLane(stepsCount),
    clap: createEmptyDrumLane(stepsCount),
    closedHat: createEmptyDrumLane(stepsCount),
    openHat: createEmptyDrumLane(stepsCount),
    rimshot: createEmptyDrumLane(stepsCount),
    shaker: createEmptyDrumLane(stepsCount),
    crash: createEmptyDrumLane(stepsCount),
  };

  const bars = Math.max(1, Math.floor(stepsCount / 16));
  const softScale = drumPunch < 35 ? 0.72 : drumPunch > 70 ? 1.0 : 0.86;

  for (let b = 0; b < bars; b++) {
    const o = b * 16;

    if (styleHint === 'jerk') {
      setDrumStep(drums.kick, o + 0, 0.92 * softScale);
      setDrumStep(drums.kick, o + 6, 0.84 * softScale);
      if (rand() > 0.3) setDrumStep(drums.kick, o + 10, 0.8 * softScale);
      setDrumStep(drums.clap, o + 4, 0.86 * softScale);
      setDrumStep(drums.clap, o + 12, 0.9 * softScale);
      if (rand() > 0.4) setDrumStep(drums.rimshot, o + 14, 0.62 * softScale);
      for (let h = 0; h < 16; h += 2) {
        const rat: 1 | 2 | 3 = h === 14 && rand() > 0.4 ? 3 : h === 6 && rand() > 0.5 ? 2 : 1;
        setDrumStep(drums.closedHat, o + h, (h % 4 === 0 ? 0.62 : 0.42) * softScale, rat);
      }
      setDrumStep(drums.openHat, o + 10, 0.52 * softScale);
    } else if (styleHint === 'west-coast') {
      setDrumStep(drums.kick, o + 0, 0.94 * softScale);
      setDrumStep(drums.kick, o + 7, 0.65 * softScale);
      setDrumStep(drums.kick, o + 10, 0.86 * softScale);
      setDrumStep(drums.clap, o + 4, 0.88 * softScale);
      setDrumStep(drums.clap, o + 12, 0.9 * softScale);
      setDrumStep(drums.snare, o + 4, 0.55 * softScale);
      setDrumStep(drums.snare, o + 12, 0.55 * softScale);
      for (let h = 0; h < 16; h += 2) {
        setDrumStep(drums.closedHat, o + h, (h % 4 === 0 ? 0.64 : 0.45) * softScale);
      }
      setDrumStep(drums.openHat, o + 14, 0.58 * softScale);
      setDrumStep(drums.rimshot, o + 15, 0.52 * softScale);
    } else if (styleHint === 'disco-groove') {
      for (let k = 0; k < 16; k += 4) setDrumStep(drums.kick, o + k, 0.8 * softScale);
      setDrumStep(drums.clap, o + 4, 0.72 * softScale);
      setDrumStep(drums.clap, o + 12, 0.72 * softScale);
      for (let h = 2; h < 16; h += 4) setDrumStep(drums.openHat, o + h, 0.48 * softScale);
      for (let s = 0; s < 16; s += 2) setDrumStep(drums.shaker, o + s, (s % 4 === 0 ? 0.44 : 0.28) * softScale);
    } else if (styleHint === 'pluggnb') {
      // Sparse dreamy half-time pocket
      setDrumStep(drums.kick, o + 0, 0.78 * softScale);
      if (rand() > 0.35) setDrumStep(drums.kick, o + 10, 0.62 * softScale);
      setDrumStep(drums.clap, o + 8, 0.74 * softScale);
      setDrumStep(drums.rimshot, o + 14, 0.46 * softScale);
      for (let h = 0; h < 16; h += 2) {
        const rat: 1 | 2 | 3 = h === 12 && rand() > 0.45 ? 2 : 1;
        setDrumStep(drums.closedHat, o + h, (h % 4 === 0 ? 0.48 : 0.32) * softScale, rat);
      }
    } else {
      // rnb / midnight / thai-chill gentle pocket
      setDrumStep(drums.kick, o + 0, 0.76 * softScale);
      if (rand() > 0.4) setDrumStep(drums.kick, o + 9, 0.56 * softScale);
      else setDrumStep(drums.kick, o + 10, 0.58 * softScale);
      setDrumStep(drums.rimshot, o + 4, 0.58 * softScale);
      setDrumStep(drums.rimshot, o + 12, 0.62 * softScale);
      if (styleHint !== 'midnight') {
        setDrumStep(drums.clap, o + 4, 0.46 * softScale);
        setDrumStep(drums.clap, o + 12, 0.48 * softScale);
      }
      for (let s = 0; s < 16; s += 2) {
        setDrumStep(drums.shaker, o + s, (s % 4 === 0 ? 0.36 : 0.22) * softScale, 1, 90);
      }
      setDrumStep(drums.closedHat, o + 6, 0.36 * softScale);
      setDrumStep(drums.closedHat, o + 14, 0.38 * softScale);
    }
  }

  // Subtle crash on beat 1 of bar 1
  if (styleHint !== 'midnight') {
    setDrumStep(drums.crash, 0, 0.32 * softScale);
  }

  return drums;
}
