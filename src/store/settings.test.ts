import { afterEach, expect, test, vi } from 'vitest';
import { DEFAULTS, getSettings, parseSettings, saveSettings } from './settings';

afterEach(() => vi.unstubAllGlobals());

test('parseSettings keeps valid values', () => {
  const valid = { ...DEFAULTS, cardShape: 'circle', bgColor: '#ABCDEF', cardSize: 200, showClock: true };
  expect(parseSettings(valid)).toEqual(valid);
});

test('parseSettings replaces invalid values and clamps numbers', () => {
  expect(parseSettings({
    navColor: 123, bgColor: 'red', excludedRoles: null, dataSource: 'ftp', showClock: 'yes',
    scrollSpeed: 0, cardSize: 9999, unknown: 1,
  })).toEqual({ ...DEFAULTS, scrollSpeed: 2, cardSize: 500 });
});

test.each([null, 'text', 5, []])('parseSettings(%j) returns the defaults', (raw) => {
  expect(parseSettings(raw)).toEqual(DEFAULTS);
});

test('blocked storage falls back instead of throwing', () => {
  const blocked = () => { throw new Error('blocked'); };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  expect(getSettings()).toEqual(DEFAULTS);
  expect(saveSettings(DEFAULTS)).toBe(false);
});
