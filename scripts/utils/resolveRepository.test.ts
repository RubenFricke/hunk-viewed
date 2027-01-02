import { describe, expect, it } from 'vitest';

import resolveRepository from './resolveRepository.ts';

describe('resolveRepository', () => {
  it('names the original repository when the variable is not set', () => {
    expect(resolveRepository(undefined)).toBe('RubenFricke/hunk-viewed');
  });

  it.each([
    'RubenFricke/hunk-viewed',
    'some-fork/hunk-viewed',
    'octo_corp/My.Hunk_viewed-2',
    'a/b',
  ])('accepts %j', (repository) => {
    expect(resolveRepository(repository)).toBe(repository);
  });

  it.each([
    '',
    ' ',
    'hunk-viewed',
    '/hunk-viewed',
    'fork/',
    'fork/hunk/viewed',
    'fork/.',
    'fork/..',
    '../hunk-viewed',
    '-fork/hunk-viewed',
    'https://github.com/fork/hunk-viewed',
    'fork/hunk-viewed@v0.1.0',
    'fork/hunk-viewed\n',
    ' fork/hunk-viewed',
    'fork/hunk viewed',
    'fork/hunk-viewed; echo injected',
    'fork/$(echo injected)',
    'fork/hunk`viewed',
  ])('refuses %j', (repository) => {
    expect(() => resolveRepository(repository)).toThrow(
      `GITHUB_REPOSITORY must be owner/name, not ${JSON.stringify(repository)}.`,
    );
  });
});
