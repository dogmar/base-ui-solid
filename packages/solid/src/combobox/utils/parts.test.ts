import { vi, describe, expect, it } from 'vitest';
import { clickHighlightedItem, getChipNavigationKeys, getIndexAfterChipRemoval } from './parts';
import type { ComboboxStore } from '../store';

describe('getChipNavigationKeys', () => {
  it('returns left/right order for ltr', () => {
    expect(getChipNavigationKeys('ltr')).toEqual(['ArrowLeft', 'ArrowRight']);
  });

  it('returns right/left order for rtl', () => {
    expect(getChipNavigationKeys('rtl')).toEqual(['ArrowRight', 'ArrowLeft']);
  });
});

describe('getIndexAfterChipRemoval', () => {
  it('keeps the index when removing from the middle', () => {
    expect(getIndexAfterChipRemoval(1, 4)).toBe(1);
  });

  it('moves to the previous chip when removing the last chip', () => {
    expect(getIndexAfterChipRemoval(3, 4)).toBe(2);
  });

  it('returns undefined when removing the only chip', () => {
    expect(getIndexAfterChipRemoval(0, 1)).toBeUndefined();
  });
});

describe('Combobox part utilities', () => {
  it('returns no index after removing the only chip', () => {
    expect(getIndexAfterChipRemoval(0, 1)).toBe(undefined);
  });

  it('does nothing when the highlighted item is not rendered', () => {
    const nativeEvent = new KeyboardEvent('keydown', { key: 'Enter' });
    const store = {
      context: {
        listRef: { current: [] },
        selectionEventRef: { current: null },
      },
    } as unknown as ComboboxStore;

    clickHighlightedItem(store, 1, nativeEvent);

    expect(store.context.selectionEventRef.current).toBe(null);
  });

  it('clicks the rendered highlighted item with the originating event', () => {
    const click = vi.fn();
    const nativeEvent = new KeyboardEvent('keydown', { key: 'Enter' });
    let selectionEventAtClick: Event | null = null;
    const store = {
      context: {
        listRef: { current: [{ click }] },
        selectionEventRef: { current: null },
      },
    } as unknown as ComboboxStore;
    click.mockImplementation(() => {
      selectionEventAtClick = store.context.selectionEventRef.current;
    });

    clickHighlightedItem(store, 0, nativeEvent);

    expect(click).toHaveBeenCalledOnce();
    expect(selectionEventAtClick).toBe(nativeEvent);
    expect(store.context.selectionEventRef.current).toBe(null);
  });
});
