import { describe, expect, it, vi } from 'vitest';
import { applyRef, createRef, useMergedRefs, useMergedRefsN } from './refs';

describe.each([
  {
    name: 'useMergedRefs',
    merge: (ref: Parameters<typeof useMergedRefs<HTMLElement>>[0]) => useMergedRefs(ref),
  },
  {
    name: 'useMergedRefsN',
    merge: (ref: Parameters<typeof useMergedRefs<HTMLElement>>[0]) => useMergedRefsN([ref]),
  },
])('$name', ({ merge }) => {
  it('does not clear a shared object ref claimed by a replacement scope', () => {
    const shared = createRef<HTMLElement>();
    const oldRef = merge(shared);
    const nextRef = merge(shared);
    const oldElement = document.createElement('div');
    const nextElement = document.createElement('div');
    oldRef(oldElement);
    expect(shared.current).toBe(oldElement);
    nextRef(nextElement);
    expect(shared.current).toBe(nextElement);

    oldRef(null);

    expect(shared.current).toBe(nextElement);
    nextRef(null);
    expect(shared.current).toBe(null);
  });

  it('does not clear a shared callback ref claimed by a replacement scope', () => {
    const shared = vi.fn();
    const oldRef = merge(shared);
    const nextRef = merge(shared);
    const oldElement = document.createElement('div');
    const nextElement = document.createElement('div');
    applyRef(oldRef, oldElement);
    expect(shared).toHaveBeenLastCalledWith(oldElement);
    applyRef(nextRef, nextElement);
    expect(shared).toHaveBeenLastCalledWith(nextElement);
    shared.mockClear();

    oldRef(null);

    expect(shared).not.toHaveBeenCalled();
    nextRef(null);
    expect(shared).toHaveBeenCalledExactlyOnceWith(null);
  });
});
