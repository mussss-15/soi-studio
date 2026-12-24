import { Download, Play, Redo2, Square, Undo2 } from 'lucide-react';
import { audioEngine } from '../../audio/AudioEngine';
import { useStudioStore } from '../../store/useStudioStore';

export function TopBar() {
  const mode = useStudioStore((s) => s.mode);
  const setMode = useStudioStore((s) => s.setMode);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const canUndo = useStudioStore((s) => s.historyPast.length > 0);
  const canRedo = useStudioStore((s) => s.historyFuture.length > 0);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const setExportModalOpen = useStudioStore((s) => s.setExportModalOpen);

  const handlePlayToggle = () => {
    void audioEngine.togglePlay();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#101114]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        {/* Brand */}
        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8A33D] font-display text-sm font-bold text-[#101114] shadow-inner">
            S
          </div>
          <div className="hidden min-w-0 sm:block">
            <h1 className="font-display text-sm font-bold tracking-wider text-[#F2F0EB]">
              SOI STUDIO
            </h1>
            <p className="truncate text-[10px] leading-none text-[#98968F]">
              {mode === 'easy' ? 'ทำเพลงพื้นหลังเว็บฟรี' : 'Royalty-Free Web BGM DAW'}
            </p>
          </div>
        </div>

        {/* Dual-Mode Toggle — NEVER stops playback */}
        <div
          role="tablist"
          aria-label="สลับโหมดการทำงาน"
          className="flex items-center rounded-full border border-white/10 bg-[#17191E] p-0.5"
        >
          <button
            id="mode-toggle-easy"
            type="button"
            role="tab"
            aria-selected={mode === 'easy'}
            onClick={() => setMode('easy')}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 ${
              mode === 'easy'
                ? 'bg-[#E8A33D] text-[#101114] shadow-sm'
                : 'text-[#98968F] hover:text-[#F2F0EB]'
            }`}
          >
            โหมดง่าย
          </button>
          <button
            id="mode-toggle-pro"
            type="button"
            role="tab"
            aria-selected={mode === 'pro'}
            onClick={() => setMode('pro')}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold transition sm:px-4 ${
              mode === 'pro'
                ? 'bg-[#E8A33D] text-[#101114] shadow-sm'
                : 'text-[#98968F] hover:text-[#F2F0EB]'
            }`}
          >
            โหมดโปรดิวเซอร์
          </button>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1 sm:flex">
            <button
              id="btn-undo"
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title={mode === 'easy' ? 'ย้อนกลับ' : 'Undo'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1F2229] text-[#F2F0EB] transition hover:bg-[#282C35] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              id="btn-redo"
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title={mode === 'easy' ? 'ทำซ้ำ' : 'Redo'}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#1F2229] text-[#F2F0EB] transition hover:bg-[#282C35] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            id="btn-global-play"
            type="button"
            onClick={handlePlayToggle}
            className={`flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition active:scale-95 sm:px-4 ${
              isPlaying
                ? 'bg-[#3CC68B] text-[#0E1311] shadow-[0_0_0_1px_rgba(60,198,139,0.5)]'
                : 'bg-[#F2F0EB] text-[#101114] hover:bg-[#E8A33D]'
            }`}
          >
            {isPlaying ? <Square className="h-3.5 w-3.5 fill-current" /> : <Play className="h-3.5 w-3.5 fill-current" />}
            <span className="hidden xs:inline sm:inline">
              {isPlaying ? (mode === 'easy' ? 'หยุด' : 'STOP') : mode === 'easy' ? 'เล่น' : 'PLAY'}
            </span>
          </button>

          <button
            id="btn-open-export"
            type="button"
            onClick={() => setExportModalOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#1F2229] px-2.5 text-xs font-semibold text-[#F2F0EB] transition hover:border-[#E8A33D]/60 hover:bg-[#282C35] sm:px-3"
          >
            <Download className="h-3.5 w-3.5 text-[#E8A33D]" />
            <span className="hidden md:inline">{mode === 'easy' ? 'โหลดไฟล์' : 'Export'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
