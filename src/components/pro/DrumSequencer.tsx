import { useRef } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import { DRUM_LANES, type DrumLaneId } from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

export function DrumSequencer() {
  const project = useStudioStore((s) => s.project);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const currentStep = useStudioStore((s) => s.currentStep);
  const selectedLane = useStudioStore((s) => s.selectedDrumLane);
  const selectedStep = useStudioStore((s) => s.selectedStepIndex);
  const customSamples = useStudioStore((s) => s.customSamples);
  const setSelectedDrumLane = useStudioStore((s) => s.setSelectedDrumLane);
  const setSelectedStepIndex = useStudioStore((s) => s.setSelectedStepIndex);
  const toggleDrumStep = useStudioStore((s) => s.toggleDrumStep);
  const updateDrumStep = useStudioStore((s) => s.updateDrumStep);
  const clearDrumLane = useStudioStore((s) => s.clearDrumLane);
  const showToast = useStudioStore((s) => s.showToast);

  const uploadTargetRef = useRef<DrumLaneId | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pattern = project.patterns[project.activePatternSlot];
  const stepsCount = pattern.stepsCount;
  const activeStepData =
    pattern.drums[selectedLane][Math.min(selectedStep, stepsCount - 1)] ??
    pattern.drums.kick[0];

  const handleUpload = async (file: File) => {
    const lane = uploadTargetRef.current;
    if (!lane) return;
    try {
      const name = await audioEngine.loadCustomSample(lane, file);
      showToast(`Loaded ${name} on ${lane}`, 'success');
    } catch {
      showToast('Failed to decode audio file (.wav/.mp3)', 'warn');
    }
  };

  return (
    <section className="hw-panel flex flex-col gap-2.5 rounded-xl p-3">
      {/* Header + Selected Step Inspector */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#F2F0EB]">
            Drum Sequencer
          </h3>
          <span className="rounded bg-[#22262E] px-1.5 py-0.5 font-mono text-[10px] text-[#E8A33D]">
            {project.activePatternSlot} · {stepsCount} steps
          </span>
        </div>

        {/* Step Inspector */}
        <div className="hw-well flex flex-wrap items-center gap-3 rounded-lg px-2.5 py-1 text-[10px]">
          <span className="font-mono font-semibold text-[#F5BC5B]">
            {DRUM_LANES.find((l) => l.id === selectedLane)?.short} #{selectedStep + 1}
          </span>

          <label className="flex items-center gap-1.5 text-[#98968F]">
            <span>Vel</span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.02}
              value={activeStepData.velocity}
              onChange={(e) =>
                updateDrumStep(selectedLane, selectedStep, { velocity: Number(e.target.value) })
              }
              className="studio-slider studio-slider-compact w-14"
            />
            <span className="w-7 font-mono text-[#F2F0EB]">
              {Math.round(activeStepData.velocity * 100)}%
            </span>
          </label>

          <div className="flex items-center gap-1 text-[#98968F]">
            <span>Roll</span>
            {([1, 2, 3, 4] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => updateDrumStep(selectedLane, selectedStep, { ratchet: r })}
                className={`rounded px-1.5 py-0.5 font-mono font-bold transition ${
                  activeStepData.ratchet === r
                    ? 'bg-[#DF5A49] text-white'
                    : 'bg-[#22262E] text-[#C9C6BE] hover:bg-[#313744]'
                }`}
              >
                {r}x
              </button>
            ))}
          </div>

          <label className="flex items-center gap-1.5 text-[#98968F]">
            <span>Prob</span>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={activeStepData.probability}
              onChange={(e) =>
                updateDrumStep(selectedLane, selectedStep, { probability: Number(e.target.value) })
              }
              className="studio-slider studio-slider-compact studio-slider-mint w-12"
            />
            <span className="w-7 font-mono text-[#F2F0EB]">{activeStepData.probability}%</span>
          </label>
        </div>
      </div>

      {/* Scrollable Grid Container */}
      <div className="studio-scroll overflow-x-auto rounded-lg border border-white/6 bg-[#121418] p-2">
        <div className="min-w-max space-y-1">
          {/* Step Numbers Ruler */}
          <div className="flex items-center gap-1">
            <div className="sticky left-0 z-10 w-[132px] shrink-0 bg-[#121418] pr-2 text-[9px] uppercase tracking-wider text-[#6D6B65]">
              Lane / Sample
            </div>
            <div className="flex gap-1">
              {Array.from({ length: stepsCount }, (_, i) => {
                const isBarStart = i % 16 === 0;
                const isBeatStart = i % 4 === 0;
                const isPlayhead = isPlaying && currentStep % stepsCount === i;
                return (
                  <div
                    key={i}
                    className={`w-7 shrink-0 text-center font-mono text-[9px] ${
                      isPlayhead
                        ? 'font-bold text-[#3CC68B]'
                        : isBarStart
                          ? 'font-bold text-[#E8A33D]'
                          : isBeatStart
                            ? 'text-[#C9C6BE]'
                            : 'text-[#5A5954]'
                    } ${i > 0 && i % 4 === 0 ? 'ml-1' : ''}`}
                  >
                    {i + 1}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 8 Drum Lanes */}
          {DRUM_LANES.map((lane) => {
            const steps = pattern.drums[lane.id];
            const isSelectedLane = selectedLane === lane.id;
            const customMeta = customSamples[lane.id];
            return (
              <div key={lane.id} className="flex items-center gap-1">
                {/* Sticky Lane Header */}
                <div
                  className={`sticky left-0 z-10 flex w-[132px] shrink-0 items-center justify-between gap-1 rounded-md border px-1.5 py-1 ${
                    isSelectedLane
                      ? 'border-[#E8A33D]/50 bg-[#1D1B17]'
                      : 'border-white/5 bg-[#17191E]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedDrumLane(lane.id);
                      void audioEngine.auditionDrum(lane.id, 0.85);
                    }}
                    className="min-w-0 flex-1 truncate text-left text-[11px] font-semibold text-[#F2F0EB] hover:text-[#F5BC5B]"
                    title={`Audition ${lane.label}`}
                  >
                    {lane.label}
                    {customMeta && (
                      <span className="ml-1 text-[9px] text-[#3CC68B]">•</span>
                    )}
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      title={customMeta ? `Replace sample (${customMeta.fileName})` : 'Upload .wav/.mp3 sample'}
                      onClick={() => {
                        uploadTargetRef.current = lane.id;
                        fileRef.current?.click();
                      }}
                      className="rounded p-1 text-[#98968F] hover:bg-white/10 hover:text-[#E8A33D]"
                    >
                      <Upload className="h-2.5 w-2.5" />
                    </button>
                    {customMeta && (
                      <button
                        type="button"
                        title="Remove custom sample"
                        onClick={() => {
                          audioEngine.clearCustomSample(lane.id);
                          showToast(`Cleared custom sample on ${lane.label}`, 'info');
                        }}
                        className="rounded p-1 text-[#DF5A49] hover:bg-[#DF5A49]/20"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      title={`Clear ${lane.label}`}
                      onClick={() => clearDrumLane(lane.id)}
                      className="rounded p-1 text-[#98968F] hover:bg-white/10 hover:text-[#DF5A49]"
                    >
                      <Trash2 className="h-2.5 w-2.5" />
                    </button>
                  </div>
                </div>

                {/* Step Buttons */}
                <div className="flex gap-1">
                  {steps.slice(0, stepsCount).map((cell, idx) => {
                    const isPlayhead = isPlaying && currentStep % stepsCount === idx;
                    const isFocused = isSelectedLane && selectedStep === idx;
                    const isAltBeat = Math.floor(idx / 4) % 2 === 1;
                    const alpha = cell.active ? 0.42 + cell.velocity * 0.58 : 1;

                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          toggleDrumStep(lane.id, idx);
                          if (!cell.active) void audioEngine.auditionDrum(lane.id, cell.velocity);
                        }}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setSelectedDrumLane(lane.id);
                          setSelectedStepIndex(idx);
                        }}
                        title={`${lane.label} Step ${idx + 1} (${Math.round(cell.velocity * 100)}%, ${cell.ratchet}x, ${cell.probability}%)`}
                        style={
                          cell.active
                            ? {
                                opacity: alpha,
                              }
                            : undefined
                        }
                        className={`relative h-7 w-7 shrink-0 rounded-[5px] border transition ${
                          idx > 0 && idx % 4 === 0 ? 'ml-1' : ''
                        } ${
                          cell.active
                            ? lane.id === 'kick' || lane.id === 'snare' || lane.id === 'clap'
                              ? 'border-[#F5BC5B]/70 bg-[#E8A33D]'
                              : 'border-[#54DBA1]/60 bg-[#3CC68B]'
                            : isAltBeat
                              ? 'border-white/5 bg-[#1B1E25] hover:bg-[#252A34]'
                              : 'border-white/5 bg-[#16181E] hover:bg-[#21252E]'
                        } ${
                          isPlayhead
                            ? 'ring-2 ring-[#3CC68B] ring-offset-1 ring-offset-[#121418]'
                            : isFocused
                              ? 'ring-1 ring-[#F5BC5B]'
                              : ''
                        }`}
                      >
                        {cell.active && cell.ratchet > 1 && (
                          <span className="absolute right-0.5 top-0 font-mono text-[8px] font-bold leading-tight text-[#101114]">
                            {cell.ratchet}x
                          </span>
                        )}
                        {cell.active && cell.probability < 100 && (
                          <span className="absolute bottom-0.5 left-0.5 h-1 w-1 rounded-full bg-[#101114]/80" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="audio/wav,audio/mpeg,audio/mp3,audio/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleUpload(file);
          e.target.value = '';
        }}
      />
    </section>
  );
}
