import { Music2 } from 'lucide-react';
import { STUDIO_PRESETS } from '../../presets/presets';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

const TONE_DOT: Record<string, string> = {
  amber: 'bg-[#E8A33D]',
  mint: 'bg-[#3CC68B]',
  coral: 'bg-[#DF5A49]',
  stone: 'bg-[#A6A29A]',
};

export function MoodCardGrid() {
  const activePresetId = useStudioStore((s) => s.project.presetId);
  const applyPreset = useStudioStore((s) => s.applyPreset);
  const showToast = useStudioStore((s) => s.showToast);

  const handleSelect = (presetId: string, nameThai: string) => {
    applyPreset(presetId);
    audioEngine.syncMixer();
    showToast(`เปลี่ยนบรรยากาศเป็น "${nameThai}" แล้ว`, 'success');
  };

  return (
    <section aria-labelledby="heading-mood-cards" className="hw-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Music2 className="h-4 w-4 text-[#E8A33D]" />
          <h2 id="heading-mood-cards" className="text-sm font-bold text-[#F2F0EB] sm:text-base">
            1. เลือกแนวเพลงและอารมณ์
          </h2>
        </div>
        <span className="text-[11px] text-[#98968F]">7 แนวเสียงต้นฉบับ</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {STUDIO_PRESETS.map((preset) => {
          const isActive = preset.id === activePresetId;
          return (
            <button
              key={preset.id}
              id={`preset-card-${preset.id}`}
              type="button"
              onClick={() => handleSelect(preset.id, preset.nameThai)}
              className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition active:scale-[0.985] ${
                isActive
                  ? 'border-[#E8A33D] bg-[#242019] shadow-[0_6px_18px_rgba(0,0,0,0.35)]'
                  : 'border-white/8 bg-[#14161B] hover:border-white/20 hover:bg-[#1B1E25]'
              }`}
            >
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#C9C6BE]">
                    <span className={`h-2 w-2 rounded-full ${TONE_DOT[preset.accentTone]}`} />
                    {preset.tagThai}
                  </span>
                  {isActive && (
                    <span className="rounded bg-[#E8A33D] px-1.5 py-0.5 text-[10px] font-bold text-[#101114]">
                      ใช้งานอยู่
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-[#F2F0EB]">{preset.nameThai}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#98968F]">
                  {preset.descriptionThai}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
