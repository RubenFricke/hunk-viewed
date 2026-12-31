import { describe, expect, it } from 'vitest';

import parseReleases from './parseReleases.ts';

describe('parseReleases', () => {
  it('distinguishes an empty page from a failed read', () => {
    expect(parseReleases('[[]]').size).toBe(0);
    expect(() => parseReleases('')).toThrow();
    expect(() => parseReleases('[]')).toThrow();
    expect(() => parseReleases('[[],{"message":"Forbidden"}]')).toThrow();
    expect(() => parseReleases('[[{"tag_name":"v0.1.0"}]]')).toThrow();
  });
});
