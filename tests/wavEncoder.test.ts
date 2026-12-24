import { describe, expect, it } from 'vitest';
import { applyFadeOut, encodeWav, wrapSeamlessLoop } from '../src/export/wavEncoder';

function readAscii(bytes: Uint8Array, offset: number, len: number): string {
  return String.fromCharCode(...bytes.slice(offset, offset + len));
}

describe('wavEncoder', () => {
  it('encodes valid 16-bit stereo RIFF/WAVE header and clamps samples', () => {
    const left = new Float32Array([0, 0.5, -0.5, 2.5, -3.0]);
    const right = new Float32Array([0, -0.25, 0.25, 1.0, -1.0]);
    const wav = encodeWav([left, right], 44100);
    const view = new DataView(wav.buffer);

    expect(readAscii(wav, 0, 4)).toBe('RIFF');
    expect(readAscii(wav, 8, 4)).toBe('WAVE');
    expect(readAscii(wav, 12, 4)).toBe('fmt ');
    expect(readAscii(wav, 36, 4)).toBe('data');
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2); // stereo
    expect(view.getUint32(24, true)).toBe(44100);
    expect(view.getUint16(34, true)).toBe(16); // bits per sample
    expect(view.getUint32(40, true)).toBe(5 * 2 * 2); // 5 frames * 2 ch * 2 bytes
    expect(wav.length).toBe(44 + 20);

    // Clamped peaks
    expect(view.getInt16(44 + 3 * 4, true)).toBe(32767);
    expect(view.getInt16(44 + 4 * 4, true)).toBe(-32768);
  });

  it('folds reverb/delay tail onto loop start cleanly with zero-click seam continuity', () => {
    const ch = new Float32Array(120);
    ch[0] = 0.2;
    ch[100] = 0.4; // tail sample folding onto index 0 (sum = 0.6)
    const [wrapped] = wrapSeamlessLoop([ch], 100);
    expect(wrapped.length).toBe(100);
    // Tail folded into loop seam (energy preserved) and boundary smoothed to eliminate click
    expect(wrapped[0] + wrapped[99]).toBeCloseTo(0.6, 4);
    expect(Math.abs(wrapped[0] - wrapped[99])).toBeLessThan(0.01);
  });

  it('applies smooth fade-out ending at near-zero', () => {
    const ch = new Float32Array(100).fill(0.8);
    const [faded] = applyFadeOut([ch], 20);
    expect(faded[0]).toBeCloseTo(0.8, 3);
    expect(faded[99]).toBeLessThan(0.15);
  });
});
