import { Volume2, VolumeX } from 'lucide-react';
import { MIXER_CHANNELS, type MixerChannelId } from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

const CHANNEL_HINTS: Record<MixerChannelId, string> = {
  drums: 'จังหวะเคาะและกลอง',
  bass: 'เสียงทุ้มรองพื้น',
  chords: 'เปียโนและคอร์ดอุ่น',
  lead: 'ทำนองหลักติดหู',
  fx: 'กระดิ่งและเสียงเสริม',
};

export function InstrumentPads() {
  const mixer = useStudioStore((s) => s.project.mixer);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const toggleChannelMute = useStudioStore((s) => s.toggleChannelMute);
  const updateChannelMix = useStudioStore((s) => s.updateChannelMix);

  const handleToggle = (id: MixerChannelId) => {
    toggleChannelMute(id);
    audioEngine.syncMixer();
  };

  const handleVolume = (id: MixerChannelId, val: number) => {
    updateChannelMix(id, { volume: val });
    audioEngine.syncMixer();
  };

  return (
    <section aria-labelledby="heading-instruments" className="hw-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 id="heading-instruments" className="text-sm font-bold text-[#F2F0EB] sm:text-base">
          3. เปิด-ปิดชิ้นดนตรี
        </h2>
        <span className="text-[11px] text-[#98968F]">แตะแผ่นใหญ่เพื่อเปิดหรือปิดเสียง</span>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
        {MIXER_CHANNELS.map((ch) => {
          const m = mixer[ch.id];
          const isOn = !m.muted;
          return (
            <div
              key={ch.id}
              className={`rounded-xl border p-3 transition ${
                isOn
                  ? 'border-[#E8A33D]/45 bg-[#1B1D22]'
                  : 'border-white/6 bg-[#13151A] opacity-70'
              }`}
            >
              <button
                id={`easy-pad-${ch.id}`}
                type="button"
                aria-pressed={isOn}
                onClick={() => handleToggle(ch.id)}
                className="flex w-full items-center justify-between gap-2 pb-3 text-left active:scale-[0.98]"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full transition ${
                        isOn
                          ? isPlaying
                            ? 'bg-[#3CC68B] shadow-[0_0_8px_rgba(60,198,139,0.7)]'
                            : 'bg-[#E8A33D]'
                          : 'bg-[#454954]'
                      }`}
                    />
                    <span className="text-sm font-bold text-[#F2F0EB]">{ch.labelThai}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#98968F]">{CHANNEL_HINTS[ch.id]}</p>
                </div>
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    isOn ? 'bg-[#E8A33D]/18 text-[#F5BC5B]' : 'bg-[#282C35] text-[#98968F]'
                  }`}
                >
                  {isOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </div>
              </button>

              <div className="flex items-center gap-2">
                <input
                  aria-label={`ความดัง ${ch.labelThai}`}
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={m.volume}
                  onChange={(e) => handleVolume(ch.id, Number(e.target.value))}
                  className="studio-slider studio-slider-compact"
                />
                <span className="w-8 text-right font-mono text-[11px] text-[#C9C6BE]">
                  {Math.round(m.volume * 100)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
