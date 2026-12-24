import { Dices, Layers, Sparkles, Zap } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

export function SmartRemixBar() {
  const smartRemix = useStudioStore((s) => s.smartRemix);
  const triggerFill = useStudioStore((s) => s.triggerFill);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const showToast = useStudioStore((s) => s.showToast);

  const handleRemix = (target: 'melody' | 'drums' | 'chords', label: string) => {
    smartRemix(target);
    showToast(`${label}ให้เข้ากันแล้ว ไม่เพี้ยนแน่นอน`, 'success');
  };

  const handleFill = () => {
    if (!isPlaying) {
      void audioEngine.start();
    }
    triggerFill('roll');
    showToast('ส่งจังหวะลูกส่งสด!', 'info');
  };

  return (
    <section aria-labelledby="heading-smart-remix" className="hw-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#E8A33D]" />
          <h2 id="heading-smart-remix" className="text-sm font-bold text-[#F2F0EB] sm:text-base">
            4. สุ่มแต่งใหม่ในคลิกเดียว (ฟังไม่เพี้ยน)
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <button
          id="easy-remix-melody"
          type="button"
          onClick={() => handleRemix('melody', 'สุ่มทำนองใหม่')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1B1E25] px-3 py-3.5 text-center text-xs font-bold text-[#F2F0EB] transition hover:border-[#E8A33D]/60 hover:bg-[#242832] active:scale-95"
        >
          <Sparkles className="h-5 w-5 text-[#E8A33D]" />
          <span>สุ่มทำนองใหม่</span>
        </button>

        <button
          id="easy-remix-drums"
          type="button"
          onClick={() => handleRemix('drums', 'สุ่มจังหวะใหม่')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1B1E25] px-3 py-3.5 text-center text-xs font-bold text-[#F2F0EB] transition hover:border-[#3CC68B]/60 hover:bg-[#242832] active:scale-95"
        >
          <Dices className="h-5 w-5 text-[#3CC68B]" />
          <span>สุ่มจังหวะใหม่</span>
        </button>

        <button
          id="easy-remix-chords"
          type="button"
          onClick={() => handleRemix('chords', 'สุ่มคอร์ดใหม่')}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#1B1E25] px-3 py-3.5 text-center text-xs font-bold text-[#F2F0EB] transition hover:border-[#E8A33D]/60 hover:bg-[#242832] active:scale-95"
        >
          <Layers className="h-5 w-5 text-[#F5BC5B]" />
          <span>สุ่มคอร์ดใหม่</span>
        </button>

        <button
          id="easy-trigger-fill"
          type="button"
          onClick={handleFill}
          className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-[#DF5A49]/60 bg-[#DF5A49] px-3 py-3.5 text-center text-xs font-bold text-[#FFF5F3] shadow-[0_6px_18px_rgba(223,90,73,0.3)] transition hover:bg-[#E76857] active:scale-95"
        >
          <Zap className="h-5 w-5 fill-current" />
          <span>กดรัวลูกส่ง!</span>
        </button>
      </div>
    </section>
  );
}
