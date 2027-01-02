import type { ExtensionStatusLineControls } from 'hunkdiff/extension';

import type { ViewedProgress } from './createViewedStore.ts';

const PROGRESS_ITEM_ID = 'progress';

/** Even a count of zero keeps Hunk's status line on screen. */
const showProgress = (
  statusLine: ExtensionStatusLineControls,
  progress: ViewedProgress,
): void => {
  if (progress.viewed === 0) {
    statusLine.clear(PROGRESS_ITEM_ID);
    return;
  }

  const noun = progress.total === 1 ? 'file' : 'files';
  statusLine.set({
    id: PROGRESS_ITEM_ID,
    spans: [
      {
        text: `${progress.viewed} of ${progress.total} ${noun} viewed`,
        tone: 'accent',
      },
    ],
    alignment: 'right',
  });
};

export default showProgress;
