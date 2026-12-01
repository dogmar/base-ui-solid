import { describe, expect, it } from 'vitest';
import { useComboboxFilter, useCoreFilter } from './useFilter';

describe('useComboboxFilter', () => {
  it('matches case-insensitively with contains', () => {
    const filter = useComboboxFilter({ multiple: true });
    expect(filter.contains('Banana', 'ban')).toBe(true);
    expect(filter.contains('Banana', 'xyz')).toBe(false);
  });

  it('returns true for an empty query', () => {
    const filter = useComboboxFilter({ multiple: true });
    expect(filter.contains('Banana', '')).toBe(true);
  });

  it('keeps every item visible when the query matches the current selection exactly', () => {
    const filter = useComboboxFilter({ value: 'apple' });
    expect(filter.contains('banana', 'apple')).toBe(true);
    expect(filter.contains('banana', 'appl')).toBe(false);
  });

  it('supports startsWith and endsWith', () => {
    const filter = useComboboxFilter();
    expect(filter.startsWith('Banana', 'ban')).toBe(true);
    expect(filter.startsWith('Banana', 'ana')).toBe(false);
    expect(filter.endsWith('Banana', 'ana')).toBe(true);
    expect(filter.endsWith('Banana', 'ban')).toBe(false);
  });

  it('reads options lazily so a reactive value stays current', () => {
    let selected = 'apple';
    const filter = useComboboxFilter({
      get value() {
        return selected;
      },
    });

    expect(filter.contains('banana', 'apple')).toBe(true);

    selected = 'cherry';
    expect(filter.contains('banana', 'apple')).toBe(false);
  });
});

describe('useCoreFilter', () => {
  it('uses itemToString when provided', () => {
    const filter = useCoreFilter();
    expect(filter.contains({ name: 'Banana' }, 'ban', (item: any) => item.name)).toBe(true);
  });
});
