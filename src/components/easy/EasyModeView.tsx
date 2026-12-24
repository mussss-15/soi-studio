import { Play, Square } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { getPresetById } from '../../presets/presets';
import { audioEngine } from '../../audio/AudioEngine';
import { MoodCardGrid } from './MoodCardGrid';
import { FeelControls } from './FeelControls';
import { InstrumentPads } from './InstrumentPads';
import { SmartRemixBar } from './SmartRemixBar';
import { StructureToggle } from './StructureToggle';

export function EasyModeView() {
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const presetId = useStudioStore((s) => s.project.presetId);
  const currentStep = useStudioStore((s) => s.currentStep);
  const activePreset = getPresetById(presetId);

  return (
    <main className="mx-auto max-w-[1160px] space-y-4 px-3 py-4 pb-16 sm:space-y-5 sm:px-5 sm:py-6">
      {/* Compact hero / live playback bar for effortless mobile start */}
      <section className="hw-panel flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:p-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#E8A33D]">
            สตูดิโอเพลงพื้นหลังเว็บ ปลอดลิขสิทธิ์ 100%
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-[#F2F0EB] sm:text-xl">
            {activePreset.nameThai}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-[#98968F] sm:text-sm">
            กดเล่นแล้วเลือกอารมณ์ที่ชอบ ปรับความหนักของกลองให้เบาลงเพื่อเปิดคลอหลังเว็บได้เลย
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {/* Minimal plain-Thai beat pulse indicator */}
          <div className="hidden items-end gap-1 sm:flex" aria-hidden="true">
            {[0, 1, 2, 3].map((beat) => {
              const isBeat = isPlaying && Math.floor(currentStep / 4) % 4 === beat;
              return (
                <div
                  key={beat}
                  className={`w-2 rounded-full transition-all duration-100 ${
                    isBeat ? 'h-7 bg-[#3CC68B]' : 'h-3 bg-[#2E333E]'
                  }`}
                />
              );
            })}
          </div>

          <button
            id="easy-hero-play"
            type="button"
            onClick={() => void audioEngine.togglePlay()}
            className={`flex h-12 min-w-[136px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition active:scale-95 ${
              isPlaying
                ? 'bg-[#3CC68B] text-[#0E1311]'
                : 'bg-[#E8A33D] text-[#101114] hover:bg-[#F5BC5B]'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                <span>หยุดฟังเพลง</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                <span>กดฟังเพลงเลย</span>
              </>
            )}
          </button>
        </div>
      </section>

      <MoodCardGrid />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <FeelControls />
        <InstrumentPads />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-5">
        <SmartRemixBar />
        <StructureToggle />
      </div>
    </main>
  );
}
