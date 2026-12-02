import { describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Combobox } from '..';

describe('<Combobox.Value />', () => {
  it('creates static children once across selection changes', () => {
    const created = vi.fn();
    function Child() {
      created();
      return <span data-testid="child">custom</span>;
    }
    const [value, setValue] = createSignal<string | null>('a');
    render(() => (
      <Combobox.Root value={value()} items={['a', 'b']}>
        <Combobox.Value>
          <Child />
        </Combobox.Value>
      </Combobox.Root>
    ));
    expect(created).toHaveBeenCalledTimes(1);

    setValue('b');
    flush();
    setValue('a');
    flush();

    expect(created).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId('child')).toHaveLength(1);
  });

  it('renders the label of the selected value without children', () => {
    render(() => (
      <Combobox.Root value="b" items={['a', 'b']}>
        <span data-testid="value">
          <Combobox.Value />
        </span>
      </Combobox.Root>
    ));

    expect(screen.getByTestId('value')).toHaveTextContent('b');
  });
});
