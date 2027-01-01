import type {
  ExtensionStatusItem,
  ExtensionStatusLineControls,
} from 'hunkdiff/extension';

interface RecordedStatusLine {
  readonly set: ExtensionStatusItem[];
  readonly cleared: string[];
  readonly statusLine: ExtensionStatusLineControls;
}

/** A fake status line that records every item it sets and every id it clears. */
const recordStatusLine = (): RecordedStatusLine => {
  const set: ExtensionStatusItem[] = [];
  const cleared: string[] = [];
  return {
    set,
    cleared,
    statusLine: {
      set: (item) => {
        set.push(item);
      },
      clear: (id) => {
        cleared.push(id);
      },
    },
  };
};

export default recordStatusLine;
