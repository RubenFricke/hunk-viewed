import { describe, expect, it } from 'vitest';

import parseReleases from './parseReleases.ts';

describe('parseReleases', () => {
  it('keeps drafts and published releases across pages', () => {
    const releases = parseReleases(
      JSON.stringify([
        [{ tag_name: 'v0.2.0', draft: true }],
        [{ tag_name: 'v0.1.0', draft: false }],
      ]),
    );

    expect(releases.get('v0.2.0')).toBe('draft');
    expect(releases.get('v0.1.0')).toBe('published');
  });

  it('distinguishes an empty page from a failed read', () => {
    expect(parseReleases('[[]]').size).toBe(0);
    expect(() => parseReleases('')).toThrow();
    expect(() => parseReleases('[]')).toThrow();
    expect(() => parseReleases('[[],{"message":"Forbidden"}]')).toThrow();
    expect(() => parseReleases('[[{"tag_name":"v0.1.0"}]]')).toThrow();
  });
});
