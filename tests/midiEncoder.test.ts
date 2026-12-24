import { describe, expect, it } from 'vitest';
import { encodeMidi } from '../src/export/midiEncoder';
import { STUDIO_PRESETS } from '../src/presets/presets';
import { buildZip } from '../src/export/zipEncoder';

function readAscii(bytes: Uint8Array, offset: number, len: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + len));
}

describe('midiEncoder & zipEncoder', () => {
  it('encodes valid Format 1 Standard MIDI file for pattern and song modes', () => {
    const project = STUDIO_PRESETS[0].project;
    const patMidi = encodeMidi(project, 'pattern');
    const view = new DataView(patMidi.buffer);

    expect(readAscii(patMidi, 0, 4)).toBe('MThd');
    expect(view.getUint32(4, false)).toBe(6);
    expect(view.getUint16(8, false)).toBe(1); // Format 1
    expect(view.getUint16(10, false)).toBe(6); // Tempo + Drums + 4 melodic tracks
    expect(view.getUint16(12, false)).toBe(480); // PPQ
    expect(readAscii(patMidi, 14, 4)).toBe('MTrk');

    // Contains tempo meta event FF 51 03
    const hasTempo = patMidi.some(
      (b, idx) => b === 0xff && patMidi[idx + 1] === 0x51 && patMidi[idx + 2] === 0x03
    );
    expect(hasTempo).toBe(true);

    // Contains GM Drum Note-On on channel 10 (0x99)
    expect(patMidi.includes(0x99)).toBe(true);

    const songMidi = encodeMidi(project, 'song');
    expect(songMidi.length).toBeGreaterThan(patMidi.length);
  });

  it('builds a valid uncompressed ZIP archive with PK headers', () => {
    const zip = buildZip([
      { name: 'drums.wav', data: new Uint8Array([1, 2, 3, 4]) },
      { name: 'bass.wav', data: new Uint8Array([5, 6, 7]) },
    ]);
    const dv = new DataView(zip.buffer);
    expect(dv.getUint32(0, true)).toBe(0x04034b50); // Local header signature
    // Find EOCD at end (22 bytes)
    expect(dv.getUint32(zip.length - 22, true)).toBe(0x06054b50);
    expect(dv.getUint16(zip.length - 12, true)).toBe(2); // 2 entries
  });
});
