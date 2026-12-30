// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { useSFX } from '../useSFX';

describe('useSFX config', () => {
  const sfx = useSFX();
  const original = sfx.getConfig();

  afterEach(() => {
    sfx.setConfig(original);
    localStorage.clear();
  });

  it('clamps volume between 0 and 1 and persists preferences to localStorage', () => {
    sfx.setConfig({ enabled: false, volume: 1.7 });
    expect(sfx.getConfig()).toEqual({ enabled: false, volume: 1 });

    expect(JSON.parse(localStorage.getItem('sl-habits-sfx')!)).toEqual({
      enabled: false,
      volume: 1,
    });

    sfx.setConfig({ volume: -0.5 });
    expect(sfx.getConfig().volume).toBe(0);
  });

  it('returns a copy so callers cannot mutate the shared config', () => {
    sfx.setConfig({ enabled: true, volume: 0.4 });
    const copy = sfx.getConfig();
    copy.enabled = false;
    copy.volume = 0.9;
    expect(sfx.getConfig()).toEqual({ enabled: true, volume: 0.4 });
  });
});
