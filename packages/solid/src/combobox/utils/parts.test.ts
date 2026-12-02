import { describe, expect, it } from 'vitest';
import { getChipNavigationKeys, getIndexAfterChipRemoval } from './parts';

describe('getChipNavigationKeys', () => {
  it('returns left/right order for ltr', () => {
    expect(getChipNavigationKeys('ltr')).toEqual(['ArrowLeft', 'ArrowRight']);
  });

  it('returns right/left order for rtl', () => {
    expect(getChipNavigationKeys('rtl')).toEqual(['ArrowRight', 'ArrowLeft']);
  });

  it('returns no index after removing the only chip', () => {
    expect(getIndexAfterChipRemoval(0, 1)).toBe(undefined);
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
