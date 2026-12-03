import { renderWithProps, createRenderer } from '#test-utils';
import { screen } from '@solidjs/testing-library';
import { describe, expect, it } from 'vitest';
import { useComboboxFilter, useCoreFilter } from './useFilter';

describe('useComboboxFilter', () => {
  const { render: renderUpstream } = createRenderer();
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

  it('uses default options when called without arguments', async () => {
    function TestFilter() {
      const filter = useComboboxFilter();
      return <span>{String(filter.contains('Apple', 'app'))}</span>;
    }

    await renderUpstream(() => <TestFilter />);

    expect(screen.getByText('true')).not.toBe(null);
  });

  it('matches the start and end of an item label', async () => {
    function TestFilter() {
      const filter = useComboboxFilter({ locale: 'en' });
      return (
        <div>
          <span data-testid="starts-match">{String(filter.startsWith('Éclair', 'ec'))}</span>
          <span data-testid="starts-inner">{String(filter.startsWith('Éclair', 'clair'))}</span>
          <span data-testid="starts-empty">{String(filter.startsWith('Éclair', ''))}</span>
          <span data-testid="starts-longer">{String(filter.startsWith('Tea', 'teapot'))}</span>
          <span data-testid="ends-match">{String(filter.endsWith('Crème brûlée', 'BRULEE'))}</span>
          <span data-testid="ends-inner">{String(filter.endsWith('Crème brûlée', 'crème'))}</span>
          <span data-testid="ends-empty">{String(filter.endsWith('Crème brûlée', ''))}</span>
          <span data-testid="ends-longer">{String(filter.endsWith('Tea', 'iced tea'))}</span>
          <span data-testid="object-item">
            {String(filter.startsWith({ label: 'Banana' }, 'ban', (item) => item.label))}
          </span>
        </div>
      );
    }

    await renderUpstream(() => <TestFilter />);

    expect(screen.getByTestId('starts-match')).toHaveTextContent('true');
    expect(screen.getByTestId('starts-inner')).toHaveTextContent('false');
    expect(screen.getByTestId('starts-empty')).toHaveTextContent('true');
    expect(screen.getByTestId('starts-longer')).toHaveTextContent('false');
    expect(screen.getByTestId('ends-match')).toHaveTextContent('true');
    expect(screen.getByTestId('ends-inner')).toHaveTextContent('false');
    expect(screen.getByTestId('ends-empty')).toHaveTextContent('true');
    expect(screen.getByTestId('ends-longer')).toHaveTextContent('false');
    expect(screen.getByTestId('object-item')).toHaveTextContent('true');
  });

  it('filters selected and unselected items in single and multiple modes', async () => {
    function TestFilter(props: { multiple: boolean }) {
      const filter = useComboboxFilter({
        locale: 'en',
        get multiple() {
          return props.multiple;
        },
        value: 'Apple',
      });
      return (
        <div>
          <span data-testid="selected-match">{String(filter.contains('Banana', 'apple'))}</span>
          <span data-testid="item-match">{String(filter.contains('Banana', 'nan'))}</span>
        </div>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, TestFilter, { multiple: false });

    expect(screen.getByTestId('selected-match')).toHaveTextContent('true');
    expect(screen.getByTestId('item-match')).toHaveTextContent('true');

    await setProps({ multiple: true });

    expect(screen.getByTestId('selected-match')).toHaveTextContent('false');
    expect(screen.getByTestId('item-match')).toHaveTextContent('true');
  });
});

describe('useCoreFilter', () => {
  it('uses itemToString when provided', () => {
    const filter = useCoreFilter();
    expect(filter.contains({ name: 'Banana' }, 'ban', (item: any) => item.name)).toBe(true);
  });
});
