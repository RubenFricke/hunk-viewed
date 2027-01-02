/**
 * Hunk draws a pending update after the command handler gives up control. When
 * the handler writes to the status line first, as in `foldViewedFile`, React
 * draws in a microtask, which always runs before this timer. Without that
 * write, React draws in a later task, and the timer sometimes runs first.
 */
const yieldToHunk = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 0);
  });

export default yieldToHunk;
