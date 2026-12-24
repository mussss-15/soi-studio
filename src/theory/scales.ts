import type { ScaleId } from '../types/studio';

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const SCALE_DEFINITIONS: Record<ScaleId, { label: string; intervals: number[] }> = {
  major: { label: 'Major', intervals: [0, 2, 4, 5, 7, 9, 11] },
  minor: { label: 'Minor', intervals: [0, 2, 3, 5, 7, 8, 10] },
  pentatonicMinor: { label: 'Pentatonic Min', intervals: [0, 3, 5, 7, 10] },
  pentatonicMajor: { label: 'Pentatonic Maj', intervals: [0, 2, 4, 7, 9] },
  dorian: { label: 'Dorian', intervals: [0, 2, 3, 5, 7, 9, 10] },
  rnbSoul: { label: 'R&B / Soul', intervals: [0, 2, 3, 5, 7, 9, 10] },
};

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function freqToMidi(freq: number): number {
  return Math.round(69 + 12 * Math.log2(Math.max(freq, 20) / 440));
}

export function midiToNoteName(midi: number): string {
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export function isNoteInScale(midi: number, rootKey: number, scale: ScaleId): boolean {
  const pc = (((midi - rootKey) % 12) + 12) % 12;
  return SCALE_DEFINITIONS[scale].intervals.includes(pc);
}

export function snapToScale(midi: number, rootKey: number, scale: ScaleId): number {
  if (isNoteInScale(midi, rootKey, scale)) return midi;
  for (let offset = 1; offset <= 6; offset++) {
    if (isNoteInScale(midi - offset, rootKey, scale)) return midi - offset;
    if (isNoteInScale(midi + offset, rootKey, scale)) return midi + offset;
  }
  return midi;
}

export function getScaleNotesInRange(
  rootKey: number,
  scale: ScaleId,
  minMidi: number,
  maxMidi: number
): number[] {
  const notes: number[] = [];
  for (let m = minMidi; m <= maxMidi; m++) {
    if (isNoteInScale(m, rootKey, scale)) notes.push(m);
  }
  return notes;
}
