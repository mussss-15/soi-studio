import { useState } from 'react';
import { Download, FileArchive, FileAudio, FileCode2, X } from 'lucide-react';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';
import {
  renderFullSongWav,
  renderSeamlessLoopWav,
  renderSingleStemWav,
  renderStemsZip,
} from '../../audio/OfflineRenderer';
import { encodeMidi } from '../../export/midiEncoder';
import { MIXER_CHANNELS, type MixerChannelId } from '../../types/studio';

function triggerDownload(bytes: Uint8Array, filename: string, mime: string): void {
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportModal() {
  const open = useStudioStore((s) => s.exportModalOpen);
  const setOpen = useStudioStore((s) => s.setExportModalOpen);
  const mode = useStudioStore((s) => s.mode);
  const project = useStudioStore((s) => s.project);
  const showToast = useStudioStore((s) => s.showToast);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');

  if (!open) return null;

  const isEasy = mode === 'easy';
  const slug = (project.presetId || 'soi-studio').replace(/[^a-z0-9-_]/gi, '-');

  const runTask = async (label: string, fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProgress(5);
    setStatusText(label);
    try {
      await fn();
      showToast(isEasy ? 'ดาวน์โหลดเรียบร้อยแล้ว!' : `${label} complete`, 'success');
    } catch (err) {
      console.error(err);
      showToast(isEasy ? 'สร้างไฟล์ไม่สำเร็จ ลองใหม่อีกครั้ง' : 'Export failed', 'warn');
    } finally {
      setBusy(false);
      setStatusText('');
      setProgress(0);
    }
  };

  const handleLoopWav = () =>
    runTask(isEasy ? 'กำลังสร้างไฟล์วนลูปเนียนๆ...' : 'Rendering Seamless Loop WAV...', async () => {
      const wav = await renderSeamlessLoopWav(
        project,
        audioEngine.getCustomBuffers(),
        (pct) => setProgress(pct)
      );
      triggerDownload(wav, `${slug}-seamless-loop.wav`, 'audio/wav');
    });

  const handleFullSongWav = () =>
    runTask(isEasy ? 'กำลังสร้างไฟล์เพลงเต็ม...' : 'Rendering Full Song WAV...', async () => {
      const wav = await renderFullSongWav(
        project,
        audioEngine.getCustomBuffers(),
        (pct) => setProgress(pct)
      );
      triggerDownload(wav, `${slug}-full-song.wav`, 'audio/wav');
    });

  const handleStemsZip = () =>
    runTask('Rendering Stems (.zip)...', async () => {
      const zip = await renderStemsZip(
        project,
        project.playbackMode,
        audioEngine.getCustomBuffers(),
        (pct, st) => {
          setProgress(pct);
          if (st) setStatusText(st);
        }
      );
      triggerDownload(zip, `${slug}-stems.zip`, 'application/zip');
    });

  const handleSingleStem = (ch: MixerChannelId) =>
    runTask(`Rendering ${ch} stem...`, async () => {
      setProgress(45);
      const wav = await renderSingleStemWav(
        project,
        ch,
        project.playbackMode,
        audioEngine.getCustomBuffers()
      );
      setProgress(100);
      triggerDownload(wav, `${slug}-${ch}.wav`, 'audio/wav');
    });

  const handleMidi = () => {
    const midi = encodeMidi(project, project.playbackMode);
    triggerDownload(midi, `${slug}.mid`, 'audio/midi');
    showToast('MIDI (.mid) downloaded', 'success');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) setOpen(false);
      }}
    >
      <div className="hw-panel w-full max-w-lg rounded-2xl p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 id="export-modal-title" className="text-base font-bold text-[#F2F0EB]">
              {isEasy ? 'ดาวน์โหลดไฟล์เพลงใช้ฟรี' : 'Export Audio & MIDI'}
            </h2>
            <p className="mt-0.5 text-xs text-[#98968F]">
              {isEasy
                ? 'ปลอดลิขสิทธิ์ 100% นำไปใส่เว็บไซต์และงานขายได้เลย'
                : '44.1 kHz · 16-bit Stereo PCM · 100% Procedural Royalty-Free'}
            </p>
          </div>
          <button
            id="btn-close-export"
            type="button"
            disabled={busy}
            onClick={() => setOpen(false)}
            className="rounded-lg p-1.5 text-[#98968F] hover:bg-white/10 hover:text-[#F2F0EB]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Seamless Loop WAV */}
          <button
            id="export-btn-loop-wav"
            type="button"
            disabled={busy}
            onClick={() => void handleLoopWav()}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#E8A33D]/50 bg-[#231F18] p-3.5 text-left transition hover:bg-[#2C261D] disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#E8A33D] text-[#101114]">
                <FileAudio className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F2F0EB]">
                  {isEasy ? 'ไฟล์วนลูปเนียนๆ ใส่เว็บ (.WAV)' : 'Seamless Loop (.WAV)'}
                </p>
                <p className="text-xs text-[#98968F]">
                  {isEasy
                    ? 'ต่อหัวท้ายไร้รอยต่อ เปิดวนหลังเว็บไม่สะดุด'
                    : 'Active pattern with reverb/delay tail wrap-around'}
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#E8A33D]" />
          </button>

          {/* Full Song WAV */}
          <button
            id="export-btn-song-wav"
            type="button"
            disabled={busy}
            onClick={() => void handleFullSongWav()}
            className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#181B21] p-3.5 text-left transition hover:border-[#3CC68B]/60 hover:bg-[#1E222A] disabled:opacity-50"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#3CC68B]/20 text-[#3CC68B]">
                <FileAudio className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#F2F0EB]">
                  {isEasy ? 'ไฟล์เพลงเต็มมีท่อนฮุก (.WAV)' : 'Full Song Arrangement (.WAV)'}
                </p>
                <p className="text-xs text-[#98968F]">
                  {isEasy
                    ? 'ครบทุกท่อนจบเพลงนุ่มนวล พร้อมใช้งาน'
                    : 'Renders full timeline with smooth fade-out'}
                </p>
              </div>
            </div>
            <Download className="h-4 w-4 shrink-0 text-[#C9C6BE]" />
          </button>

          {/* Pro-only Stems ZIP & MIDI */}
          {!isEasy && (
            <>
              <button
                id="export-btn-stems-zip"
                type="button"
                disabled={busy}
                onClick={() => void handleStemsZip()}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#181B21] p-3.5 text-left transition hover:border-[#E8A33D]/50 hover:bg-[#1E222A] disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#282C35] text-[#F5BC5B]">
                    <FileArchive className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#F2F0EB]">Individual Stems Bundle (.ZIP)</p>
                    <p className="text-xs text-[#98968F]">
                      Drums, Bass, Chords, Lead, FX WAV stems packaged cleanly
                    </p>
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 text-[#C9C6BE]" />
              </button>

              <div className="flex flex-wrap gap-1.5 px-1">
                {MIXER_CHANNELS.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSingleStem(ch.id)}
                    className="rounded-md border border-white/10 bg-[#14161B] px-2.5 py-1 font-mono text-[10px] text-[#C9C6BE] hover:border-[#E8A33D]/50 hover:text-[#F5BC5B] disabled:opacity-40"
                  >
                    {ch.label}.wav
                  </button>
                ))}
              </div>

              <button
                id="export-btn-midi"
                type="button"
                disabled={busy}
                onClick={handleMidi}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#181B21] p-3.5 text-left transition hover:border-[#3CC68B]/50 hover:bg-[#1E222A] disabled:opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#282C35] text-[#3CC68B]">
                    <FileCode2 className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#F2F0EB]">Standard MIDI File (.MID)</p>
                    <p className="text-xs text-[#98968F]">
                      Multi-track Format 1 (GM Drums Ch.10 + Bass/Chords/Lead/FX)
                    </p>
                  </div>
                </div>
                <Download className="h-4 w-4 shrink-0 text-[#C9C6BE]" />
              </button>
            </>
          )}
        </div>

        {/* Progress Bar */}
        {busy && (
          <div className="mt-4 space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#E8A33D]">{statusText}</span>
              <span className="font-mono text-[#F2F0EB]">{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#101114]">
              <div
                className="h-full rounded-full bg-[#E8A33D] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
