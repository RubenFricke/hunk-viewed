import { describe, expect, it } from 'vitest';

import showViewedStatus from './showViewedStatus.ts';
import recordStatusLine from '../test/recordStatusLine.ts';

describe('showViewedStatus', () => {
  it('identifies the selected viewed file without inspecting its presentation', () => {
    const { set, statusLine } = recordStatusLine();
    showViewedStatus(statusLine, true);

    expect(set).toEqual([
      {
        id: 'viewed',
        spans: [{ text: '✓ Viewed', tone: 'accent' }],
        alignment: 'left',
      },
    ]);
  });

  it('removes the previous viewed indication without clearing other items', () => {
    const { set, cleared, statusLine } = recordStatusLine();
    showViewedStatus(statusLine, false);

    expect(set).toEqual([]);
    expect(cleared).toEqual(['viewed']);
  });
});
