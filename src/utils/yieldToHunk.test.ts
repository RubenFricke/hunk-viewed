import { afterEach, describe, expect, it, vi } from 'vitest';

import yieldToHunk from './yieldToHunk.ts';

describe('yieldToHunk', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves on a timer, after microtasks and a setImmediate', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout'] });
    const order: string[] = [];
    const yielded = yieldToHunk().then(() => {
      order.push('hunk');
    });
    await new Promise((resolve) => {
      setImmediate(resolve);
    });
    order.push('immediate');
    vi.advanceTimersByTime(0);
    await yielded;

    expect(order).toEqual(['immediate', 'hunk']);
  });
});
