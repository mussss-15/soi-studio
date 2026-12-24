import { beforeEach, describe, expect, it } from 'vitest';
import { useStudioStore } from '../src/store/useStudioStore';

describe('Easy <-> Pro real-time state sync & store operations', () => {
  beforeEach(() => {
    useStudioStore.getState().applyPreset('velvet-2000s-rnb');
    useStudioStore.setState({ historyPast: [], historyFuture: [], isPlaying: false, mode: 'easy' });
  });

  it('switches between Easy and Pro modes without stopping active playback', () => {
    useStudioStore.getState().setPlaying(true);
    useStudioStore.getState().setMode('pro');
    expect(useStudioStore.getState().mode).toBe('pro');
    expect(useStudioStore.getState().isPlaying).toBe(true);
    useStudioStore.getState().setMode('easy');
    expect(useStudioStore.getState().mode).toBe('easy');
    expect(useStudioStore.getState().isPlaying).toBe(true);
  });

  it('syncs Easy Mode drumPunch and spaceWarmth macros directly into Pro Mode mixer and master FX', () => {
    const beforeDrumVol = useStudioStore.getState().project.mixer.drums.volume;
    useStudioStore.getState().setDrumPunch(10);
    const soft = useStudioStore.getState().project;
    expect(soft.easyMacros.drumPunch).toBe(10);
    expect(soft.mixer.drums.volume).toBeLessThan(beforeDrumVol);
    expect(soft.mixer.drums.eqHigh).toBeLessThan(0);

    useStudioStore.getState().setSpaceWarmth(95);
    const lush = useStudioStore.getState().project;
    expect(lush.mixer.chords.reverbSend).toBeGreaterThan(0.65);
    expect(lush.masterFx.reverbDecay).toBeGreaterThan(3.0);
  });

  it('supports Undo/Redo and JSON project round-trip', () => {
    useStudioStore.getState().toggleDrumStep('kick', 1);
    expect(useStudioStore.getState().project.patterns.B.drums.kick[1].active).toBe(true);

    useStudioStore.getState().undo();
    expect(useStudioStore.getState().project.patterns.B.drums.kick[1].active).toBe(false);

    useStudioStore.getState().redo();
    expect(useStudioStore.getState().project.patterns.B.drums.kick[1].active).toBe(true);

    const exported = useStudioStore.getState().exportProjectJson();
    useStudioStore.getState().applyPreset('newgen-thai-jerk');
    expect(useStudioStore.getState().project.presetId).toBe('newgen-thai-jerk');

    const ok = useStudioStore.getState().importProjectJson(exported);
    expect(ok).toBe(true);
    expect(useStudioStore.getState().project.presetId).toBe('velvet-2000s-rnb');
    expect(useStudioStore.getState().project.patterns.B.drums.kick[1].active).toBe(true);
  });
});
