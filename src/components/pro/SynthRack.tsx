import { useRef, useState } from 'react';
import { Upload, X } from 'lucide-react';
import {
  MELODIC_TRACKS,
  SYNTH_ENGINES,
  type MelodicTrackId,
  type SynthEngineType,
} from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';

export function SynthRack() {
  const track = useStudioStore((s) => s.selectedMelodicTrack);
  const params = useStudioStore((s) => s.project.synths[s.selectedMelodicTrack]);
  const customSamples = useStudioStore((s) => s.customSamples);
  const setSelectedMelodicTrack = useStudioStore((s) => s.setSelectedMelodicTrack);
  const updateSynth = useStudioStore((s) => s.updateSynth);
  const showToast = useStudioStore((s) => s.showToast);

  const [dragActive, setDragActive] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const customMeta = customSamples[track];

  const handleFile = async (file: File) => {
    try {
      const name = await audioEngine.loadCustomSample(track, file);
      updateSynth(track, { engine: 'custom-sample' });
      showToast(`Loaded "${name}" onto ${track}`, 'success');
    } catch {
      showToast('Could not decode audio file (.wav / .mp3)', 'warn');
    }
  };

  return (
    <section className="hw-panel flex flex-col gap-3 rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#F2F0EB]">
          Synth &amp; Sound Design
        </h3>
        <div className="hw-well flex items-center gap-0.5 rounded-lg p-0.5">
          {MELODIC_TRACKS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedMelodicTrack(t.id as MelodicTrackId)}
              className={`rounded px-1.5 py-0.5 text-[10px] font-semibold transition ${
                track === t.id ? 'bg-[#E8A33D] text-[#101114]' : 'text-[#98968F] hover:text-[#F2F0EB]'
              }`}
            >
              {t.label.split(' ')[0]}
            </button>
          ))}
        </div>
      </div>

      {/* Engine Selector */}
      <div className="hw-well rounded-lg p-2.5">
        <label htmlFor="synth-engine-select" className="mb-1 block text-[10px] uppercase tracking-wider text-[#98968F]">
          Engine Model
        </label>
        <select
          id="synth-engine-select"
          value={params.engine}
          onChange={(e) => updateSynth(track, { engine: e.target.value as SynthEngineType })}
          className="w-full rounded-md border border-white/10 bg-[#1B1E25] px-2.5 py-1.5 text-xs font-semibold text-[#F5BC5B] outline-none"
        >
          {SYNTH_ENGINES.map((eng) => (
            <option key={eng.id} value={eng.id} className="bg-[#17191E] text-[#F2F0EB]">
              {eng.label}
            </option>
          ))}
        </select>
        <p className="mt-1.5 text-[10px] text-[#98968F]">
          {SYNTH_ENGINES.find((e) => e.id === params.engine)?.hint}
        </p>
      </div>

      {/* ADSR Envelope */}
      <div className="hw-well rounded-lg p-2.5">
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#98968F]">
          ADSR Envelope
        </p>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {[
            { key: 'attack' as const, label: 'Attack', min: 0.002, max: 0.8, step: 0.005, fmt: (v: number) => `${Math.round(v * 1000)}ms` },
            { key: 'decay' as const, label: 'Decay', min: 0.03, max: 1.5, step: 0.01, fmt: (v: number) => `${Math.round(v * 1000)}ms` },
            { key: 'sustain' as const, label: 'Sustain', min: 0.05, max: 1, step: 0.02, fmt: (v: number) => `${Math.round(v * 100)}%` },
            { key: 'release' as const, label: 'Release', min: 0.03, max: 2.0, step: 0.02, fmt: (v: number) => `${v.toFixed(2)}s` },
          ].map((ctl) => (
            <div key={ctl.key}>
              <div className="mb-1 flex justify-between text-[10px]">
                <span className="text-[#C9C6BE]">{ctl.label}</span>
                <span className="font-mono text-[#E8A33D]">{ctl.fmt(params[ctl.key])}</span>
              </div>
              <input
                type="range"
                min={ctl.min}
                max={ctl.max}
                step={ctl.step}
                value={params[ctl.key]}
                onChange={(e) => updateSynth(track, { [ctl.key]: Number(e.target.value) })}
                className="studio-slider studio-slider-compact"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Filter */}
      <div className="hw-well rounded-lg p-2.5">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-[#98968F]">Filter</p>
          <div className="flex gap-1">
            {(['lowpass', 'highpass'] as const).map((ft) => (
              <button
                key={ft}
                type="button"
                onClick={() => updateSynth(track, { filterType: ft })}
                className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                  params.filterType === ft
                    ? 'bg-[#3CC68B] text-[#0E1311]'
                    : 'bg-[#22262E] text-[#98968F]'
                }`}
              >
                {ft === 'lowpass' ? 'LP' : 'HP'}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="mb-1 flex justify-between text-[10px]">
              <span className="text-[#C9C6BE]">Cutoff</span>
              <span className="font-mono text-[#3CC68B]">
                {params.cutoff >= 1000 ? `${(params.cutoff / 1000).toFixed(1)}kHz` : `${Math.round(params.cutoff)}Hz`}
              </span>
            </div>
            <input
              type="range"
              min={150}
              max={16000}
              step={50}
              value={params.cutoff}
              onChange={(e) => updateSynth(track, { cutoff: Number(e.target.value) })}
              className="studio-slider studio-slider-compact studio-slider-mint"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-[10px]">
              <span className="text-[#C9C6BE]">Resonance</span>
              <span className="font-mono text-[#3CC68B]">{params.resonance.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={12}
              step={0.1}
              value={params.resonance}
              onChange={(e) => updateSynth(track, { resonance: Number(e.target.value) })}
              className="studio-slider studio-slider-compact studio-slider-mint"
            />
          </div>
        </div>
      </div>

      {/* Glide, Detune, Chorus, Octave / Transpose */}
      <div className="hw-well grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg p-2.5">
        <div>
          <div className="mb-1 flex justify-between text-[10px]">
            <span className="text-[#C9C6BE]">Glide</span>
            <span className="font-mono text-[#F5BC5B]">{Math.round(params.glide * 1000)}ms</span>
          </div>
          <input
            type="range"
            min={0}
            max={0.22}
            step={0.005}
            value={params.glide}
            onChange={(e) => updateSynth(track, { glide: Number(e.target.value) })}
            className="studio-slider studio-slider-compact"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[10px]">
            <span className="text-[#C9C6BE]">Detune</span>
            <span className="font-mono text-[#F5BC5B]">{params.detune}ct</span>
          </div>
          <input
            type="range"
            min={0}
            max={35}
            step={1}
            value={params.detune}
            onChange={(e) => updateSynth(track, { detune: Number(e.target.value) })}
            className="studio-slider studio-slider-compact"
          />
        </div>
        <div>
          <div className="mb-1 flex justify-between text-[10px]">
            <span className="text-[#C9C6BE]">Chorus</span>
            <span className="font-mono text-[#F5BC5B]">{Math.round(params.chorus * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={params.chorus}
            onChange={(e) => updateSynth(track, { chorus: Number(e.target.value) })}
            className="studio-slider studio-slider-compact"
          />
        </div>
        <div className="flex items-end justify-between gap-1.5">
          <div className="flex-1">
            <span className="block text-[9px] text-[#98968F]">Oct</span>
            <select
              value={params.octave}
              onChange={(e) => updateSynth(track, { octave: Number(e.target.value) })}
              className="w-full rounded bg-[#1B1E25] px-1.5 py-1 font-mono text-[11px] text-[#F2F0EB]"
            >
              {[-2, -1, 0, 1, 2].map((o) => (
                <option key={o} value={o} className="bg-[#17191E]">{o >= 0 ? `+${o}` : o}</option>
              ))}
            </select>
          </div>
          <div className="flex-1">
            <span className="block text-[9px] text-[#98968F]">Semi</span>
            <select
              value={params.transpose}
              onChange={(e) => updateSynth(track, { transpose: Number(e.target.value) })}
              className="w-full rounded bg-[#1B1E25] px-1.5 py-1 font-mono text-[11px] text-[#F2F0EB]"
            >
              {Array.from({ length: 25 }, (_, i) => i - 12).map((s) => (
                <option key={s} value={s} className="bg-[#17191E]">{s >= 0 ? `+${s}` : s}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Custom Sample Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        className={`flex items-center justify-between gap-2 rounded-lg border border-dashed p-2.5 text-[11px] transition ${
          dragActive
            ? 'border-[#E8A33D] bg-[#242019]'
            : 'border-white/15 bg-[#121418]'
        }`}
      >
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#C9C6BE]">
            {customMeta ? customMeta.fileName : 'Custom Sample Slot (.wav / .mp3)'}
          </p>
          <p className="text-[10px] text-[#7D7B74]">
            {customMeta ? 'Pitched chromatically across Piano Roll' : 'Drop audio file or click Upload'}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {customMeta && (
            <button
              type="button"
              onClick={() => {
                audioEngine.clearCustomSample(track);
                updateSynth(track, { engine: 'fm-rhodes' });
              }}
              className="rounded p-1.5 text-[#DF5A49] hover:bg-[#DF5A49]/15"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1 rounded-md bg-[#282C35] px-2.5 py-1.5 text-[10px] font-semibold text-[#F2F0EB] hover:bg-[#363B47]"
          >
            <Upload className="h-3 w-3 text-[#E8A33D]" />
            <span>Load</span>
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="audio/wav,audio/mpeg,audio/mp3,audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
            e.target.value = '';
          }}
        />
      </div>
    </section>
  );
}
