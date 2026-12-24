import { SlidersHorizontal } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

function getSpeedLabel(bpm: number): string {
  if (bpm <= 96) return 'ช้าชิล สบายหู';
  if (bpm <= 122) return 'กำลังดี ฟังเพลิน';
  return 'คึกคัก เด้งสนุก';
}

function getDrumFeelLabel(val: number): string {
  if (val <= 35) return 'เบานุ่ม เหมาะคลอหลังเว็บ';
  if (val <= 68) return 'กำลังดี มีจังหวะพอเหมาะ';
  return 'ตึ้บแน่น เด่นชัดมันส์ๆ';
}

function getSpaceLabel(val: number): string {
  if (val <= 35) return 'ชัดใส ใกล้ชิด';
  if (val <= 68) return 'ละมุน อุ่นกำลังดี';
  return 'ฟุ้งฝัน โปร่งกว้าง';
}

export function FeelControls() {
  const bpm = useStudioStore((s) => s.project.bpm);
  const drumPunch = useStudioStore((s) => s.project.easyMacros.drumPunch);
  const spaceWarmth = useStudioStore((s) => s.project.easyMacros.spaceWarmth);
  const setBpm = useStudioStore((s) => s.setBpm);
  const setDrumPunch = useStudioStore((s) => s.setDrumPunch);
  const setSpaceWarmth = useStudioStore((s) => s.setSpaceWarmth);

  const handleDrumChange = (v: number) => {
    setDrumPunch(v);
    audioEngine.syncMixer();
  };

  const handleSpaceChange = (v: number) => {
    setSpaceWarmth(v);
    audioEngine.syncMixer();
  };

  return (
    <section aria-labelledby="heading-feel-controls" className="hw-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <SlidersHorizontal className="h-4 w-4 text-[#E8A33D]" />
        <h2 id="heading-feel-controls" className="text-sm font-bold text-[#F2F0EB] sm:text-base">
          2. ปรับฟีลเพลงให้เข้ากับงาน
        </h2>
      </div>

      <div className="space-y-5">
        {/* ความเร็วเพลง */}
        <div className="hw-well rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="easy-slider-speed" className="text-sm font-semibold text-[#F2F0EB]">
              ความเร็วเพลง
            </label>
            <span className="text-xs font-medium text-[#E8A33D]">{getSpeedLabel(bpm)}</span>
          </div>
          <input
            id="easy-slider-speed"
            type="range"
            min={72}
            max={176}
            step={1}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="studio-slider"
          />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: 'ช้าชิล', val: 88 },
              { label: 'พอดี', val: 108 },
              { label: 'คึกคัก', val: 142 },
            ].map((pill) => {
              const active = Math.abs(bpm - pill.val) <= 10;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => setBpm(pill.val)}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#E8A33D] text-[#101114]'
                      : 'bg-[#1F2229] text-[#C9C6BE] hover:bg-[#282C35]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ความหนักของกลอง / ลดความตึกๆ */}
        <div className="hw-well rounded-xl p-3.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <label htmlFor="easy-slider-drum-punch" className="text-sm font-semibold text-[#F2F0EB]">
              ความหนักของกลอง
            </label>
            <span className="text-xs font-medium text-[#3CC68B]">{getDrumFeelLabel(drumPunch)}</span>
          </div>
          <p className="mb-2.5 text-[11px] text-[#98968F]">
            อยากได้เพลงเปิดคลอหลังเว็บแบบไม่ตึกๆ เลื่อนมาทาง &ldquo;เบานุ่ม&rdquo; ได้เลย
          </p>
          <input
            id="easy-slider-drum-punch"
            type="range"
            min={0}
            max={100}
            step={1}
            value={drumPunch}
            onChange={(e) => handleDrumChange(Number(e.target.value))}
            className="studio-slider studio-slider-mint"
          />
          <div className="mt-3 grid grid-cols-3 gap-2">
            {[
              { label: 'เบานุ่ม', val: 22 },
              { label: 'กำลังดี', val: 52 },
              { label: 'ตึ้บแน่น', val: 85 },
            ].map((pill) => {
              const active = Math.abs(drumPunch - pill.val) <= 16;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => handleDrumChange(pill.val)}
                  className={`rounded-lg py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#3CC68B] text-[#0E1311]'
                      : 'bg-[#1F2229] text-[#C9C6BE] hover:bg-[#282C35]'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ความฟุ้ง / ความละมุน */}
        <div className="hw-well rounded-xl p-3.5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="easy-slider-space" className="text-sm font-semibold text-[#F2F0EB]">
              ความฟุ้ง / ความละมุน
            </label>
            <span className="text-xs font-medium text-[#E8A33D]">{getSpaceLabel(spaceWarmth)}</span>
          </div>
          <input
            id="easy-slider-space"
            type="range"
            min={0}
            max={100}
            step={1}
            value={spaceWarmth}
            onChange={(e) => handleSpaceChange(Number(e.target.value))}
            className="studio-slider"
          />
          <div className="mt-1.5 flex justify-between text-[11px] text-[#98968F]">
            <span>ชัดใส</span>
            <span>ฟุ้งละมุน</span>
          </div>
        </div>
      </div>
    </section>
  );
}
