import createToggleFile, {
  type ToggleFile,
  type ToggleFileDependencies,
} from '../src/createToggleFile.ts';
import createViewedStore from '../src/createViewedStore.ts';

interface FakeDependencies extends Required<ToggleFileDependencies> {
  /** Uses the same store and the same lock as the other dependencies. */
  readonly toggleFile: ToggleFile;
  /** The number of viewed files at each announcement. */
  readonly announcements: number[];
  readonly hunkStatusCalls: (string | null)[];
}

/** A real store, and fakes that record what a toggle reports. */
const createDependencies = ({
  waitForHunk = () => Promise.resolve(),
}: { waitForHunk?: () => Promise<void> } = {}): FakeDependencies => {
  const store = createViewedStore();
  const announcements: number[] = [];
  const hunkStatusCalls: (string | null)[] = [];
  const dependencies: Required<ToggleFileDependencies> = {
    store,
    announce: () => {
      announcements.push(store.viewedFiles().length);
    },
    showHunks: (_statusLine, file) => {
      hunkStatusCalls.push(file?.path ?? null);
    },
    waitForHunk,
    lock: { isMarking: false },
  };
  return {
    ...dependencies,
    toggleFile: createToggleFile(dependencies),
    announcements,
    hunkStatusCalls,
  };
};

export default createDependencies;
