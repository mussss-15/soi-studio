import { describe, expect, it } from 'vitest';
import { STUDIO_PRESETS } from '../src/presets/presets';
import { MIXER_CHANNELS, PATTERN_SLOTS } from '../src/types/studio';

describe('research-backed preset library', () => {
  it('contains 7 balanced presets covering chill web BGM through West Coast & Jerk', () => {
    expect(STUDIO_PRESETS).toHaveLength(7);

    // At least 3 gentle/chill web-BGM presets with drumPunch <= 40
    const chillPresets = STUDIO_PRESETS.filter((p) => p.project.easyMacros.drumPunch <= 40);
    expect(chillPresets.length).toBeGreaterThanOrEqual(3);

    // At least 2 bouncy/swag presets with drumPunch >= 70
    const bouncyPresets = STUDIO_PRESETS.filter((p) => p.project.easyMacros.drumPunch >= 70);
    expect(bouncyPresets.length).toBeGreaterThanOrEqual(2);
  });

  it('has valid pattern slots, notes, drums, mixer channels, and arrangements in every preset', () => {
    for (const preset of STUDIO_PRESETS) {
      const { project } = preset;
      expect(project.bpm).toBeGreaterThanOrEqual(80);
      expect(project.bpm).toBeLessThanOrEqual(185);
      expect(project.arrangement.length).toBeGreaterThanOrEqual(4);

      for (const ch of MIXER_CHANNELS) {
        expect(project.mixer[ch.id]).toBeDefined();
      }

      for (const slot of PATTERN_SLOTS) {
        const pat = project.patterns[slot];
        expect(pat).toBeDefined();
        expect(pat.drums.kick.length).toBe(pat.stepsCount);
      }

      // Main hook slot B must contain active drums, chords, bass, and lead
      const hook = project.patterns.B;
      const kickCount = hook.drums.kick.filter((s) => s.active).length;
      expect(kickCount).toBeGreaterThan(0);
      expect(hook.melodic.chords.length).toBeGreaterThan(0);
      expect(hook.melodic.bass.length).toBeGreaterThan(0);
      expect(hook.melodic.lead.length).toBeGreaterThan(0);
    }
  });
});
