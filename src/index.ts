import type {
  ExtensionChangeset,
  ExtensionEventContext,
  ExtensionStatusLineControls,
  HunkExtensionAPI,
} from 'hunkdiff/extension';

import announceViewedChange from './announceViewedChange.ts';
import createToggleFile, {
  type MarkingLock,
  TOGGLE_FILE_COMMAND,
} from './createToggleFile.ts';
import createToggleHunk, { TOGGLE_HUNK_COMMAND } from './createToggleHunk.ts';
import createViewedFileView from './createViewedFileView.ts';
import createViewedHighlighter from './createViewedHighlighter.ts';
import createViewedStore, { type ViewedFile } from './createViewedStore.ts';
import showHunkProgress from './showHunkProgress.ts';
import showProgress from './showProgress.ts';
import showViewedStatus from './showViewedStatus.ts';
import describeChangedFiles from './utils/describeChangedFiles.ts';
import readHunkProgressSetting from './utils/readHunkProgressSetting.ts';

const viewedExtension = (hunk: HunkExtensionAPI): void => {
  const store = createViewedStore();
  const announce = (): void => {
    announceViewedChange(hunk.events, store);
  };
  const hunkProgressEnabled = readHunkProgressSetting(hunk.config);
  const showHunks = (
    statusLine: ExtensionStatusLineControls,
    file: ViewedFile | null,
  ): void => {
    showViewedStatus(statusLine, file !== null && store.isViewed(file));
    if (hunkProgressEnabled) {
      showHunkProgress(statusLine, file ? store.hunkProgress(file) : null);
    }
  };

  hunk.registerFileView(createViewedFileView(store));
  hunk.registerLineHighlighter(createViewedHighlighter(store));
  const lock: MarkingLock = { isMarking: false };
  const toggleFile = createToggleFile({ store, announce, showHunks, lock });
  hunk.registerCommand(TOGGLE_FILE_COMMAND, toggleFile);
  hunk.registerCommand(
    TOGGLE_HUNK_COMMAND,
    createToggleHunk({ store, announce, showHunks, toggleFile, lock }),
  );

  /**
   * A load or reload brings new patches: drop the marks they changed. Only a
   * file that is still in the review is worth a notice; one that left it has
   * nothing left to look at.
   */
  const reconcile = (
    { changeset }: { readonly changeset: ExtensionChangeset },
    ctx: ExtensionEventContext,
  ): void => {
    const { changed, removed } = store.reconcile(changeset.files);
    if (changed.length > 0 || removed.length > 0) {
      announce();
    }
    if (changed.length > 0) {
      ctx.notify(describeChangedFiles(changed.length), 'info');
    }
    showProgress(ctx.statusLine, store.progress());
    showHunks(ctx.statusLine, null);
  };
  /**
   * Hunk also sends this event on every reload, just before `session_reload`
   * with the same files. A handler for both would do the work twice.
   */
  hunk.on('changeset_loaded', reconcile);
  hunk.on('selection_changed', ({ fileId }, ctx) => {
    showHunks(ctx.statusLine, fileId === null ? null : store.fileById(fileId));
  });
};

export default viewedExtension;
