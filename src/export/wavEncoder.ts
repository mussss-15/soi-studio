/**
 * Pure TypeScript 16-bit PCM Stereo RIFF/WAVE encoder + seamless loop tail wrapper.
 */

export function wrapSeamlessLoop(
  channels: Float32Array[],
  loopSamples: number
): Float32Array[] {
  const safeLoop = Math.max(1, Math.floor(loopSamples));
  return channels.map((src) => {
    const out = new Float32Array(safeLoop);
    const copyLen = Math.min(safeLoop, src.length);
    for (let i = 0; i < copyLen; i++) out[i] = src[i];

    // Fold reverb/delay tail beyond loopSamples back onto the start of the loop for zero-click wrap
    if (src.length > safeLoop) {
      const tailLen = src.length - safeLoop;
      for (let i = 0; i < tailLen; i++) {
        const destIdx = i % safeLoop;
        // Soft fade out on very end of tail
        const tailFade = 1 - Math.pow(i / tailLen, 2) * 0.2;
        out[destIdx] += src[safeLoop + i] * tailFade;
      }
    }

    // Gentle peak normalization/soft clamp to guarantee zero clipping
    let peak = 0;
    for (let i = 0; i < safeLoop; i++) {
      const a = Math.abs(out[i]);
      if (a > peak) peak = a;
    }
    if (peak > 0.96) {
      const scale = 0.94 / peak;
      for (let i = 0; i < safeLoop; i++) out[i] *= scale;
    }

    // Tiny 32-sample edge de-click crossfade guarantee if still non-zero
    const fade = Math.min(32, Math.floor(safeLoop / 4));
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      const diff = (out[safeLoop - 1] - out[0]) * 0.5;
      out[i] += diff * (1 - t);
      out[safeLoop - 1 - i] -= diff * (1 - t);
    }

    return out;
  });
}

export function applyFadeOut(channels: Float32Array[], fadeSamples: number): Float32Array[] {
  return channels.map((src) => {
    const out = new Float32Array(src.length);
    out.set(src);
    const fade = Math.min(src.length, Math.max(0, Math.floor(fadeSamples)));
    for (let i = 0; i < fade; i++) {
      const pos = src.length - fade + i;
      const gain = Math.cos((i / fade) * (Math.PI / 2));
      out[pos] *= gain;
    }
    return out;
  });
}

export function encodeWav(channels: Float32Array[], sampleRate: number): Uint8Array {
  const numChannels = Math.max(1, channels.length);
  const numFrames = channels[0]?.length ?? 0;
  const bytesPerSample = 2; // 16-bit PCM
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numFrames * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format = 1
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // bits per sample
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(offset, Math.round(int16), true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}
