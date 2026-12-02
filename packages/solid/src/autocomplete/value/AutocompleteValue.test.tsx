import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Autocomplete } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Autocomplete.Value />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders the default input value', async () => {
    render(() => (
      <Autocomplete.Root items={['apple']} defaultValue="seed">
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value />
        </span>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('seed');
  });

  it('tracks the typed value', async () => {
    const user = userEvent.setup();
    render(() => (
      <Autocomplete.Root items={['apple']}>
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value />
        </span>
      </Autocomplete.Root>
    ));
    const input = screen.getByTestId('input');

    input.focus();
    await user.keyboard('abc');
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('abc');
  });

  it('renders static children over the value', async () => {
    render(() => (
      <Autocomplete.Root items={['apple']} defaultValue="seed">
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value>static</Autocomplete.Value>
        </span>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('static');
  });

  it('creates static children once while the value changes', async () => {
    const created = vi.fn();
    function Child() {
      created();
      return <span data-testid="child">custom</span>;
    }
    const [value, setValue] = createSignal('a');
    render(() => (
      <Autocomplete.Root items={['apple']} value={value()}>
        <Autocomplete.Input data-testid="input" />
        <Autocomplete.Value>
          <Child />
        </Autocomplete.Value>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();
    expect(screen.getByTestId('input')).toHaveValue('a');
    expect(created).toHaveBeenCalledTimes(1);

    setValue('b');
    await flushMicrotasks();
    expect(screen.getByTestId('input')).toHaveValue('b');

    expect(created).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId('child')).toHaveLength(1);
  });

  it('calls a render function with the current value', async () => {
    const [value, setValue] = createSignal('a');
    render(() => (
      <Autocomplete.Root items={['apple']} value={value()}>
        <Autocomplete.Input data-testid="input" />
        <span data-testid="value">
          <Autocomplete.Value>{(current: string) => `value: ${current}`}</Autocomplete.Value>
        </span>
      </Autocomplete.Root>
    ));
    await flushMicrotasks();
    expect(screen.getByTestId('value').textContent).toBe('value: a');

    setValue('b');
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('value: b');
  });
});
