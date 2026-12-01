import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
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
});
