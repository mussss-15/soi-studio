import { Plus, Trash2, Repeat } from 'lucide-react';
import {
  MIXER_CHANNELS,
  PATTERN_SLOTS,
  type MixerChannelId,
  type PatternSlotId,
  type SectionType,
} from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';

const SECTIONS: SectionType[] = ['Intro', 'Verse', 'Hook', 'Bridge', 'Outro'];

export function ArrangementTimeline() {
  const project = useStudioStore((s) => s.project);
  const isPlaying = useStudioStore((s) => s.isPlaying);
  const currentBlockIndex = useStudioStore((s) => s.currentBlockIndex);
  const addBlock = useStudioStore((s) => s.addArrangementBlock);
  const updateBlock = useStudioStore((s) => s.updateArrangementBlock);
  const removeBlock = useStudioStore((s) => s.removeArrangementBlock);
  const setLoopMarkers = useStudioStore((s) => s.setLoopMarkers);
  const setPlaybackMode = useStudioStore((s) => s.setPlaybackMode);

  const totalBars = project.arrangement.reduce((sum, b) => sum + b.bars, 0);

  const toggleBlockMute = (blockId: string, ch: MixerChannelId, currentMuted: MixerChannelId[] = []) => {
    const exists = currentMuted.includes(ch);
    const next = exists ? currentMuted.filter((c) => c !== ch) : [...currentMuted, ch];
    updateBlock(blockId, { mutedChannels: next });
  };

  return (
    <section className="hw-panel flex flex-col gap-2.5 rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#F2F0EB]">
            Arrangement Timeline
          </h3>
          <span className="whitespace-nowrap rounded bg-[#22262E] px-1.5 py-0.5 font-mono text-[10px] text-[#C9C6BE]">
            {project.arrangement.length} blocks · {totalBars} bars
          </span>
          <button
            type="button"
            onClick={() => setPlaybackMode(project.playbackMode === 'song' ? 'pattern' : 'song')}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded px-2 py-0.5 text-[10px] font-semibold ${
              project.playbackMode === 'song'
                ? 'bg-[#3CC68B] text-[#0E1311]'
                : 'bg-[#22262E] text-[#98968F]'
            }`}
          >
            <Repeat className="h-2.5 w-2.5" />
            <span>{project.playbackMode === 'song' ? 'Playing Song' : 'Song Mode'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[10px]">
          <label className="flex items-center gap-1 text-[#98968F]">
            <span>Loop</span>
            <select
              value={project.loopStartBlock}
              onChange={(e) => setLoopMarkers(Number(e.target.value), project.loopEndBlock)}
              className="rounded bg-[#1B1E25] px-1.5 py-0.5 font-mono text-[#F5BC5B]"
            >
              {project.arrangement.map((b, i) => (
                <option key={b.id} value={i} className="bg-[#17191E]">
                  #{i + 1} {b.section}
                </option>
              ))}
            </select>
            <span>–</span>
            <select
              value={project.loopEndBlock}
              onChange={(e) => setLoopMarkers(project.loopStartBlock, Number(e.target.value))}
              className="rounded bg-[#1B1E25] px-1.5 py-0.5 font-mono text-[#F5BC5B]"
            >
              {project.arrangement.map((b, i) => (
                <option key={b.id} value={i} className="bg-[#17191E]">
                  #{i + 1} {b.section}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => addBlock('Verse', 'A', 4)}
            className="flex items-center gap-1 rounded-md bg-[#E8A33D] px-2.5 py-1 text-[10px] font-bold text-[#101114] hover:bg-[#F5BC5B]"
          >
            <Plus className="h-3 w-3" />
            <span>Add Block</span>
          </button>
        </div>
      </div>

      {/* Scrollable Blocks Row */}
      <div className="studio-scroll overflow-x-auto pb-1">
        <div className="flex min-w-max gap-2">
          {project.arrangement.map((blk, idx) => {
            const inLoop = idx >= project.loopStartBlock && idx <= project.loopEndBlock;
            const isNowPlaying = isPlaying && project.playbackMode === 'song' && currentBlockIndex === idx;
            return (
              <div
                key={blk.id}
                className={`flex w-[168px] shrink-0 flex-col gap-1.5 rounded-lg border p-2 transition ${
                  isNowPlaying
                    ? 'border-[#3CC68B] bg-[#14221D]'
                    : inLoop
                      ? 'border-[#E8A33D]/40 bg-[#1B1C20]'
                      : 'border-white/8 bg-[#131519] opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[9px] text-[#98968F]">#{idx + 1}</span>
                  <select
                    value={blk.section}
                    onChange={(e) => updateBlock(blk.id, { section: e.target.value as SectionType })}
                    className="rounded bg-[#242832] px-1.5 py-0.5 text-[10px] font-bold text-[#F2F0EB] outline-none"
                  >
                    {SECTIONS.map((s) => (
                      <option key={s} value={s} className="bg-[#17191E]">{s}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={project.arrangement.length <= 1}
                    onClick={() => removeBlock(blk.id)}
                    className="rounded p-0.5 text-[#98968F] hover:text-[#DF5A49] disabled:opacity-30"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <select
                    value={blk.patternSlot}
                    onChange={(e) => updateBlock(blk.id, { patternSlot: e.target.value as PatternSlotId })}
                    className="flex-1 rounded bg-[#121418] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F5BC5B]"
                  >
                    {PATTERN_SLOTS.map((ps) => (
                      <option key={ps} value={ps} className="bg-[#17191E]">Pat {ps}</option>
                    ))}
                  </select>
                  <select
                    value={blk.bars}
                    onChange={(e) => updateBlock(blk.id, { bars: Number(e.target.value) })}
                    className="rounded bg-[#121418] px-1.5 py-0.5 font-mono text-[10px] text-[#C9C6BE]"
                  >
                    {[1, 2, 4, 8].map((n) => (
                      <option key={n} value={n} className="bg-[#17191E]">{n}b</option>
                    ))}
                  </select>
                </div>

                {/* Per-block quick mute toggles */}
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {MIXER_CHANNELS.map((ch) => {
                    const isMuted = blk.mutedChannels?.includes(ch.id) ?? false;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => toggleBlockMute(blk.id, ch.id, blk.mutedChannels)}
                        title={isMuted ? `Unmute ${ch.label} in block` : `Mute ${ch.label} in block`}
                        className={`rounded px-1 py-0.5 font-mono text-[8px] font-bold uppercase ${
                          isMuted
                            ? 'bg-[#DF5A49]/25 text-[#F49A8E] line-through'
                            : 'bg-[#262A34] text-[#C9C6BE]'
                        }`}
                      >
                        {ch.label.slice(0, 2)}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
