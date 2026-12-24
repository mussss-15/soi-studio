import { describe, expect, it } from 'vitest';
import { isNoteInScale, snapToScale } from '../src/theory/scales';
import { buildChordStamp } from '../src/theory/chords';
import { randomizeChordsAndBass, randomizeMelody } from '../src/theory/generator';
import type { ScaleId } from '../src/types/studio';

describe('music theory & scale-locked generation', () => {
  it('correctly builds Maj7, Min9, Min11, and Dom7 chord stamps', () => {
    expect(buildChordStamp(60, 'Maj7')).toEqual([60, 64, 67, 71]);
    expect(buildChordStamp(60, 'Min9')).toEqual([60, 63, 67, 70, 74]);
    expect(buildChordStamp(60, 'Min11')).toEqual([60, 63, 67, 70, 74, 77]);
    expect(buildChordStamp(60, 'Dom7')).toEqual([60, 64, 67, 70]);
  });

  it('snaps out-of-scale notes strictly into the target scale', () => {
    // C# (61) is not in C Major
    expect(isNoteInScale(61, 0, 'major')).toBe(false);
    expect(isNoteInScale(snapToScale(61, 0, 'major'), 0, 'major')).toBe(true);
  });

  it('never generates out-of-scale notes across all scales', () => {
    const scales: ScaleId[] = ['major', 'minor', 'pentatonicMinor', 'pentatonicMajor', 'dorian', 'rnbSoul'];
    let seed = 101;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (const scale of scales) {
      const rootKey = 2; // D
      const { chords, bass } = randomizeChordsAndBass(rootKey, scale, 32, 'rnb', rand);
      const melody = randomizeMelody(rootKey, scale, 32, 'thai-chill', rand);

      expect(chords.length).toBeGreaterThan(0);
      expect(bass.length).toBeGreaterThan(0);
      expect(melody.length).toBeGreaterThan(0);

      for (const n of [...chords, ...bass, ...melody]) {
        expect(isNoteInScale(n.pitch, rootKey, scale)).toBe(true);
      }
    }
  });
});
