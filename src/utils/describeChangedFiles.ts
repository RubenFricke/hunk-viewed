/** A count, not names, because a notice has room for one line only. */
const describeChangedFiles = (count: number): string =>
  count === 1
    ? '1 file has changed since viewed'
    : `${count} files have changed since viewed`;

export default describeChangedFiles;
