import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Combobox } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestCombobox(props: { rootProps?: any; children?: JSX.Element }): JSX.Element {
  return (
    <Combobox.Root {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>{props.children}</Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

describe('<Combobox.Item />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders with role option and an id derived from the root id', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, id: 'fruits' }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const options = screen.getAllByRole('option');
    expect(options[0].id).toBe('fruits-0');
    expect(options[1].id).toBe('fruits-1');
  });

  it('marks the selected item with aria-selected and data-selected', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, defaultValue: 'b' }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const selected = screen.getByText('b');
    await waitFor(() => {
      expect(selected).toHaveAttribute('aria-selected', 'true');
    });
    expect(selected).toHaveAttribute('data-selected');
    expect(screen.getByText('a')).toHaveAttribute('aria-selected', 'false');
  });

  it('renders the ItemIndicator only for the selected item', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, defaultValue: 'b' }}>
        <Combobox.Item value="a">
          a
          <Combobox.ItemIndicator data-testid="indicator-a" />
        </Combobox.Item>
        <Combobox.Item value="b">
          b
          <Combobox.ItemIndicator data-testid="indicator-b" />
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator-a')).toBeNull();
    expect(screen.getByTestId('indicator-b')).toBeInTheDocument();
  });

  it('calls a custom onClick handler alongside selection', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const onValueChange = vi.fn();
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, onValueChange }}>
        <Combobox.Item value="a" onClick={onClick}>
          a
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    await user.click(screen.getByText('a'));
    await flushMicrotasks();

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('respects an explicit index prop', async () => {
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true, id: 'fruits' }}>
        <Combobox.Item value="a" index={0}>
          a
        </Combobox.Item>
        <Combobox.Item value="b" index={1}>
          b
        </Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    expect(screen.getByText('a').id).toBe('fruits-0');
    expect(screen.getByText('b').id).toBe('fruits-1');
  });

  it('highlights on pointer hover', async () => {
    const user = userEvent.setup();
    render(() => (
      <TestCombobox rootProps={{ defaultOpen: true }}>
        <Combobox.Item value="a">a</Combobox.Item>
        <Combobox.Item value="b">b</Combobox.Item>
      </TestCombobox>
    ));
    await flushMicrotasks();

    const option = screen.getByText('b');
    await user.hover(option);
    await flushMicrotasks();

    await waitFor(() => {
      expect(option).toHaveAttribute('data-highlighted');
    });
  });
});
