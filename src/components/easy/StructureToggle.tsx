import { Download, Repeat, ListMusic } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';

export function StructureToggle() {
  const playbackMode = useStudioStore((s) => s.project.playbackMode);
  const setPlaybackMode = useStudioStore((s) => s.setPlaybackMode);
  const setExportModalOpen = useStudioStore((s) => s.setExportModalOpen);

  return (
    <section aria-labelledby="heading-structure" className="hw-panel rounded-2xl p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between gap-2">
        <h2 id="heading-structure" className="text-sm font-bold text-[#F2F0EB] sm:text-base">
          5. เลือกรูปแบบเพลงและดาวน์โหลด
        </h2>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          id="easy-structure-loop"
          type="button"
          onClick={() => setPlaybackMode('pattern')}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
            playbackMode === 'pattern'
              ? 'border-[#E8A33D] bg-[#242019]'
              : 'border-white/8 bg-[#14161B] hover:border-white/20'
          }`}
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              playbackMode === 'pattern' ? 'bg-[#E8A33D] text-[#101114]' : 'bg-[#282C35] text-[#C9C6BE]'
            }`}
          >
            <Repeat className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#F2F0EB]">วนลูปเนียนๆ ใส่เว็บ</p>
            <p className="mt-1 text-xs leading-relaxed text-[#98968F]">
              เล่นวนต่อเนื่องไร้รอยต่อ เหมาะทำเพลงพื้นหลังหน้าเว็บและคลิปสั้น
            </p>
          </div>
        </button>

        <button
          id="easy-structure-song"
          type="button"
          onClick={() => setPlaybackMode('song')}
          className={`flex items-start gap-3 rounded-xl border p-4 text-left transition ${
            playbackMode === 'song'
              ? 'border-[#E8A33D] bg-[#242019]'
              : 'border-white/8 bg-[#14161B] hover:border-white/20'
          }`}
        >
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              playbackMode === 'song' ? 'bg-[#E8A33D] text-[#101114]' : 'bg-[#282C35] text-[#C9C6BE]'
            }`}
          >
            <ListMusic className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-[#F2F0EB]">เพลงเต็มมีท่อนฮุก</p>
            <p className="mt-1 text-xs leading-relaxed text-[#98968F]">
              เรียงท่อนเปิด ท่อนหลัก และท่อนฮุกครบจบ พร้อมจบเพลงอย่างนุ่มนวล
            </p>
          </div>
        </button>
      </div>

      <button
        id="easy-btn-download-wav"
        type="button"
        onClick={() => setExportModalOpen(true)}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#E8A33D] px-5 py-3.5 text-sm font-bold text-[#101114] shadow-[0_8px_20px_rgba(232,163,61,0.22)] transition hover:bg-[#F5BC5B] active:scale-[0.99]"
      >
        <Download className="h-4 w-4" />
        <span>ดาวน์โหลดไฟล์เพลงใช้ฟรี (.WAV)</span>
      </button>
      <p className="mt-2 text-center text-[11px] text-[#98968F]">
        สร้างเสียงสังเคราะห์สดในเครื่อง 100% ปลอดลิขสิทธิ์ นำไปใช้ในเว็บเชิงพาณิชย์ได้ทันที
      </p>
    </section>
  );
}
