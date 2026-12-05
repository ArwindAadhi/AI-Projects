import { describe, expect, it } from 'vitest';
import { hapticsService } from '../hapticsService';
import { speechService } from '../speechService';

describe('Phase 1 Services (Speech & Haptics)', () => {
  it('degrades gracefully in non-browser node environment', () => {
    expect(speechService.isSupported()).toBe(false);
    expect(() => speechService.speakCountdown(3)).not.toThrow();
    expect(() =>
      speechService.speakBallOutcome({ isWicket: false, runsScored: 6, outcome: 'RUNS' })
    ).not.toThrow();
    expect(() => speechService.speakMatchResult('PLAYER')).not.toThrow();

    expect(hapticsService.isSupported()).toBe(false);
    expect(hapticsService.ballReveal()).toBe(false);
    expect(hapticsService.boundary()).toBe(false);
    expect(hapticsService.wicket()).toBe(false);
    expect(hapticsService.victory()).toBe(false);
  });

  it('respects reducedMotion and disabled settings for haptics', () => {
    hapticsService.configure({ hapticsEnabled: true, reducedMotion: true });
    expect(hapticsService.boundary()).toBe(false);

    hapticsService.configure({ hapticsEnabled: false, reducedMotion: false });
    expect(hapticsService.wicket()).toBe(false);
  });
});
