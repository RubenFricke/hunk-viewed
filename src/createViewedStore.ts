import type { ExtensionDiffFile } from 'hunkdiff/extension';

import parseHunks, { type ParsedHunk } from './utils/parseHunks.ts';

export type ViewedFile = Pick<ExtensionDiffFile, 'id' | 'path' | 'patch'>;

export interface ViewedProgress {
  readonly viewed: number;
  readonly total: number;
}

/** The paths whose marks a reload dropped, by reason. */
interface DroppedMarks {
  /** Still in the review, but the changes in the file differ. */
  readonly changed: readonly string[];
  /** No longer in the review. */
  readonly removed: readonly string[];
}

export interface ViewedStore {
  readonly isViewed: (file: ViewedFile) => boolean;
  readonly mark: (file: ViewedFile) => void;
  readonly unmark: (file: ViewedFile) => void;
  readonly reconcile: (files: readonly ViewedFile[]) => DroppedMarks;
  readonly progress: () => ViewedProgress;
  readonly viewedFiles: () => readonly ViewedFile[];
  readonly fileById: (id: string) => ViewedFile | null;
  /** The hunks of a file, in the order Hunk indexes them. */
  readonly hunksOf: (file: ViewedFile) => readonly ParsedHunk[];
  /** True for every hunk of a viewed file. */
  readonly isHunkViewed: (file: ViewedFile, index: number) => boolean;
  readonly markHunk: (file: ViewedFile, index: number) => void;
  readonly unmarkHunk: (file: ViewedFile, index: number) => void;
  readonly clearHunks: (file: ViewedFile) => void;
  readonly hunkProgress: (file: ViewedFile) => ViewedProgress;
}

interface CachedPatch {
  readonly patch: string;
  changeKey?: string;
  hunks?: readonly ParsedHunk[];
}

/**
 * Nothing is written to disk, like Hunk's own review notes. Marks are keyed by
 * path, because Hunk renumbers file ids when a reload adds or drops a file. A
 * mark holds the change key of the patch it was set on, so it no longer counts
 * once the changes in the file differ. A hunk mark works the same way with the
 * key of one hunk.
 */
const createViewedStore = (): ViewedStore => {
  const parsedByPath = new Map<string, CachedPatch>();

  const cachedPatch = (file: ViewedFile): CachedPatch => {
    const cached = parsedByPath.get(file.path);
    if (cached?.patch === file.patch) {
      return cached;
    }

    const entry = { patch: file.patch };
    parsedByPath.set(file.path, entry);
    return entry;
  };
  const hunksOf = (file: ViewedFile): readonly ParsedHunk[] => {
    const cached = cachedPatch(file);
    cached.hunks ??= parseHunks(cached.patch);
    return cached.hunks;
  };
  /**
   * A patch without hunks, such as a binary file, is its own key: its `index`
   * line is then the only sign that the file changed.
   */
  const changeKeyOf = (file: ViewedFile): string => {
    const cached = cachedPatch(file);
    cached.changeKey ??=
      hunksOf(file)
        .map((hunk) => hunk.key)
        .join() || cached.patch;
    return cached.changeKey;
  };

  const changeKeysByPath = new Map<string, string>();
  const hunkKeysByPath = new Map<string, Set<string>>();
  let files: readonly ViewedFile[] = [];

  const isViewed = (file: ViewedFile): boolean => {
    const markedKey = changeKeysByPath.get(file.path);
    return markedKey !== undefined && markedKey === changeKeyOf(file);
  };
  const hunkKey = (file: ViewedFile, index: number): string | undefined =>
    hunksOf(file)[index]?.key;
  const isHunkViewed = (file: ViewedFile, index: number): boolean => {
    if (isViewed(file)) {
      return true;
    }
    const key = hunkKey(file, index);
    return (
      key !== undefined && (hunkKeysByPath.get(file.path)?.has(key) ?? false)
    );
  };

  return {
    isViewed,
    mark: (file) => {
      changeKeysByPath.set(file.path, changeKeyOf(file));
    },
    unmark: (file) => {
      changeKeysByPath.delete(file.path);
    },
    reconcile: (nextFiles) => {
      files = nextFiles;
      const filesByPath = new Map(nextFiles.map((file) => [file.path, file]));
      const changed: string[] = [];
      const removed: string[] = [];
      for (const path of changeKeysByPath.keys()) {
        const file = filesByPath.get(path);
        if (!file) {
          removed.push(path);
        } else if (!isViewed(file)) {
          changed.push(path);
        }
      }
      for (const path of [...changed, ...removed]) {
        changeKeysByPath.delete(path);
      }
      for (const [path, keys] of hunkKeysByPath) {
        const file = filesByPath.get(path);
        if (!file) {
          hunkKeysByPath.delete(path);
          continue;
        }
        const current = new Set(hunksOf(file).map((hunk) => hunk.key));
        for (const key of keys) {
          if (!current.has(key)) {
            keys.delete(key);
          }
        }
      }
      for (const path of parsedByPath.keys()) {
        if (!filesByPath.has(path)) {
          parsedByPath.delete(path);
        }
      }
      return { changed, removed };
    },
    viewedFiles: () => files.filter(isViewed),
    progress: () => ({
      viewed: files.filter(isViewed).length,
      total: files.length,
    }),
    fileById: (id) => files.find((file) => file.id === id) ?? null,
    hunksOf,
    isHunkViewed,
    markHunk: (file, index) => {
      const key = hunkKey(file, index);
      if (key === undefined) {
        return;
      }
      let keys = hunkKeysByPath.get(file.path);
      if (!keys) {
        keys = new Set();
        hunkKeysByPath.set(file.path, keys);
      }
      keys.add(key);
    },
    unmarkHunk: (file, index) => {
      const key = hunkKey(file, index);
      if (key !== undefined) {
        hunkKeysByPath.get(file.path)?.delete(key);
      }
    },
    clearHunks: (file) => {
      hunkKeysByPath.delete(file.path);
    },
    hunkProgress: (file) => {
      const hunks = hunksOf(file);
      return {
        viewed: hunks.filter((_, index) => isHunkViewed(file, index)).length,
        total: hunks.length,
      };
    },
  };
};

export default createViewedStore;
