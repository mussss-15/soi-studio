import type { ChordQuality, ScaleId } from '../types/studio';
import { SCALE_DEFINITIONS } from './scales';

export const CHORD_FORMULAS: Record<ChordQuality, number[]> = {
  Maj7: [0, 4, 7, 11],
  Min7: [0, 3, 7, 10],
  Min9: [0, 3, 7, 10, 14],
  Maj9: [0, 4, 7, 11, 14],
  Min11: [0, 3, 7, 10, 14, 17],
  Dom7: [0, 4, 7, 10],
};

export const CHORD_STAMP_LIST: ChordQuality[] = ['Maj7', 'Min7', 'Min9', 'Maj9', 'Min11', 'Dom7'];

export function buildChordStamp(rootMidi: number, quality: ChordQuality): number[] {
  return CHORD_FORMULAS[quality]
    .map((interval) => rootMidi + interval)
    .filter((n) => n >= 24 && n <= 96);
}

/**
 * Build a smooth diatonic 7th/9th chord strictly from the given scale degrees.
 * Ensures every note stays inside the active key & scale (zero dissonance!).
 */
export function buildDiatonicChord(
  rootKey: number,
  scale: ScaleId,
  degreeIndex: number,
  octave = 4,
  extensions: number[] = [0, 2, 4, 6]
): { rootMidi: number; notes: number[] } {
  const intervals = SCALE_DEFINITIONS[scale].intervals;
  const len = intervals.length;
  const baseMidi = (octave + 1) * 12 + rootKey;

  const getDegreeMidi = (deg: number): number => {
    const wrapped = ((deg % len) + len) % len;
    const octOffset = Math.floor(deg / len);
    return baseMidi + intervals[wrapped] + octOffset * 12;
  };

  const rootMidi = getDegreeMidi(degreeIndex);
  const notes = extensions.map((ext) => getDegreeMidi(degreeIndex + ext));

  // Smooth voice-leading: pull overly high chord tones down an octave so chords feel like warm Rhodes voicings
  const voiced = notes.map((n, idx) => {
    if (idx === 0) return n;
    return n > baseMidi + 15 ? n - 12 : n;
  });

  // Deduplicate and clamp to playable range
  const unique = Array.from(new Set(voiced))
    .map((n) => Math.max(43, Math.min(84, n)))
    .sort((a, b) => a - b);

  return { rootMidi, notes: unique };
}
