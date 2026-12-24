import { useEffect, useRef } from 'react';
import { audioEngine } from '../../audio/AudioEngine';

export function Visualizer() {
  const waveRef = useRef<HTMLCanvasElement | null>(null);
  const specRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let timeBuf = new Uint8Array(new ArrayBuffer(512));
    let freqBuf = new Uint8Array(new ArrayBuffer(512));

    const draw = () => {
      const an = audioEngine.getMasterAnalyser();
      const waveCanvas = waveRef.current;
      const specCanvas = specRef.current;

      if (an && (timeBuf.length !== an.fftSize || freqBuf.length !== an.frequencyBinCount)) {
        timeBuf = new Uint8Array(new ArrayBuffer(an.fftSize));
        freqBuf = new Uint8Array(new ArrayBuffer(an.frequencyBinCount));
      }

      if (waveCanvas) {
        const ctx = waveCanvas.getContext('2d');
        if (ctx) {
          const w = waveCanvas.width;
          const h = waveCanvas.height;
          ctx.fillStyle = '#0F1115';
          ctx.fillRect(0, 0, w, h);

          ctx.strokeStyle = 'rgba(255,255,255,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          ctx.strokeStyle = '#E8A33D';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          if (an) {
            an.getByteTimeDomainData(timeBuf);
            for (let i = 0; i < timeBuf.length; i++) {
              const x = (i / (timeBuf.length - 1)) * w;
              const y = (timeBuf[i] / 255) * h;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
          } else {
            ctx.moveTo(0, h / 2);
            ctx.lineTo(w, h / 2);
          }
          ctx.stroke();
        }
      }

      if (specCanvas) {
        const ctx = specCanvas.getContext('2d');
        if (ctx) {
          const w = specCanvas.width;
          const h = specCanvas.height;
          ctx.fillStyle = '#0F1115';
          ctx.fillRect(0, 0, w, h);

          if (an) {
            an.getByteFrequencyData(freqBuf);
            const bars = 32;
            const barW = w / bars;
            for (let i = 0; i < bars; i++) {
              // Logarithmic-ish mapping so low/mid frequencies look rich
              const idx = Math.floor(Math.pow(i / bars, 1.5) * (freqBuf.length * 0.72));
              const v = freqBuf[idx] / 255;
              const bh = Math.max(2, v * h * 0.92);
              ctx.fillStyle = v > 0.78 ? '#DF5A49' : v > 0.45 ? '#E8A33D' : '#3CC68B';
              ctx.fillRect(i * barW + 1, h - bh, barW - 2, bh);
            }
          } else {
            const bars = 32;
            const barW = w / bars;
            ctx.fillStyle = '#252830';
            for (let i = 0; i < bars; i++) {
              ctx.fillRect(i * barW + 1, h - 3, barW - 2, 2);
            }
          }
        }
      }

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#0F1115] p-1">
        <div className="mb-0.5 flex justify-between px-1 text-[9px] uppercase tracking-wider text-[#7D7B74]">
          <span>Waveform</span>
          <span>Stereo Master</span>
        </div>
        <canvas ref={waveRef} width={280} height={58} className="h-[58px] w-full rounded" />
      </div>
      <div className="overflow-hidden rounded-lg border border-white/8 bg-[#0F1115] p-1">
        <div className="mb-0.5 flex justify-between px-1 text-[9px] uppercase tracking-wider text-[#7D7B74]">
          <span>Spectrum</span>
          <span>FFT</span>
        </div>
        <canvas ref={specRef} width={280} height={58} className="h-[58px] w-full rounded" />
      </div>
    </div>
  );
}
