import { describe, expect, it } from 'vitest';

import showHunkProgress from './showHunkProgress.ts';
import recordStatusLine from '../test/recordStatusLine.ts';

describe('showHunkProgress', () => {
  it('counts the hunks of a file that is partly viewed', () => {
    const { set, statusLine } = recordStatusLine();
    showHunkProgress(statusLine, { viewed: 1, total: 3 });

    expect(set).toEqual([
      {
        id: 'hunks',
        spans: [{ text: '1 of 3 hunks viewed', tone: 'accent' }],
        alignment: 'left',
        priority: -1,
      },
    ]);
  });

  it('says nothing for a file with no hunk viewed', () => {
    const { set, cleared, statusLine } = recordStatusLine();
    showHunkProgress(statusLine, { viewed: 0, total: 3 });

    expect(set).toEqual([]);
    expect(cleared).toEqual(['hunks']);
  });

  it('says nothing for a file with every hunk viewed', () => {
    const { set, cleared, statusLine } = recordStatusLine();
    showHunkProgress(statusLine, { viewed: 3, total: 3 });

    expect(set).toEqual([]);
    expect(cleared).toEqual(['hunks']);
  });

  it('says nothing without a file', () => {
    const { cleared, statusLine } = recordStatusLine();
    showHunkProgress(statusLine, null);

    expect(cleared).toEqual(['hunks']);
  });
});
