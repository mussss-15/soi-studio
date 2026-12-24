import { useState } from 'react';
import { LayoutGrid, Music, Sliders, AudioWaveform, ListMusic } from 'lucide-react';
import { TransportBar } from './TransportBar';
import { DrumSequencer } from './DrumSequencer';
import { PianoRoll } from './PianoRoll';
import { SynthRack } from './SynthRack';
import { MixingConsole } from './MixingConsole';
import { ArrangementTimeline } from './ArrangementTimeline';

type MobileTab = 'drums' | 'piano' | 'synth' | 'mixer' | 'arrange';

const MOBILE_TABS: { id: MobileTab; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'drums', label: 'Drums', icon: LayoutGrid },
  { id: 'piano', label: 'Piano', icon: Music },
  { id: 'synth', label: 'Synth', icon: AudioWaveform },
  { id: 'mixer', label: 'Mixer', icon: Sliders },
  { id: 'arrange', label: 'Arrange', icon: ListMusic },
];

export function ProModeView() {
  const [mobileTab, setMobileTab] = useState<MobileTab>('drums');

  return (
    <main className="mx-auto max-w-[1600px] space-y-3 px-2.5 py-3 pb-14 sm:px-4">
      <TransportBar />

      {/* Mobile Tabbed Drawer Switcher (< 1024px) */}
      <div className="lg:hidden">
        <div className="hw-panel mb-3 grid grid-cols-5 gap-1 rounded-xl p-1">
          {MOBILE_TABS.map((t) => {
            const Icon = t.icon;
            const active = mobileTab === t.id;
            return (
              <button
                key={t.id}
                id={`pro-tab-${t.id}`}
                type="button"
                onClick={() => setMobileTab(t.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-2 text-[10px] font-semibold transition ${
                  active
                    ? 'bg-[#E8A33D] text-[#101114]'
                    : 'text-[#98968F] hover:text-[#F2F0EB]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {mobileTab === 'drums' && <DrumSequencer />}
        {mobileTab === 'piano' && <PianoRoll />}
        {mobileTab === 'synth' && <SynthRack />}
        {mobileTab === 'mixer' && <MixingConsole />}
        {mobileTab === 'arrange' && <ArrangementTimeline />}
      </div>

      {/* Desktop Full Multi-Pane DAW Layout (>= 1024px) */}
      <div className="hidden space-y-3 lg:block">
        <ArrangementTimeline />

        <div className="grid grid-cols-[minmax(0,1fr)_340px] gap-3">
          <div className="min-w-0 space-y-3">
            <DrumSequencer />
            <PianoRoll />
          </div>
          <div className="min-w-0 lg:sticky lg:top-16 lg:self-start">
            <SynthRack />
          </div>
        </div>

        <MixingConsole />
      </div>
    </main>
  );
}
