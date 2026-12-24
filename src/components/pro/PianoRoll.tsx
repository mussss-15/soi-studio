import { useRef, useState } from 'react';
import { Keyboard, Lock, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import {
  MELODIC_TRACKS,
  type ChordQuality,
  type MelodicTrackId,
  type MidiNote,
} from '../../types/studio';
import { isNoteInScale, midiToNoteName, snapToScale } from '../../theory/scales';
import { buildChordStamp, CHORD_STAMP_LIST } from '../../theory/chords';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';
import { TouchKeyboard } from './TouchKeyboard';

const MIN_MIDI = 36; // C2
const MAX_MIDI = 84; // C6
const PITCHES = Array.from({ length: MAX_MIDI - MIN_MIDI + 1 }, (_, i) => MAX_MIDI - i);
const ROW_H = 18;

export function PianoRoll() {
  const project = useStudioStore((s) => s.project);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const currentStep = useStudioStore((s) => s.currentStep);
  const track = useStudioStore((s) => s.selectedMelodicTrack);
  const setSelectedMelodicTrack = useStudioStore((s) => s.setSelectedMelodicTrack);
  const addMidiNote = useStudioStore((s) => s.addMidiNote);
  const addMidiNotesBatch = useStudioStore((s) => s.addMidiNotesBatch);
  const updateMidiNote = useStudioStore((s) => s.updateMidiNote);
  const removeMidiNote = useStudioStore((s) => s.removeMidiNote);
  const clearMelodicTrack = useStudioStore((s) => s.clearMelodicTrack);

  const [scaleLock, setScaleLock] = useState(true);
  const [chordStamp, setChordStamp] = useState<ChordQuality | 'off'>('off');
  const [zoom, setZoom] = useState(1);
  const [showKeyboard, setShowKeyboard] = useState(true);
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const dragRef = useRef<{
    type: 'move' | 'resize';
    note: MidiNote;
    startX: number;
    startY: number;
    origStep: number;
    origPitch: number;
    origDur: number;
  } | null>(null);

  const pattern = project.patterns[project.activePatternSlot];
  const stepsCount = pattern.stepsCount;
  const notes = pattern.melodic[track];
  const stepW = Math.round(28 * zoom);

  const handleCellClick = (pitch: number, step: number) => {
    const safePitch = scaleLock ? snapToScale(pitch, project.key, project.scale) : pitch;
    if (chordStamp !== 'off') {
      const chordPitches = buildChordStamp(safePitch, chordStamp).map((p) =>
        scaleLock ? snapToScale(p, project.key, project.scale) : p
      );
      const unique = Array.from(new Set(chordPitches));
      addMidiNotesBatch(
        track,
        unique.map((p) => ({
          pitch: p,
          startStep: step,
          durationSteps: Math.min(4, stepsCount - step),
          velocity: 0.65,
        }))
      );
      unique.forEach((p) => void audioEngine.auditionNote(track, p, 0.35));
    } else {
      addMidiNote(track, {
        pitch: safePitch,
        startStep: step,
        durationSteps: Math.min(2, stepsCount - step),
        velocity: 0.76,
      });
      void audioEngine.auditionNote(track, safePitch, 0.28);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dxSteps = Math.round((e.clientX - d.startX) / stepW);
    if (d.type === 'resize') {
      const nextDur = Math.max(1, Math.min(stepsCount - d.origStep, d.origDur + dxSteps));
      if (nextDur !== d.note.durationSteps) {
        updateMidiNote(track, d.note.id, { durationSteps: nextDur });
      }
    } else {
      const dyRows = Math.round((e.clientY - d.startY) / ROW_H);
      const nextStep = Math.max(0, Math.min(stepsCount - 1, d.origStep + dxSteps));
      const rawPitch = Math.max(MIN_MIDI, Math.min(MAX_MIDI, d.origPitch - dyRows));
      const nextPitch = scaleLock ? snapToScale(rawPitch, project.key, project.scale) : rawPitch;
      if (nextStep !== d.note.startStep || nextPitch !== d.note.pitch) {
        updateMidiNote(track, d.note.id, { startStep: nextStep, pitch: nextPitch });
      }
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <section className="hw-panel flex flex-col gap-2 rounded-xl p-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#F2F0EB]">
            Piano Roll
          </h3>
          <div className="hw-well flex items-center gap-0.5 rounded-lg p-0.5">
            {MELODIC_TRACKS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedMelodicTrack(t.id as MelodicTrackId)}
                className={`rounded px-2 py-1 text-[10px] font-semibold transition ${
                  track === t.id
                    ? 'bg-[#E8A33D] text-[#101114]'
                    : 'text-[#98968F] hover:text-[#F2F0EB]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Scale Lock */}
          <button
            type="button"
            onClick={() => setScaleLock((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold transition ${
              scaleLock
                ? 'border-[#3CC68B]/60 bg-[#172821] text-[#3CC68B]'
                : 'border-white/10 bg-[#1F2229] text-[#98968F]'
            }`}
          >
            <Lock className="h-3 w-3" />
            <span>Scale Lock</span>
          </button>

          {/* Chord Stamp Tool */}
          <select
            aria-label="Chord Stamp Tool"
            value={chordStamp}
            onChange={(e) => setChordStamp(e.target.value as ChordQuality | 'off')}
            className="rounded-md border border-white/10 bg-[#1F2229] px-2 py-1 text-[10px] font-semibold text-[#F5BC5B] outline-none"
          >
            <option value="off" className="bg-[#17191E]">Draw Note</option>
            {CHORD_STAMP_LIST.map((cq) => (
              <option key={cq} value={cq} className="bg-[#17191E]">
                Stamp {cq}
              </option>
            ))}
          </select>

          {/* Zoom */}
          <button
            type="button"
            title="Zoom out"
            onClick={() => setZoom((z) => Math.max(0.75, z - 0.25))}
            className="rounded-md border border-white/10 bg-[#1F2229] p-1 text-[#C9C6BE] hover:bg-[#282C35]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Zoom in"
            onClick={() => setZoom((z) => Math.min(2, z + 0.25))}
            className="rounded-md border border-white/10 bg-[#1F2229] p-1 text-[#C9C6BE] hover:bg-[#282C35]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          {/* Keyboard Toggle */}
          <button
            type="button"
            onClick={() => setShowKeyboard((v) => !v)}
            className={`flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-semibold ${
              showKeyboard
                ? 'border-[#E8A33D]/50 bg-[#252019] text-[#F5BC5B]'
                : 'border-white/10 bg-[#1F2229] text-[#98968F]'
            }`}
          >
            <Keyboard className="h-3 w-3" />
            <span className="hidden sm:inline">Keys</span>
          </button>

          <button
            type="button"
            title="Clear track notes"
            onClick={() => clearMelodicTrack(track)}
            className="rounded-md border border-white/10 bg-[#1F2229] p-1 text-[#98968F] hover:text-[#DF5A49]"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Piano Roll Grid */}
      <div
        className="studio-scroll relative max-h-[300px] overflow-auto rounded-lg border border-white/6 bg-[#101216]"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div
          className="relative flex"
          style={{ width: 52 + stepsCount * stepW, height: PITCHES.length * ROW_H }}
        >
          {/* Sticky Pitch Keys */}
          <div className="sticky left-0 z-20 w-[52px] shrink-0 border-r border-white/10 bg-[#15171C]">
            {PITCHES.map((midi) => {
              const inScale = isNoteInScale(midi, project.key, project.scale);
              const isRoot = ((midi - project.key) % 12 + 12) % 12 === 0;
              return (
                <button
                  key={midi}
                  type="button"
                  onClick={() => void audioEngine.auditionNote(track, midi, 0.28)}
                  style={{ height: ROW_H }}
                  className={`flex w-full items-center justify-end border-b border-white/5 pr-1.5 font-mono text-[9px] transition hover:bg-[#E8A33D]/25 ${
                    isRoot
                      ? 'bg-[#292319] font-bold text-[#F5BC5B]'
                      : inScale
                        ? 'text-[#D6D3CB]'
                        : 'bg-[#101216] text-[#5B5A55]'
                  }`}
                >
                  {midiToNoteName(midi)}
                </button>
              );
            })}
          </div>

          {/* Note Grid Area */}
          <div className="relative flex-1" style={{ width: stepsCount * stepW }}>
            {/* Rows */}
            {PITCHES.map((midi, rowIdx) => {
              const inScale = isNoteInScale(midi, project.key, project.scale);
              const isRoot = ((midi - project.key) % 12 + 12) % 12 === 0;
              return (
                <div
                  key={midi}
                  style={{ top: rowIdx * ROW_H, height: ROW_H }}
                  className={`absolute left-0 right-0 flex border-b border-white/[0.04] ${
                    isRoot
                      ? 'bg-[#E8A33D]/[0.07]'
                      : inScale
                        ? 'bg-[#FFFFFF]/[0.025]'
                        : 'bg-black/25'
                  }`}
                >
                  {Array.from({ length: stepsCount }, (_, s) => (
                    <div
                      key={s}
                      onClick={() => handleCellClick(midi, s)}
                      style={{ width: stepW }}
                      className={`h-full shrink-0 cursor-crosshair border-r ${
                        s % 16 === 0
                          ? 'border-r-white/15'
                          : s % 4 === 0
                            ? 'border-r-white/[0.07]'
                            : 'border-r-white/[0.025]'
                      } hover:bg-[#E8A33D]/15`}
                    />
                  ))}
                </div>
              );
            })}

            {/* Playhead */}
            {isPlaying && (
              <div
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-0.5 bg-[#3CC68B]"
                style={{ left: (currentStep % stepsCount) * stepW }}
              />
            )}

            {/* Notes */}
            {notes.map((n) => {
              const rowIdx = MAX_MIDI - n.pitch;
              if (rowIdx < 0 || rowIdx >= PITCHES.length) return null;
              const isSel = selectedNoteId === n.id;
              return (
                <div
                  key={n.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSelectedNoteId(n.id);
                    e.currentTarget.setPointerCapture(e.pointerId);
                    dragRef.current = {
                      type: 'move',
                      note: n,
                      startX: e.clientX,
                      startY: e.clientY,
                      origStep: n.startStep,
                      origPitch: n.pitch,
                      origDur: n.durationSteps,
                    };
                    void audioEngine.auditionNote(track, n.pitch, 0.22);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    removeMidiNote(track, n.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    removeMidiNote(track, n.id);
                  }}
                  style={{
                    left: n.startStep * stepW + 1,
                    top: rowIdx * ROW_H + 1,
                    width: Math.max(12, n.durationSteps * stepW - 2),
                    height: ROW_H - 2,
                    opacity: 0.55 + n.velocity * 0.45,
                  }}
                  className={`absolute z-10 flex cursor-grab items-center justify-between rounded-[3px] border px-1 select-none active:cursor-grabbing ${
                    isSel
                      ? 'border-white bg-[#F5BC5B] text-[#101114]'
                      : track === 'bass'
                        ? 'border-[#54DBA1]/70 bg-[#3CC68B] text-[#0E1311]'
                        : 'border-[#F5BC5B]/70 bg-[#E8A33D] text-[#101114]'
                  }`}
                  title={`${midiToNoteName(n.pitch)} · double-click or right-click to delete`}
                >
                  <span className="truncate font-mono text-[8px] font-bold">
                    {midiToNoteName(n.pitch)}
                  </span>
                  <div
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      dragRef.current = {
                        type: 'resize',
                        note: n,
                        startX: e.clientX,
                        startY: e.clientY,
                        origStep: n.startStep,
                        origPitch: n.pitch,
                        origDur: n.durationSteps,
                      };
                    }}
                    className="h-full w-1.5 cursor-ew-resize rounded-r bg-black/25 hover:bg-black/50"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Velocity Bar Lane */}
      <div className="hw-well flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[10px]">
        <span className="text-[#98968F]">
          {selectedNoteId
            ? 'Selected Note Velocity'
            : 'Click grid to draw · Drag to move · Double-click to delete'}
        </span>
        {selectedNoteId && notes.find((n) => n.id === selectedNoteId) && (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.02}
              value={notes.find((n) => n.id === selectedNoteId)!.velocity}
              onChange={(e) =>
                updateMidiNote(track, selectedNoteId, { velocity: Number(e.target.value) })
              }
              className="studio-slider studio-slider-compact w-24"
            />
            <button
              type="button"
              onClick={() => {
                removeMidiNote(track, selectedNoteId);
                setSelectedNoteId(null);
              }}
              className="rounded bg-[#DF5A49]/20 px-1.5 py-0.5 font-semibold text-[#DF5A49] hover:bg-[#DF5A49] hover:text-white"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {showKeyboard && <TouchKeyboard />}
    </section>
  );
}
