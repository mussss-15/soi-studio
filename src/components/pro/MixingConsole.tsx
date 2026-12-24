import { useEffect, useState } from 'react';
import { MIXER_CHANNELS, type MasterFx, type MixerChannelId } from '../../types/studio';
import { useStudioStore } from '../../store/useStudioStore';
import { audioEngine } from '../../audio/AudioEngine';
import { Visualizer } from './Visualizer';

export function MixingConsole() {
  const mixer = useStudioStore((s) => s.project.mixer);
  const masterFx = useStudioStore((s) => s.project.masterFx);
  const updateChannelMix = useStudioStore((s) => s.updateChannelMix);
  const toggleChannelMute = useStudioStore((s) => s.toggleChannelMute);
  const toggleChannelSolo = useStudioStore((s) => s.toggleChannelSolo);
  const updateMasterFx = useStudioStore((s) => s.updateMasterFx);

  const [peaks, setPeaks] = useState<Record<MixerChannelId, number>>({
    drums: 0,
    bass: 0,
    chords: 0,
    lead: 0,
    fx: 0,
  });

  useEffect(() => {
    let raf = 0;
    const poll = () => {
      setPeaks(audioEngine.getTrackPeaks());
      raf = requestAnimationFrame(poll);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, []);

  const syncAfter = () => audioEngine.syncMixer();

  return (
    <section className="hw-panel flex flex-col gap-3 rounded-xl p-3">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <h3 className="font-display text-xs font-bold uppercase tracking-wider text-[#F2F0EB]">
          Mixing Console &amp; Master Bus FX
        </h3>
        <span className="whitespace-nowrap font-mono text-[10px] text-[#3CC68B]">
          Limiter -1.2 dB
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_360px]">
        {/* 5 Channel Strips */}
        <div className="studio-scroll overflow-x-auto pb-1">
          <div className="grid min-w-[540px] grid-cols-5 gap-2">
            {MIXER_CHANNELS.map((ch) => {
              const m = mixer[ch.id];
              const peakPct = Math.min(100, Math.round(peaks[ch.id] * 100));
              return (
                <div
                  key={ch.id}
                  className="hw-well flex flex-col justify-between gap-2 rounded-lg p-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#F2F0EB]">{ch.label}</span>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          toggleChannelMute(ch.id);
                          syncAfter();
                        }}
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          m.muted
                            ? 'bg-[#DF5A49] text-white'
                            : 'bg-[#252932] text-[#98968F] hover:text-[#F2F0EB]'
                        }`}
                      >
                        M
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          toggleChannelSolo(ch.id);
                          syncAfter();
                        }}
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                          m.solo
                            ? 'bg-[#E8A33D] text-[#101114]'
                            : 'bg-[#252932] text-[#98968F] hover:text-[#F2F0EB]'
                        }`}
                      >
                        S
                      </button>
                    </div>
                  </div>

                  {/* 3-Band EQ */}
                  <div className="space-y-1 border-y border-white/5 py-1.5">
                    {(
                      [
                        { k: 'eqHigh', l: 'HI' },
                        { k: 'eqMid', l: 'MD' },
                        { k: 'eqLow', l: 'LO' },
                      ] as const
                    ).map((band) => (
                      <div key={band.k} className="flex items-center gap-1 text-[9px]">
                        <span className="w-4 font-mono text-[#7D7B74]">{band.l}</span>
                        <input
                          type="range"
                          min={-12}
                          max={12}
                          step={0.5}
                          value={m[band.k]}
                          onChange={(e) => {
                            updateChannelMix(ch.id, { [band.k]: Number(e.target.value) });
                            syncAfter();
                          }}
                          className="studio-slider studio-slider-compact"
                        />
                      </div>
                    ))}
                  </div>

                  {/* Reverb & Delay Sends */}
                  <div className="space-y-1">
                    <div className="flex items-center gap-1 text-[9px]">
                      <span className="w-6 font-mono text-[#7D7B74]">RVB</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={m.reverbSend}
                        onChange={(e) => {
                          updateChannelMix(ch.id, { reverbSend: Number(e.target.value) });
                          syncAfter();
                        }}
                        className="studio-slider studio-slider-compact studio-slider-mint"
                      />
                    </div>
                    <div className="flex items-center gap-1 text-[9px]">
                      <span className="w-6 font-mono text-[#7D7B74]">DLY</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={m.delaySend}
                        onChange={(e) => {
                          updateChannelMix(ch.id, { delaySend: Number(e.target.value) });
                          syncAfter();
                        }}
                        className="studio-slider studio-slider-compact studio-slider-mint"
                      />
                    </div>
                    <div className="flex items-center gap-1 text-[9px]">
                      <span className="w-6 font-mono text-[#7D7B74]">PAN</span>
                      <input
                        type="range"
                        min={-1}
                        max={1}
                        step={0.05}
                        value={m.pan}
                        onChange={(e) => {
                          updateChannelMix(ch.id, { pan: Number(e.target.value) });
                          syncAfter();
                        }}
                        className="studio-slider studio-slider-compact"
                      />
                    </div>
                  </div>

                  {/* Fader + Peak Meter */}
                  <div className="flex items-center justify-center gap-3 py-1">
                    <div className="flex h-[108px] w-4 items-center justify-center">
                      <input
                        aria-label={`${ch.label} volume`}
                        type="range"
                        min={0}
                        max={1}
                        step={0.02}
                        value={m.volume}
                        onChange={(e) => {
                          updateChannelMix(ch.id, { volume: Number(e.target.value) });
                          syncAfter();
                        }}
                        className="studio-fader-v !w-[100px]"
                      />
                    </div>
                    <div className="relative h-[100px] w-2.5 overflow-hidden rounded-full bg-[#0C0D10]">
                      <div
                        className="absolute bottom-0 left-0 right-0 rounded-full transition-[height] duration-75"
                        style={{
                          height: `${peakPct}%`,
                          background:
                            peakPct > 86
                              ? '#DF5A49'
                              : peakPct > 60
                                ? '#E8A33D'
                                : '#3CC68B',
                        }}
                      />
                    </div>
                  </div>
                  <div className="text-center font-mono text-[10px] text-[#C9C6BE]">
                    {Math.round(m.volume * 100)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Master Bus FX + Visualizer */}
        <div className="hw-well flex flex-col justify-between gap-2.5 rounded-lg p-3">
          <Visualizer />

          <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-[10px]">
            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#C9C6BE]">Master Vol</span>
                <span className="font-mono text-[#E8A33D]">{Math.round(masterFx.volume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.2}
                step={0.02}
                value={masterFx.volume}
                onChange={(e) => {
                  updateMasterFx({ volume: Number(e.target.value) });
                  syncAfter();
                }}
                className="studio-slider studio-slider-compact"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#C9C6BE]">Tape Warmth</span>
                <span className="font-mono text-[#E8A33D]">{Math.round(masterFx.tapeWarmth * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={masterFx.tapeWarmth}
                onChange={(e) => {
                  updateMasterFx({ tapeWarmth: Number(e.target.value) });
                  syncAfter();
                }}
                className="studio-slider studio-slider-compact studio-slider-coral"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#C9C6BE]">Comp Thresh</span>
                <span className="font-mono text-[#3CC68B]">{masterFx.compressorThreshold}dB</span>
              </div>
              <input
                type="range"
                min={-24}
                max={0}
                step={1}
                value={masterFx.compressorThreshold}
                onChange={(e) => {
                  updateMasterFx({ compressorThreshold: Number(e.target.value) });
                  syncAfter();
                }}
                className="studio-slider studio-slider-compact studio-slider-mint"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#C9C6BE]">Stereo Width</span>
                <span className="font-mono text-[#3CC68B]">{Math.round(masterFx.stereoWidth * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1.5}
                step={0.05}
                value={masterFx.stereoWidth}
                onChange={(e) => {
                  updateMasterFx({ stereoWidth: Number(e.target.value) });
                  syncAfter();
                }}
                className="studio-slider studio-slider-compact studio-slider-mint"
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between">
                <span className="text-[#C9C6BE]">Reverb Decay</span>
                <span className="font-mono text-[#C9C6BE]">{masterFx.reverbDecay.toFixed(1)}s</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={4.2}
                step={0.1}
                value={masterFx.reverbDecay}
                onChange={(e) => {
                  updateMasterFx({ reverbDecay: Number(e.target.value) });
                  syncAfter();
                }}
                className="studio-slider studio-slider-compact"
              />
            </div>

            <div className="flex items-end gap-1.5">
              <div className="flex-1">
                <div className="mb-1 flex justify-between">
                  <span className="text-[#C9C6BE]">Delay Fb</span>
                  <span className="font-mono text-[#C9C6BE]">{Math.round(masterFx.delayFeedback * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.72}
                  step={0.02}
                  value={masterFx.delayFeedback}
                  onChange={(e) => {
                    updateMasterFx({ delayFeedback: Number(e.target.value) });
                    syncAfter();
                  }}
                  className="studio-slider studio-slider-compact"
                />
              </div>
              <select
                value={masterFx.delayDivision}
                onChange={(e) => {
                  updateMasterFx({ delayDivision: e.target.value as MasterFx['delayDivision'] });
                  syncAfter();
                }}
                className="rounded bg-[#1B1E25] px-1.5 py-1 font-mono text-[10px] text-[#F5BC5B]"
              >
                <option value="1/8" className="bg-[#17191E]">1/8</option>
                <option value="3/16" className="bg-[#17191E]">3/16</option>
                <option value="1/4" className="bg-[#17191E]">1/4</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
