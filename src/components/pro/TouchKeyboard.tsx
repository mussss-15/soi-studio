import { useRef, useState } from 'react';
import { isNoteInScale, midiToNoteName } from '../../theory/scales';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

const KEYS: number[] = Array.from({ length: 25 }, (_, i) => 48 + i); // C3..C5
const BLACK_SET = new Set([1, 3, 6, 8, 10]);

export function TouchKeyboard() {
  const track = useStudioStore((s) => s.selectedMelodicTrack);
  const rootKey = useStudioStore((s) => s.project.key);
  const scale = useStudioStore((s) => s.project.scale);
  const [activeMidi, setActiveMidi] = useState<number | null>(null);
  const [glidePos, setGlidePos] = useState<{ x: number; y: number } | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);

  const midiFromPointer = (clientX: number, clientY: number): { midi: number; filterNorm: number } => {
    const rect = padRef.current!.getBoundingClientRect();
    const xNorm = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const yNorm = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const midi = 48 + xNorm * 24;
    setGlidePos({ x: xNorm * 100, y: (1 - yNorm) * 100 });
    return { midi, filterNorm: yNorm };
  };

  return (
    <div className="hw-well mt-2 rounded-lg p-2">
      <div className="grid grid-cols-1 gap-2 lg:grid-cols-[1fr_240px]">
        {/* Playable 2-Octave Keyboard */}
        <div className="studio-scroll overflow-x-auto pb-1">
          <div className="flex min-w-[540px] gap-0.5">
            {KEYS.map((midi) => {
              const isBlack = BLACK_SET.has(midi % 12);
              const inScale = isNoteInScale(midi, rootKey, scale);
              const isActive = activeMidi === midi;
              return (
                <button
                  key={midi}
                  type="button"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setActiveMidi(midi);
                    void audioEngine.startLiveKey(track, midi);
                  }}
                  onPointerUp={() => {
                    setActiveMidi(null);
                    audioEngine.stopLiveKey(track);
                  }}
                  onPointerCancel={() => {
                    setActiveMidi(null);
                    audioEngine.stopLiveKey(track);
                  }}
                  className={`flex h-16 flex-1 flex-col items-center justify-end rounded-b-md border pb-1 font-mono text-[8px] transition select-none ${
                    isActive
                      ? 'border-[#F5BC5B] bg-[#E8A33D] text-[#101114]'
                      : isBlack
                        ? 'border-white/10 bg-[#14161B] text-[#98968F] hover:bg-[#222630]'
                        : 'border-white/10 bg-[#EAE7DF] text-[#282B33] hover:bg-[#FFFFFF]'
                  } ${inScale && !isActive && !isBlack ? 'shadow-[inset_0_-3px_0_#E8A33D]' : ''}`}
                >
                  {midi % 12 === 0 || inScale ? midiToNoteName(midi).replace(/\d/, '') : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* X/Y Smooth Pitch-Glide Pad */}
        <div
          ref={padRef}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            const { midi, filterNorm } = midiFromPointer(e.clientX, e.clientY);
            void audioEngine.startLiveKey(track, midi);
            audioEngine.glideLiveKey(track, midi, filterNorm);
          }}
          onPointerMove={(e) => {
            if (!glidePos) return;
            const { midi, filterNorm } = midiFromPointer(e.clientX, e.clientY);
            audioEngine.glideLiveKey(track, midi, filterNorm);
          }}
          onPointerUp={() => {
            setGlidePos(null);
            audioEngine.stopLiveKey(track);
          }}
          onPointerCancel={() => {
            setGlidePos(null);
            audioEngine.stopLiveKey(track);
          }}
          className="relative flex h-16 cursor-crosshair touch-none items-center justify-center overflow-hidden rounded-md border border-white/12 bg-[#14161C] select-none"
        >
          <span className="pointer-events-none text-center font-mono text-[10px] uppercase tracking-wider text-[#98968F]">
            Glide Pad (X: Pitch · Y: Filter)
          </span>
          {glidePos && (
            <div
              className="pointer-events-none absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E8A33D] shadow-[0_0_16px_rgba(232,163,61,0.8)]"
              style={{ left: `${glidePos.x}%`, top: `${glidePos.y}%` }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
