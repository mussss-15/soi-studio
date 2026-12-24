import { useRef } from 'react';
import { Copy, FolderOpen, Save, FileUp, FileDown, Zap, Minus, Plus } from 'lucide-react';
import {
  PATTERN_SLOTS,
  type FillStyle,
  type PatternSlotId,
  type ScaleId,
  type StepCount,
} from '../../types/studio';
import { NOTE_NAMES, SCALE_DEFINITIONS } from '../../theory/scales';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

const FILL_OPTIONS: { id: FillStyle; label: string }[] = [
  { id: 'roll', label: 'Fill Roll' },
  { id: 'snare-build', label: 'Snare Build' },
  { id: 'west-coast-drop', label: 'WC Drop' },
  { id: 'cut-drop', label: 'Cut Drop' },
];

export function TransportBar() {
  const project = useStudioStore((s) => s.project);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const setBpm = useStudioStore((s) => s.setBpm);
  const setSwing = useStudioStore((s) => s.setSwing);
  const setKeyAndScale = useStudioStore((s) => s.setKeyAndScale);
  const setActivePatternSlot = useStudioStore((s) => s.setActivePatternSlot);
  const setStepsCount = useStudioStore((s) => s.setStepsCount);
  const copyPatternToSlot = useStudioStore((s) => s.copyPatternToSlot);
  const setPlaybackMode = useStudioStore((s) => s.setPlaybackMode);
  const triggerFill = useStudioStore((s) => s.triggerFill);
  const saveToLocalStorage = useStudioStore((s) => s.saveToLocalStorage);
  const loadFromLocalStorage = useStudioStore((s) => s.loadFromLocalStorage);
  const exportProjectJson = useStudioStore((s) => s.exportProjectJson);
  const importProjectJson = useStudioStore((s) => s.importProjectJson);
  const showToast = useStudioStore((s) => s.showToast);

  const tapTimesRef = useRef<number[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activePattern = project.patterns[project.activePatternSlot];

  const handleTapTempo = () => {
    const now = performance.now();
    const list = tapTimesRef.current.filter((t) => now - t < 2500);
    list.push(now);
    tapTimesRef.current = list.slice(-5);
    if (list.length >= 2) {
      let sum = 0;
      for (let i = 1; i < list.length; i++) sum += list[i] - list[i - 1];
      const avgMs = sum / (list.length - 1);
      const nextBpm = Math.round(60000 / Math.max(300, avgMs));
      setBpm(nextBpm);
    }
  };

  const handleFillClick = (style: FillStyle, label: string) => {
    if (!isPlaying) void audioEngine.start();
    triggerFill(style);
    showToast(`Triggered ${label}`, 'info');
  };

  const handleSave = () => {
    const ok = saveToLocalStorage();
    showToast(ok ? 'Project saved to browser storage' : 'Save failed', ok ? 'success' : 'warn');
  };

  const handleLoad = () => {
    const ok = loadFromLocalStorage();
    audioEngine.syncMixer();
    showToast(ok ? 'Project loaded from storage' : 'No saved project found', ok ? 'success' : 'warn');
  };

  const handleExportJson = () => {
    const json = exportProjectJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.presetId || 'soi-project'}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Project JSON exported', 'success');
  };

  const handleImportJson = async (file: File) => {
    const text = await file.text();
    const ok = importProjectJson(text);
    audioEngine.syncMixer();
    showToast(ok ? 'Project JSON imported' : 'Invalid project JSON file', ok ? 'success' : 'warn');
  };

  return (
    <div className="hw-panel flex flex-col gap-2.5 rounded-xl p-2.5 sm:p-3">
      {/* Row 1: Tempo, Swing, Key/Scale, Playback Mode, Steps */}
      <div className="flex flex-wrap items-center gap-2">
        {/* BPM + Tap Tempo */}
        <div className="hw-well flex items-center gap-1 rounded-lg px-2 py-1">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#98968F]">BPM</span>
          <button
            type="button"
            aria-label="Decrease BPM"
            onClick={() => setBpm(project.bpm - 1)}
            className="rounded p-0.5 text-[#C9C6BE] hover:bg-white/10"
          >
            <Minus className="h-3 w-3" />
          </button>
          <input
            id="pro-bpm-input"
            type="number"
            min={60}
            max={200}
            value={project.bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
            className="w-11 bg-transparent text-center font-mono text-xs font-bold text-[#F5BC5B] outline-none"
          />
          <button
            type="button"
            aria-label="Increase BPM"
            onClick={() => setBpm(project.bpm + 1)}
            className="rounded p-0.5 text-[#C9C6BE] hover:bg-white/10"
          >
            <Plus className="h-3 w-3" />
          </button>
          <button
            id="pro-tap-tempo"
            type="button"
            onClick={handleTapTempo}
            className="ml-0.5 rounded bg-[#282C35] px-1.5 py-0.5 text-[10px] font-semibold text-[#F2F0EB] transition hover:bg-[#3A404D] active:bg-[#E8A33D] active:text-[#101114]"
          >
            TAP
          </button>
        </div>

        {/* Swing */}
        <div className="hw-well flex items-center gap-2 rounded-lg px-2.5 py-1.5">
          <span className="text-[10px] font-semibold uppercase text-[#98968F]">Swing</span>
          <input
            id="pro-swing-slider"
            type="range"
            min={0}
            max={60}
            value={project.swing}
            onChange={(e) => setSwing(Number(e.target.value))}
            className="studio-slider studio-slider-compact w-16"
          />
          <span className="w-7 text-right font-mono text-[11px] text-[#F2F0EB]">{project.swing}%</span>
        </div>

        {/* Key & Scale */}
        <div className="hw-well flex items-center gap-1 rounded-lg px-2 py-1">
          <span className="text-[10px] font-semibold uppercase text-[#98968F]">Key</span>
          <select
            id="pro-key-select"
            value={project.key}
            onChange={(e) => setKeyAndScale(Number(e.target.value), project.scale)}
            className="bg-transparent font-mono text-xs font-semibold text-[#F2F0EB] outline-none"
          >
            {NOTE_NAMES.map((n, i) => (
              <option key={n} value={i} className="bg-[#17191E] text-[#F2F0EB]">
                {n}
              </option>
            ))}
          </select>
          <select
            id="pro-scale-select"
            value={project.scale}
            onChange={(e) => setKeyAndScale(project.key, e.target.value as ScaleId)}
            className="bg-transparent text-xs font-medium text-[#C9C6BE] outline-none"
          >
            {(Object.keys(SCALE_DEFINITIONS) as ScaleId[]).map((sid) => (
              <option key={sid} value={sid} className="bg-[#17191E] text-[#F2F0EB]">
                {SCALE_DEFINITIONS[sid].label}
              </option>
            ))}
          </select>
        </div>

        {/* Steps Length */}
        <div className="hw-well flex items-center gap-0.5 rounded-lg p-0.5">
          {([16, 32, 64] as StepCount[]).map((len) => (
            <button
              key={len}
              type="button"
              onClick={() => setStepsCount(len)}
              className={`rounded px-2 py-1 font-mono text-[11px] font-semibold transition ${
                activePattern.stepsCount === len
                  ? 'bg-[#E8A33D] text-[#101114]'
                  : 'text-[#98968F] hover:text-[#F2F0EB]'
              }`}
            >
              {len}
            </button>
          ))}
        </div>

        {/* Loop vs Song */}
        <div className="hw-well flex items-center gap-0.5 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setPlaybackMode('pattern')}
            className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
              project.playbackMode === 'pattern'
                ? 'bg-[#3CC68B] text-[#0E1311]'
                : 'text-[#98968F] hover:text-[#F2F0EB]'
            }`}
          >
            PAT
          </button>
          <button
            type="button"
            onClick={() => setPlaybackMode('song')}
            className={`rounded px-2 py-1 text-[11px] font-semibold transition ${
              project.playbackMode === 'song'
                ? 'bg-[#3CC68B] text-[#0E1311]'
                : 'text-[#98968F] hover:text-[#F2F0EB]'
            }`}
          >
            SONG
          </button>
        </div>

        {/* Save / Load / JSON */}
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={handleSave}
            title="Save to localStorage"
            className="flex h-7 items-center gap-1 rounded-md border border-white/10 bg-[#1F2229] px-2 text-[11px] text-[#C9C6BE] hover:bg-[#282C35] hover:text-[#F2F0EB]"
          >
            <Save className="h-3 w-3" />
            <span className="hidden xl:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={handleLoad}
            title="Load from localStorage"
            className="flex h-7 items-center gap-1 rounded-md border border-white/10 bg-[#1F2229] px-2 text-[11px] text-[#C9C6BE] hover:bg-[#282C35] hover:text-[#F2F0EB]"
          >
            <FolderOpen className="h-3 w-3" />
            <span className="hidden xl:inline">Load</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            title="Export JSON"
            className="flex h-7 items-center gap-1 rounded-md border border-white/10 bg-[#1F2229] px-2 text-[11px] text-[#C9C6BE] hover:bg-[#282C35] hover:text-[#F2F0EB]"
          >
            <FileDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import JSON"
            className="flex h-7 items-center gap-1 rounded-md border border-white/10 bg-[#1F2229] px-2 text-[11px] text-[#C9C6BE] hover:bg-[#282C35] hover:text-[#F2F0EB]"
          >
            <FileUp className="h-3 w-3" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportJson(file);
              e.target.value = '';
            }}
          />
        </div>
      </div>

      {/* Row 2: Pattern Slots (A/B/C/Fill) + Copy + Live Fill Bank */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#98968F]">
            Pattern
          </span>
          {PATTERN_SLOTS.map((slot: PatternSlotId) => (
            <button
              key={slot}
              id={`pro-pattern-slot-${slot}`}
              type="button"
              onClick={() => setActivePatternSlot(slot)}
              className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold transition ${
                project.activePatternSlot === slot
                  ? 'bg-[#E8A33D] text-[#101114]'
                  : 'bg-[#22262E] text-[#C9C6BE] hover:bg-[#2C313B]'
              }`}
            >
              {slot}
            </button>
          ))}
          <button
            type="button"
            onClick={() => {
              const target: PatternSlotId =
                project.activePatternSlot === 'A' ? 'B' : project.activePatternSlot === 'B' ? 'C' : 'A';
              copyPatternToSlot(target);
              showToast(`Copied ${project.activePatternSlot} → ${target}`, 'success');
            }}
            className="ml-1 flex items-center gap-1 rounded-md border border-white/10 bg-[#1B1E25] px-2 py-1 text-[10px] font-medium text-[#C9C6BE] hover:bg-[#282C35]"
          >
            <Copy className="h-3 w-3" />
            <span>Dup</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#DF5A49]">
            <Zap className="h-3 w-3 fill-current" />
            Fill Bank
          </span>
          {FILL_OPTIONS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => handleFillClick(f.id, f.label)}
              className="rounded-md border border-[#DF5A49]/40 bg-[#2A1B19] px-2 py-1 text-[10px] font-semibold text-[#F8CAC3] transition hover:bg-[#DF5A49] hover:text-white active:scale-95"
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
