import {
  popupConformanceTests,
  popupListConformanceTests,
  hiddenInputSizeTests,
  hiddenInputTypeTests,
  isJSDOM,
  createRenderer,
  act,
} from '#test-utils';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSignal, flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';

import userEvent from '@testing-library/user-event';

import { Select } from '..';

import { Form } from '../../form';

import { Field } from '../../field';

import { REASONS } from '../../internals/reasons';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

interface TestSelectProps {
  rootProps?: Select.Root.Props<string> | undefined;
  triggerProps?: Select.Trigger.Props | undefined;
}

function BasicSelect(props: TestSelectProps): JSX.Element {
  return (
    <Select.Root {...(props.rootProps ?? {})}>
      <Select.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        <Select.Value data-testid="value" />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner data-testid="positioner">
          <Select.Popup data-testid="popup">
            <Select.Item value="a">a</Select.Item>
            <Select.Item value="b">b</Select.Item>
            <Select.Item value="c">c</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

describe('<Select.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('open state', () => {
    it('opens the popup when the trigger is clicked', async () => {
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByRole('listbox')).toBeNull();

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('opens the popup with ArrowDown and highlights an item', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('opens the popup with Enter', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{Enter}');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('closes the popup when Escape is pressed', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('closes the popup on outside pointerdown', async () => {
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      fireEvent.pointerDown(document.body);
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('prop: defaultOpen', () => {
    it('renders the popup initially open', async () => {
      render(() => <BasicSelect rootProps={{ defaultOpen: true }} />);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('should open the select by default', async () => {
      await renderUpstream(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const listbox = screen.getByRole('listbox', { hidden: false });
      expect(listbox).toBeVisible();
      // `listbox` is implicitly vertical.
      expect(listbox).not.toHaveAttribute('aria-orientation');
    });

    it('should select an item and close when clicked while opened by default', async () => {
      const handleValueChange = vi.fn();

      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen onValueChange={handleValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      expect(screen.queryByRole('listbox')).toBeVisible();

      const optionB = screen.getByRole('option', { name: 'b' });

      fireEvent.mouseMove(optionB);
      await user.click(optionB);
      await flushMicrotasks();

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toBe('b');

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
    });
  });

  describe('prop: open (controlled)', () => {
    it('follows the controlled open prop', async () => {
      const [open, setOpen] = createSignal(false);
      render(() => (
        <Select.Root open={open()}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      expect(screen.queryByRole('listbox')).toBeNull();

      setOpen(true);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      setOpen(false);
      await flushMicrotasks();
      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('prop: onOpenChange', () => {
    it('reports open changes with reason details', async () => {
      const onOpenChange = vi.fn();
      const user = userEvent.setup();
      render(() => <BasicSelect rootProps={{ onOpenChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalledTimes(1);
      expect(onOpenChange.mock.calls[0][0]).toBe(true);
      expect(onOpenChange.mock.calls[0][1].reason).toBe(REASONS.triggerPress);

      await user.keyboard('{Escape}');
      await flushMicrotasks();

      expect(onOpenChange).toHaveBeenCalledTimes(2);
      expect(onOpenChange.mock.calls[1][0]).toBe(false);
      expect(onOpenChange.mock.calls[1][1].reason).toBe(REASONS.escapeKey);
    });
  });

  describe('prop: defaultValue', () => {
    it('selects the item by default', async () => {
      render(() => <BasicSelect rootProps={{ defaultValue: 'b' }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });

    it('should select the item by default', async () => {
      await renderUpstream(() => (
        <Select.Root defaultValue="b">
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);

      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
  });

  describe('prop: value', () => {
    it('selects the item specified by the value prop', async () => {
      render(() => <BasicSelect rootProps={{ value: 'b' }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
      expect(screen.getByRole('option', { name: 'a', hidden: false })).not.toHaveAttribute(
        'data-selected',
      );
    });

    it('updates the selected item when the value prop changes', async () => {
      const [value, setValue] = createSignal<string | null>('a');
      render(() => (
        <Select.Root value={value()}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'a', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );

      setValue('b');
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
      expect(screen.getByRole('option', { name: 'a', hidden: false })).not.toHaveAttribute(
        'data-selected',
      );
    });

    it('does not update the internal value if the controlled value prop does not change', async () => {
      const onValueChange = vi.fn();
      render(() => <BasicSelect rootProps={{ value: 'a', onValueChange }} />);

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveTextContent('a');

      fireEvent.click(trigger);
      await flushMicrotasks();

      const optionB = screen.getByRole('option', { name: 'b' });
      fireEvent.click(optionB);
      await flushMicrotasks();

      expect(onValueChange.mock.calls.length).toBe(0);
      expect(trigger).toHaveTextContent('a');
    });

    it('should select the item specified by the value prop', async () => {
      await renderUpstream(() => (
        <Select.Root value="b">
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);

      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });

    it('selects the controlled value when the popup is mounted on the initial render', async () => {
      await renderUpstream(() => (
        <Select.Root defaultOpen value="b">
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      expect(screen.getByRole('option', { name: 'b', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
      expect(screen.getByRole('option', { name: 'a', hidden: false })).not.toHaveAttribute(
        'data-selected',
      );
    });

    it('should not update the internal value if the controlled value prop does not change', async () => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root value="a" onValueChange={onValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveTextContent('a');

      await user.click(trigger);
      await user.click(await screen.findByRole('option', { name: 'b' }));

      expect(onValueChange).toHaveBeenCalledOnce();
      expect(onValueChange.mock.calls[0][0]).toBe('b');
      expect(trigger).toHaveTextContent('a');

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });

      await user.click(trigger);

      expect(await screen.findByRole('option', { name: 'a' })).toHaveAttribute('data-selected');
      expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-selected');
    });
  });

  describe('prop: onValueChange', () => {
    it('is called with the new value and event details when an item is clicked', async () => {
      const onValueChange = vi.fn();
      const user = userEvent.setup();
      render(() => <BasicSelect rootProps={{ onValueChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      await user.click(screen.getByRole('option', { name: 'b' }));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0][0]).toBe('b');
      expect(onValueChange.mock.calls[0][1].reason).toBe(REASONS.itemPress);
    });

    it('keeps the uncontrolled value when the change event is canceled', async () => {
      const onValueChange = vi.fn((_value: string | null, eventDetails: any) => {
        eventDetails.cancel();
      });
      const user = userEvent.setup();
      render(() => <BasicSelect rootProps={{ defaultValue: 'a', onValueChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      await user.click(screen.getByRole('option', { name: 'b' }));
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(trigger).toHaveTextContent('a');
    });
  });

  describe('item selection', () => {
    it('selects an item on click and closes the popup', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      await user.click(screen.getByRole('option', { name: 'c' }));
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
      expect(trigger).toHaveTextContent('c');
    });

    it('does not select a disabled item', async () => {
      const onValueChange = vi.fn();
      render(() => (
        <Select.Root onValueChange={onValueChange}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b" disabled>
                  b
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await flushMicrotasks();

      const optionB = screen.getByRole('option', { name: 'b' });
      expect(optionB).toHaveAttribute('data-disabled', '');
      expect(optionB).toHaveAttribute('aria-disabled', 'true');

      fireEvent.click(optionB);
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).toBeVisible();
    });

    it('selects the highlighted item with Enter', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect />);
      const trigger = screen.getByTestId('trigger');

      trigger.focus();
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();

      // Opening with ArrowDown highlights the first item; another ArrowDown moves to the second.
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();
      await user.keyboard('{Enter}');
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
      expect(trigger).toHaveTextContent('b');
    });
  });

  describe('typeahead', () => {
    it('changes the value when typing on a closed trigger', async () => {
      const user = userEvent.setup();
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="alpha">
                  <Select.ItemText>alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="beta">
                  <Select.ItemText>beta</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      trigger.focus();
      // Wait for the focus-driven force mount that renders the hidden items.
      await flushMicrotasks();
      await waitFor(() => {
        expect(screen.getByText('beta')).not.toBeNull();
      });

      await user.keyboard('b');
      await flushMicrotasks();

      expect(screen.getByTestId('value')).toHaveTextContent('beta');
    });

    it('highlights the matching item when typing while open', async () => {
      const user = userEvent.setup();
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="alpha">
                  <Select.ItemText>alpha</Select.ItemText>
                </Select.Item>
                <Select.Item value="beta">
                  <Select.ItemText>beta</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await flushMicrotasks();

      const listbox = screen.getByRole('listbox');
      (listbox as HTMLElement).focus();
      await user.keyboard('b');
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'beta' })).toHaveAttribute(
          'data-highlighted',
          '',
        );
      });
    });

    it('matches an item by its label when the rendered text differs', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Item value="us" label="United States">
                  <Select.ItemText>Option 1</Select.ItemText>
                </Select.Item>
                <Select.Item value="fr" label="France">
                  <Select.ItemText>Option 2</Select.ItemText>
                </Select.Item>
                <Select.Item value="ca" label="Canada">
                  <Select.ItemText>Option 3</Select.ItemText>
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await act(async () => {
        screen.getByTestId('trigger').focus();
      });
      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Option 1' })).toHaveFocus();
      });

      // Only the label matches; the rendered text is "Option 2".
      await user.keyboard('fr');

      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Option 2' })).toHaveFocus();
      });
    });

    it('starts a new search after focus leaves the select', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <Select.Root>
            <Select.Trigger data-testid="trigger">
              <Select.Value data-testid="value" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="apple">apple</Select.Item>
                  <Select.Item value="banana">banana</Select.Item>
                  <Select.Item value="avocado">avocado</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <button data-testid="outside">outside</button>
        </div>
      ));

      const trigger = screen.getByTestId('trigger');
      await act(async () => {
        trigger.focus();
      });
      await user.keyboard('b');
      expect(screen.getByTestId('value').textContent).toBe('banana');

      // Leaving and returning within the typeahead timeout must not continue the "b" search.
      await act(async () => {
        screen.getByTestId('outside').focus();
        trigger.focus();
      });
      await user.keyboard('a');

      expect(screen.getByTestId('value').textContent).toBe('avocado');
    });

    it.skipIf(isJSDOM)(
      'does not trigger selection when Space is pressed during text navigation',
      async () => {
        const handleItemClick = vi.fn();
        const handleValueChange = vi.fn();

        const { user } = await renderUpstream(() => (
          <Select.Root defaultOpen onValueChange={handleValueChange}>
            <Select.Trigger data-testid="trigger">
              <Select.Value data-testid="value" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="one" onClick={() => handleItemClick()}>
                    Item One
                  </Select.Item>
                  <Select.Item value="two" onClick={() => handleItemClick()}>
                    Item Two
                  </Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        ));

        const options = screen.getAllByRole('option');

        await act(async () => {
          options[0].focus();
        });

        await user.keyboard('Item T');

        expect(handleItemClick.mock.calls.length > 0).toBe(false);
        expect(handleValueChange.mock.calls.length > 0).toBe(false);

        await waitFor(() => {
          expect(options[1]).toHaveFocus();
        });
      },
    );

    it.skipIf(isJSDOM)(
      'skips disabled items when highlighting via typeahead on an open popup',
      async () => {
        const { user } = await renderUpstream(() => (
          <Select.Root defaultOpen>
            <Select.Trigger data-testid="trigger">
              <Select.Value data-testid="value" />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="apricot" disabled>
                    apricot
                  </Select.Item>
                  <Select.Item value="avocado">avocado</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        ));

        const apricot = await screen.findByRole('option', { name: 'apricot' });
        const avocado = screen.getByRole('option', { name: 'avocado' });

        await act(async () => {
          avocado.focus();
        });

        // Open-state typeahead highlights via `activeIndex` (the closed branch commits the value
        // instead). Typing "a" must skip the disabled "apricot" and highlight "avocado".
        await user.keyboard('a');

        await waitFor(() => {
          expect(avocado).toHaveAttribute('data-highlighted');
        });
        expect(apricot).not.toHaveAttribute('data-highlighted');
      },
    );
  });

  describe('prop: disabled', () => {
    it('does not open the popup when disabled', async () => {
      render(() => <BasicSelect rootProps={{ disabled: true }} />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('data-disabled', '');
      expect(trigger).toBeDisabled();

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('sets the disabled state', async () => {
      const handleOpenChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root defaultValue="b" onOpenChange={handleOpenChange} disabled>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByRole('combobox');
      expect(trigger).toHaveAttribute('disabled');
      expect(trigger).toHaveAttribute('data-disabled');

      await user.keyboard('[Tab]');

      expect(document.activeElement).not.toBe(trigger);

      await user.click(trigger);
      expect(handleOpenChange.mock.calls.length).toBe(0);
    });
  });

  describe('prop: readOnly', () => {
    it('opens the popup but does not commit a value', async () => {
      const onValueChange = vi.fn();
      const user = userEvent.setup();
      render(() => <BasicSelect rootProps={{ readOnly: true, onValueChange }} />);
      const trigger = screen.getByTestId('trigger');

      expect(trigger).toHaveAttribute('aria-readonly', 'true');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toBeVisible();

      await user.click(screen.getByRole('option', { name: 'b' }));
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('sets the readOnly state', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultValue="b" readOnly>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      const trigger = screen.getByRole('combobox');
      expect(trigger).toHaveAttribute('aria-readonly', 'true');
      expect(trigger).toHaveAttribute('data-readonly');

      await user.keyboard('[Tab]');
      expect(trigger).toHaveFocus();
    });

    it('opens the popup when clicked', async () => {
      const handleOpenChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root onOpenChange={handleOpenChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));

      const listbox = await screen.findByRole('listbox');
      expect(listbox).toHaveAttribute('aria-readonly', 'true');
      expect(handleOpenChange.mock.calls.length).toBe(1);
    });

    it('marks the listbox as readonly when rendered with Select.List', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.List>
                  <Select.Item value="a">a</Select.Item>
                </Select.List>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));

      expect(await screen.findByRole('listbox')).toHaveAttribute('aria-readonly', 'true');
    });

    it.each([
      { name: 'ArrowDown', key: '{ArrowDown}' },
      { name: 'Enter', key: '{Enter}' },
      { name: 'Space', key: '[Space]' },
    ])('opens the popup with $name', async ({ key }) => {
      const handleOpenChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root onOpenChange={handleOpenChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await act(async () => {
        screen.getByTestId('trigger').focus();
      });

      await user.keyboard(key);

      expect(await screen.findByRole('listbox')).not.toBe(null);
      expect(handleOpenChange.mock.calls.length).toBe(1);
    });

    it('does not commit a value when an item is clicked in a popup the user opened', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root onValueChange={handleValueChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));

      const optionB = await screen.findByRole('option', { name: 'b' });
      await user.click(optionB);

      expect(handleValueChange.mock.calls.length).toBe(0);
      expect(optionB).not.toHaveAttribute('data-selected');
      expect(screen.getByTestId('value').textContent).toBe('');
    });

    it('does not commit a value with Enter on a highlighted item', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root onValueChange={handleValueChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await act(async () => {
        screen.getByTestId('trigger').focus();
      });

      await user.keyboard('{ArrowDown}');
      await screen.findByRole('listbox');
      await user.keyboard('{Enter}');

      expect(handleValueChange.mock.calls.length).toBe(0);
      expect(screen.getByTestId('value').textContent).toBe('');
    });

    it('does not commit a value with typeahead on a closed trigger', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root onValueChange={handleValueChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">apple</Select.Item>
                <Select.Item value="banana">banana</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await act(async () => {
        screen.getByTestId('trigger').focus();
      });

      await user.keyboard('b');

      expect(handleValueChange.mock.calls.length).toBe(0);
      expect(screen.getByTestId('value').textContent).toBe('');
    });

    it.skipIf(isJSDOM)('moves the highlight with typeahead while the popup is open', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen onValueChange={handleValueChange} readOnly>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">apple</Select.Item>
                <Select.Item value="banana">banana</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const apple = await screen.findByRole('option', { name: 'apple' });
      const banana = screen.getByRole('option', { name: 'banana' });

      await act(async () => {
        apple.focus();
      });

      await user.keyboard('b');

      await waitFor(() => {
        expect(banana).toHaveAttribute('data-highlighted');
      });
      expect(handleValueChange.mock.calls.length).toBe(0);
      expect(screen.getByTestId('value').textContent).toBe('');
    });
  });

  describe('prop: multiple', () => {
    function MultipleSelect(props: { rootProps?: Select.Root.Props<string, true> }): JSX.Element {
      return (
        <Select.Root multiple {...(props.rootProps ?? {})}>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      );
    }

    it('accumulates selected values into an array and keeps the popup open', async () => {
      const onValueChange = vi.fn();
      const user = userEvent.setup();
      render(() => <MultipleSelect rootProps={{ onValueChange }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).toHaveAttribute('aria-multiselectable', 'true');

      await user.click(screen.getByRole('option', { name: 'a' }));
      await flushMicrotasks();

      expect(onValueChange.mock.lastCall?.[0]).toEqual(['a']);
      expect(screen.getByRole('listbox')).toBeVisible();

      await user.click(screen.getByRole('option', { name: 'c' }));
      await flushMicrotasks();

      expect(onValueChange.mock.lastCall?.[0]).toEqual(['a', 'c']);

      // Deselects an already-selected item.
      await user.click(screen.getByRole('option', { name: 'a' }));
      await flushMicrotasks();

      expect(onValueChange.mock.lastCall?.[0]).toEqual(['c']);
    });

    it('marks selected items with aria-selected and data-selected', async () => {
      render(() => <MultipleSelect rootProps={{ defaultValue: ['a', 'b'] }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'a' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('option', { name: 'b' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByRole('option', { name: 'c' })).toHaveAttribute('aria-selected', 'false');
      expect(screen.getByRole('option', { name: 'c' })).not.toHaveAttribute('data-selected');
    });

    it('submits one hidden input per selected value', async () => {
      const { container } = render(() => (
        <Select.Root multiple name="languages" defaultValue={['a', 'c']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));
      await flushMicrotasks();

      const hiddenInputs = Array.from(
        // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
        container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="languages"]'),
      );
      expect(hiddenInputs.map((input) => input.value)).toEqual(['a', 'c']);
    });

    it('keeps the active index on a deselected item in multiple mode', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root multiple value={['a']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      await user.click(trigger);

      const optionB = await screen.findByRole('option', { name: 'b' });

      await user.click(optionB);

      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });

      await user.click(optionB);

      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
    });

    it.skipIf(isJSDOM)(
      'aligns the first selected item with the trigger when alignItemWithTrigger is active',
      async () => {
        // The list has to be long enough, and the popup unconstrained enough, for aligned
        // positioning to stay active. Otherwise the popup falls back to a side and the
        // measurement below would be meaningless, so `data-side` is asserted first.
        const options = Array.from({ length: 40 }, (_, index) => `opt-${index}`);

        const { user } = await renderUpstream(() => (
          <div style={{ 'padding-top': '120px', 'padding-left': '32px' }}>
            <Select.Root multiple defaultValue={['opt-10', 'opt-30']}>
              <Select.Trigger data-testid="trigger" style={{ width: '160px', height: '36px' }}>
                <Select.Value />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup
                    data-testid="popup"
                    style={{ 'max-height': 'none', 'min-height': '100px' }}
                  >
                    {options.map((option) => (
                      <Select.Item value={option}>
                        <Select.ItemText>{option}</Select.ItemText>
                      </Select.Item>
                    ))}
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        ));

        const trigger = screen.getByTestId('trigger');
        await user.click(trigger);

        const anchorItem = await screen.findByRole('option', { name: 'opt-10' });
        await waitFor(() => {
          expect(anchorItem).toHaveAttribute('data-highlighted');
        });
        await waitFor(() => {
          expect(screen.getByTestId('popup')).toHaveAttribute('data-side', 'none');
        });

        const verticalCenter = (element: Element) => {
          const rect = element.getBoundingClientRect();
          return rect.top + rect.height / 2;
        };

        await waitFor(() => {
          expect(
            Math.abs(verticalCenter(anchorItem) - verticalCenter(trigger)),
          ).toBeLessThanOrEqual(1);
        });
      },
    );

    it('continues arrow navigation from the anchor rather than the top of the list', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root multiple defaultValue={['b', 'c']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
                <Select.Item value="d">d</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));
      const optionB = await screen.findByRole('option', { name: 'b' });
      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
      // Focus reaches the anchor asynchronously. Keys sent before it lands are lost.
      await waitFor(() => {
        expect(optionB).toHaveFocus();
      });

      // The next item after the anchor, not `a` at the top.
      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'c' })).toHaveAttribute('data-highlighted');
      });

      await user.keyboard('{ArrowUp}');
      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
    });

    it('keeps the highlight on an item deselected with the keyboard', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root multiple defaultValue={['b', 'c']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));
      const optionB = await screen.findByRole('option', { name: 'b' });
      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
      // Focus reaches the anchor asynchronously. Keys sent before it lands are lost.
      await waitFor(() => {
        expect(optionB).toHaveFocus();
      });

      await user.keyboard('{Enter}');
      await waitFor(() => {
        expect(optionB).toHaveAttribute('aria-selected', 'false');
      });
      expect(optionB).toHaveAttribute('data-highlighted');
    });

    it('anchors to the first selected item in rendered order across groups', async () => {
      // `spinach` renders first but is not the last value, so anchoring to the rendered order
      // and anchoring to the end of the value array give different answers.
      const { user } = await renderUpstream(() => (
        <Select.Root multiple defaultValue={['spinach', 'plum']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel>Vegetables</Select.GroupLabel>
                  <Select.Item value="artichoke">artichoke</Select.Item>
                  <Select.Item value="spinach">spinach</Select.Item>
                </Select.Group>
                <Select.Group>
                  <Select.GroupLabel>Fruits</Select.GroupLabel>
                  <Select.Item value="apple">apple</Select.Item>
                  <Select.Item value="plum">plum</Select.Item>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('trigger'));

      const spinachItem = await screen.findByRole('option', { name: 'spinach' });
      await waitFor(() => {
        expect(spinachItem).toHaveAttribute('data-highlighted');
      });
      expect(screen.getByRole('option', { name: 'plum' })).not.toHaveAttribute('data-highlighted');
    });

    it.skipIf(isJSDOM)(
      'scrolls the first selected item into view on open',
      async ({ onTestFinished }) => {
        const scrollIntoView = vi.spyOn(HTMLElement.prototype, 'scrollIntoView');
        onTestFinished(() => scrollIntoView.mockRestore());
        const options = Array.from({ length: 100 }, (_, index) => `item ${index}`);

        const { user } = await renderUpstream(() => (
          <Select.Root multiple defaultValue={['item 80', 'item 90']}>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              {/* Aligned positioning translates the popup instead of scrolling the list, so the
                  scroll path only runs with it turned off. */}
              <Select.Positioner alignItemWithTrigger={false}>
                <Select.Popup style={{ 'max-height': '200px', 'overflow-y': 'auto' }}>
                  {options.map((option) => (
                    <Select.Item value={option}>
                      <Select.ItemText>{option}</Select.ItemText>
                    </Select.Item>
                  ))}
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        ));

        scrollIntoView.mockClear();
        await user.click(screen.getByTestId('trigger'));

        const selectedItem = await screen.findByRole('option', { name: 'item 80' });
        await waitFor(() => {
          expect(selectedItem).toHaveAttribute('data-highlighted');
        });
        await waitFor(() => {
          expect(scrollIntoView.mock.contexts).toContain(selectedItem);
        });
      },
    );

    it('should handle defaultValue as array in multiple mode', async () => {
      await renderUpstream(() => (
        <Select.Root multiple defaultValue={['a', 'c']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'a' })).toHaveAttribute('data-selected', '');
      expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-selected');
      expect(screen.getByRole('option', { name: 'c' })).toHaveAttribute('data-selected', '');
    });

    it('should serialize empty array as empty string in multiple mode', async () => {
      const { container } = await renderUpstream(() => (
        <Select.Root multiple name="select">
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      // In multiple mode with empty array, no hidden inputs with name should exist
      // eslint-disable-next-line testing-library/no-container -- No appropriate method on screen since it's a hidden input without any type
      const namedHiddenInputs = container.querySelectorAll('[name="select"]');
      expect(namedHiddenInputs).toHaveLength(0);

      // But the main input should have the serialized empty value for Field validation purposes
      // eslint-disable-next-line testing-library/no-container -- No appropriate method on screen since it's a hidden input without any type
      const mainInput = container.querySelector<HTMLInputElement>('input[aria-hidden="true"]');
      expect(mainInput).not.toBe(null);
      expect(mainInput?.value).toBe('');
    });

    it('does not mark the hidden input as required when selection exists', async () => {
      await renderUpstream(() => (
        <Select.Root multiple required name="select" value={['a']}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      const hiddenInput = screen.getByRole('textbox', { hidden: true });
      expect(hiddenInput).not.toBe(null);
      expect(hiddenInput).not.toHaveAttribute('required');
    });

    it('keeps the hidden input required when no selection exists', async () => {
      await renderUpstream(() => (
        <Select.Root multiple required name="select" value={[]}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      const hiddenInput = screen.getByRole('textbox', { hidden: true });
      expect(hiddenInput).not.toBe(null);
      expect(hiddenInput).toHaveAttribute('required');
    });

    it('should not close popup when selecting items in multiple mode', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root multiple>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      await user.click(trigger);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });

      const optionA = await screen.findByRole('option', { name: 'a' });
      await user.click(optionA);
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).not.toBe(null);

      const optionB = screen.getByRole('option', { name: 'b' });
      await user.click(optionB);
      await flushMicrotasks();

      expect(screen.getByRole('listbox')).not.toBe(null);
    });

    it('should close popup in single select mode', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      await user.click(trigger);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });

      const optionA = await screen.findByRole('option', { name: 'a' });
      await user.click(optionA);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
    });
  });

  describe('form integration', () => {
    it('serializes the value into the hidden input', async () => {
      const { container } = render(() => (
        <BasicSelect rootProps={{ name: 'font', defaultValue: 'b' }} />
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="font"]');
      expect(hiddenInput).not.toBeNull();
      expect(hiddenInput!.value).toBe('b');
      expect(hiddenInput!.tabIndex).toBe(-1);
      expect(hiddenInput).toHaveAttribute('aria-hidden', 'true');
    });

    it('updates the hidden input when selecting an item', async () => {
      const user = userEvent.setup();
      const { container } = render(() => <BasicSelect rootProps={{ name: 'font' }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      await user.click(screen.getByRole('option', { name: 'c' }));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="font"]');
      expect(hiddenInput!.value).toBe('c');
    });

    it('serializes object values with itemToStringValue', async () => {
      const items = [
        { value: { code: 'a' }, label: 'Apple' },
        { value: { code: 'b' }, label: 'Banana' },
      ];
      const { container } = render(() => (
        <Select.Root
          name="fruit"
          defaultValue={items[1].value}
          itemToStringValue={(item: { code: string }) => item.code}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={items[0].value}>Apple</Select.Item>
                <Select.Item value={items[1].value}>Banana</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="fruit"]');
      expect(hiddenInput!.value).toBe('b');
    });
  });

  describe('with Field.Root parent', () => {
    it('inherits the name from the field', async () => {
      const { container } = render(() => (
        <Field.Root name="font">
          <BasicSelect rootProps={{ defaultValue: 'a' }} />
        </Field.Root>
      ));
      await flushMicrotasks();

      // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
      const hiddenInput = container.querySelector<HTMLInputElement>('input[name="font"]');
      expect(hiddenInput).not.toBeNull();
      expect(hiddenInput!.value).toBe('a');
    });

    it('inherits the disabled state from the field', async () => {
      render(() => (
        <Field.Root disabled>
          <BasicSelect />
        </Field.Root>
      ));
      await flushMicrotasks();

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('data-disabled', '');

      fireEvent.click(trigger);
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('[data-dirty]: marks the trigger dirty after the value changes', async () => {
      const user = userEvent.setup();
      render(() => (
        <Field.Root>
          <BasicSelect />
        </Field.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-dirty');

      fireEvent.click(trigger);
      await flushMicrotasks();
      await user.click(screen.getByRole('option', { name: 'b' }));
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-dirty', '');
    });

    it('[data-filled]: reflects whether the select has a value', async () => {
      const user = userEvent.setup();
      render(() => (
        <Field.Root>
          <BasicSelect />
        </Field.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-filled');

      fireEvent.click(trigger);
      await flushMicrotasks();
      await user.click(screen.getByRole('option', { name: 'b' }));
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-filled', '');
    });

    it('[data-touched]: marks the trigger touched after closing via outside press', async () => {
      render(() => (
        <Field.Root>
          <BasicSelect />
        </Field.Root>
      ));
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-touched');

      fireEvent.click(trigger);
      await flushMicrotasks();
      fireEvent.pointerDown(document.body);
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-touched', '');
    });

    it('applies the root id to the trigger', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Label data-testid="label">Label</Field.Label>
          <Select.Root id="test-id">
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
          </Select.Root>
        </Field.Root>
      ));

      expect(screen.getByTestId('trigger')).toHaveAttribute('id', 'test-id');
      expect(screen.getByTestId('label')).toHaveAttribute('for', 'test-id');
    });

    it('should receive disabled prop from Field.Root', async () => {
      await renderUpstream(() => (
        <Field.Root disabled>
          <Select.Root>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="a">a</Select.Item>
                  <Select.Item value="b">b</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('disabled');
    });

    it('should receive name prop from Field.Root', async () => {
      await renderUpstream(() => (
        <Field.Root name="field-select">
          <Select.Root>
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="a">a</Select.Item>
                  <Select.Item value="b">b</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const hiddenInput = screen.getByRole('textbox', { hidden: true });
      expect(hiddenInput).toHaveAttribute('name', 'field-select');
    });
  });

  describe('transition status', () => {
    it('applies data-starting-style and data-open on open', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;
      try {
        render(() => <BasicSelect />);
        const trigger = screen.getByTestId('trigger');

        fireEvent.click(trigger);
        flush();

        const popup = screen.getByTestId('popup');
        expect(popup).toHaveAttribute('data-open', '');
      } finally {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
      }
    });
  });

  describe('prop: actionsRef', () => {
    it('unmounts the select manually', async () => {
      const actionsRef = { current: null as Select.Root.Actions | null };
      render(() => <BasicSelect rootProps={{ actionsRef }} />);
      const trigger = screen.getByTestId('trigger');

      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      fireEvent.click(trigger);
      await flushMicrotasks();

      actionsRef.current!.unmount();
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });

    it('unmounts the select when the `unmount` method is called', async () => {
      const actionsRef = {
        current: {
          unmount: vi.fn(),
          close: vi.fn(),
        },
      };

      const { user } = await renderUpstream(() => (
        <Select.Root
          actionsRef={actionsRef}
          onOpenChange={(_, details) => details.preventUnmountOnClose()}
        >
          <Select.Trigger data-testid="trigger">Open</Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item>1</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });

      await user.click(trigger);

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });

      await act(async () => {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve);
        });
        actionsRef.current.unmount();
      });

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
    });

    it('clears scroll arrow visibility when manually unmounted', async () => {
      const actionsRef = {
        current: {
          unmount: vi.fn(),
          close: vi.fn(),
        },
      };

      const { user } = await renderUpstream(() => (
        <Select.Root
          actionsRef={actionsRef}
          onOpenChange={(_, details) => details.preventUnmountOnClose()}
        >
          <Select.Trigger>Open</Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.ScrollUpArrow keepMounted />
                <Select.List
                  ref={(node) => {
                    if (!node) {
                      return;
                    }
                    Object.defineProperties(node, {
                      scrollTop: { configurable: true, value: 20, writable: true },
                      scrollHeight: { configurable: true, value: 100 },
                      clientHeight: { configurable: true, value: 50 },
                    });
                  }}
                >
                  <Select.Item value="one">One</Select.Item>
                  <Select.Item value="two">Two</Select.Item>
                </Select.List>
                <Select.ScrollDownArrow keepMounted />
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByRole('combobox'));

      const list = await screen.findByRole('listbox');
      fireEvent.scroll(list);

      const upArrow = screen.getByText('▲');
      const downArrow = screen.getByText('▼');

      await waitFor(() => {
        expect(upArrow).toHaveAttribute('data-visible');
      });
      await waitFor(() => {
        expect(downArrow).toHaveAttribute('data-visible');
      });

      await user.click(screen.getByRole('combobox'));
      await act(async () => {
        await new Promise((resolve) => {
          requestAnimationFrame(resolve);
        });
        actionsRef.current.unmount();
      });

      await waitFor(() => {
        expect(upArrow).not.toHaveAttribute('data-visible');
      });
      await waitFor(() => {
        expect(downArrow).not.toHaveAttribute('data-visible');
      });
    });

    it('does not leave a tabbable option while closed and kept mounted after tabbing out', async () => {
      const actionsRef = {
        current: {
          unmount: vi.fn(),
          close: vi.fn(),
        },
      };

      const { user } = await renderUpstream(() => (
        <div>
          <input />
          <Select.Root
            defaultValue="1"
            modal={false}
            actionsRef={actionsRef}
            onOpenChange={(_, details) => details.preventUnmountOnClose()}
          >
            <Select.Trigger>Open</Select.Trigger>
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="1">1</Select.Item>
                  <Select.Item value="2">2</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <input data-testid="after" />
        </div>
      ));

      const trigger = screen.getByRole('combobox');
      await user.click(trigger);

      const option = await screen.findByRole('option', { name: '1' });
      await act(async () => {
        option.focus();
      });
      await waitFor(() => {
        expect(option).toHaveFocus();
      });
      expect(option).toHaveAttribute('tabindex', '0');

      await user.tab();

      await waitFor(() => {
        expect(screen.getByTestId('after')).toHaveFocus();
      });
      expect(screen.getByRole('listbox')).not.toHaveAttribute('data-open');
      expect(option).toHaveAttribute('tabindex', '-1');
    });
  });

  describe('prop: onItemHighlighted', () => {
    it('reports the highlighted value and index with the reason for each change', async () => {
      const user = userEvent.setup();
      const onItemHighlighted = vi.fn();
      render(() => <BasicSelect rootProps={{ onItemHighlighted }} />);
      await flushMicrotasks();

      const reports = () =>
        onItemHighlighted.mock.calls.map(([value, details]) => [
          value,
          details.reason,
          details.index,
        ]);

      screen.getByTestId('trigger').focus();
      await user.keyboard('[ArrowDown]');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'a' })).toHaveFocus();
      });
      await user.keyboard('[ArrowDown]');
      await user.hover(screen.getByRole('option', { name: 'c' }));
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'c' })).toHaveAttribute('data-highlighted');
      });
      await user.unhover(screen.getByRole('option', { name: 'c' }));
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'c' })).not.toHaveAttribute('data-highlighted');
      });
      await user.keyboard('[ArrowUp]');
      await user.keyboard('[Escape]');
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });

      expect(reports()).toEqual([
        ['a', REASONS.none, 0],
        ['b', REASONS.keyboard, 1],
        ['c', REASONS.pointer, 2],
        [undefined, REASONS.pointer, -1],
        ['c', REASONS.keyboard, 2],
        [undefined, REASONS.none, -1],
      ]);
    });

    it('reports a typeahead match as a keyboard highlight', async () => {
      const user = userEvent.setup();
      const onItemHighlighted = vi.fn();
      render(() => (
        <Select.Root onItemHighlighted={onItemHighlighted}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="apple">Apple</Select.Item>
                <Select.Item value="banana">Banana</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));
      await flushMicrotasks();

      screen.getByTestId('trigger').focus();
      await user.keyboard('[ArrowDown]');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Apple' })).toHaveFocus();
      });
      onItemHighlighted.mockClear();

      await user.keyboard('b');
      await waitFor(() => {
        expect(onItemHighlighted).toHaveBeenCalledTimes(1);
      });
      expect(onItemHighlighted.mock.calls[0][0]).toBe('banana');
      expect(onItemHighlighted.mock.calls[0][1].reason).toBe(REASONS.keyboard);
    });
  });

  describe('imperative actions', () => {
    it('closes the select when the `close` action is called', async () => {
      const onOpenChange = vi.fn();
      const actionsRef = { current: null as Select.Root.Actions | null };
      render(() => <BasicSelect rootProps={{ actionsRef, onOpenChange }} />);
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      actionsRef.current!.close();
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
      expect(onOpenChange.mock.lastCall?.[0]).toBe(false);
      expect(onOpenChange.mock.lastCall?.[1].reason).toBe(REASONS.imperativeAction);
    });

    it('keeps the popup mounted after close until `unmount` when `preventUnmountOnClose` is called', async () => {
      const actionsRef = { current: null as Select.Root.Actions | null };
      render(() => (
        <BasicSelect
          rootProps={{
            actionsRef,
            onOpenChange: (nextOpen, details) => {
              if (!nextOpen) {
                details.preventUnmountOnClose();
              }
            },
          }}
        />
      ));
      await flushMicrotasks();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await flushMicrotasks();
      expect(screen.getByRole('listbox')).toBeVisible();

      fireEvent.click(trigger);
      await flushMicrotasks();

      // The popup remains mounted until the `unmount` action is called.
      expect(screen.getByRole('listbox')).not.toBeNull();

      actionsRef.current!.unmount();
      await flushMicrotasks();

      expect(screen.queryByRole('listbox')).toBeNull();
    });
  });

  describe('multiple selection anchor', () => {
    it('highlights the first selected item in rendered order regardless of value order', async () => {
      // `a` renders first but sits in the middle of the value array, so neither end of that
      // array points at it and only the rendered order does.
      const user = userEvent.setup();
      render(() => (
        <BasicSelect rootProps={{ multiple: true, defaultValue: ['b', 'a', 'c'] } as any} />
      ));
      await flushMicrotasks();

      await user.click(screen.getByTestId('trigger'));

      const optionA = await screen.findByRole('option', { name: 'a' });
      await waitFor(() => {
        expect(optionA).toHaveAttribute('data-highlighted');
      });
      expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-highlighted');
      expect(screen.getByRole('option', { name: 'c' })).not.toHaveAttribute('data-highlighted');
    });

    it('anchors to the first selected item when opened with the keyboard', async () => {
      const user = userEvent.setup();
      render(() => <BasicSelect rootProps={{ multiple: true, defaultValue: ['b', 'c'] } as any} />);
      await flushMicrotasks();

      await user.keyboard('{Tab}');
      expect(screen.getByTestId('trigger')).toHaveFocus();
      await user.keyboard('{ArrowDown}');

      const optionB = await screen.findByRole('option', { name: 'b' });
      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
      expect(screen.getByRole('option', { name: 'c' })).not.toHaveAttribute('data-highlighted');
    });
  });

  describe('prop: itemToStringValue', () => {
    it('uses itemToStringValue for form submission', async () => {
      const items = [
        { country: 'United States', code: 'US' },
        { country: 'Canada', code: 'CA' },
        { country: 'Australia', code: 'AU' },
      ];

      await renderUpstream(() => (
        <Select.Root
          name="country"
          defaultValue={items[0]}
          itemToStringLabel={(item) => item.country}
          itemToStringValue={(item) => item.code}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {items.map((it) => (
                  <Select.Item value={it}>{it.country}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const hiddenInput = screen.getByRole('textbox', {
        hidden: true,
      });
      expect(hiddenInput).toHaveValue('US');
    });

    it('uses itemToStringValue for multiple selection form submission', async () => {
      const items = [
        { country: 'United States', code: 'US' },
        { country: 'Canada', code: 'CA' },
        { country: 'Australia', code: 'AU' },
      ];

      const { container } = await renderUpstream(() => (
        <Select.Root
          name="countries"
          multiple
          defaultValue={[items[0], items[1]]}
          itemToStringLabel={(item) => item.country}
          itemToStringValue={(item) => item.code}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {items.map((it) => (
                  <Select.Item value={it}>{it.country}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      // eslint-disable-next-line testing-library/no-container -- No appropriate method on screen since it's a type=hidden input
      const hiddenInputs = container.querySelectorAll('input[name="countries"]');
      expect(hiddenInputs).toHaveLength(2);
      expect(hiddenInputs[0]).toHaveValue('US');
      expect(hiddenInputs[1]).toHaveValue('CA');
    });

    it('does not invoke itemToStringValue with the value array in multiple mode', async () => {
      const items = [
        { country: 'United States', code: 'US' },
        { country: 'Canada', code: 'CA' },
      ];

      // A user `itemToStringValue` written for a single item throws if invoked with the whole
      // array. The shared hidden input is nameless in multiple mode, so it must not serialize
      // the array (per-value inputs carry the data). Rendering succeeding is the regression guard.
      const { container } = await renderUpstream(() => (
        <Select.Root
          name="countries"
          multiple
          defaultValue={[items[0], items[1]]}
          itemToStringValue={(item) => item.code.toUpperCase()}
        >
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {items.map((it) => (
                  <Select.Item value={it}>{it.country}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      // eslint-disable-next-line testing-library/no-container -- No appropriate method on screen since it's a type=hidden input
      const hiddenInputs = container.querySelectorAll('input[name="countries"]');
      expect(hiddenInputs).toHaveLength(2);
      expect(hiddenInputs[0]).toHaveValue('US');
      expect(hiddenInputs[1]).toHaveValue('CA');
    });
  });

  it('should handle browser autofill', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root name="select">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');

    const selectInput = screen.getByRole('textbox', {
      hidden: true,
    });
    expect(selectInput).toHaveAttribute('name', 'select');
    fireEvent.change(selectInput, { target: { value: 'b' } });
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'b' })).toHaveAttribute('data-selected', '');
    });
  });

  it.each([
    { lockState: 'readOnly', label: 'inside Field', withField: true },
    { lockState: 'disabled', label: 'inside Field', withField: true },
    { lockState: 'readOnly', label: 'outside Field', withField: false },
    { lockState: 'disabled', label: 'outside Field', withField: false },
  ] as const)(
    'ignores hidden-input autofill when $lockState $label',
    async ({ lockState, withField }) => {
      const onValueChange = vi.fn();
      const select = () => (
        <Select.Root
          name={withField ? undefined : 'select'}
          readOnly={lockState === 'readOnly'}
          disabled={lockState === 'disabled'}
          onValueChange={onValueChange}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      );

      await renderUpstream(() =>
        withField ? (
          <Form errors={{ select: 'test' }}>
            <Field.Root name="select">
              {select()}
              <Field.Error data-testid="error" />
            </Field.Root>
          </Form>
        ) : (
          select()
        ),
      );

      const selectInput = screen.getByRole<HTMLInputElement>('textbox', { hidden: true });
      expect(selectInput).toHaveAttribute('name', 'select');

      // Only the Field wrapper renders an error.
      const expectedError = withField ? 'test' : undefined;

      expect(screen.queryByTestId('error')?.textContent).toBe(expectedError);

      fireEvent.change(selectInput, { target: { value: 'b' } });
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      expect(selectInput.value).toBe('');

      expect(screen.queryByTestId('error')?.textContent).toBe(expectedError);
    },
  );

  it('ignores browser autofill in multiple mode', async () => {
    const handleValueChange = vi.fn();

    await renderUpstream(() => (
      <Select.Root multiple name="select" onValueChange={handleValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const selectInput = screen.getByRole('textbox', { hidden: true });

    // Autofill only ever writes a single scalar, which can't be meaningfully applied to a
    // multi-selection, so it must be dropped rather than collapsing the value to one item.
    fireEvent.change(selectInput, { target: { value: 'b' } });
    await flushMicrotasks();

    expect(handleValueChange).not.toHaveBeenCalled();
  });

  it('leaves the value untouched when autofill matches no item', async () => {
    const handleValueChange = vi.fn();

    await renderUpstream(() => (
      <Select.Root name="select" defaultValue="a" onValueChange={handleValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
              <Select.Item value="b">b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    fireEvent.change(selectInput, { target: { value: 'not-an-option' } });
    await flushMicrotasks();

    expect(handleValueChange).not.toHaveBeenCalled();
    expect(trigger).toHaveTextContent('a');
  });

  it('redirects focus to the trigger when the hidden input is focused', async () => {
    await renderUpstream(() => (
      <Select.Root name="select">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    // Browsers can focus the visually hidden input (for example when validation reports an
    // error on it); focus has to land on the visible control instead.
    await act(async () => {
      selectInput.focus();
    });

    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
  });

  it('should pass autoComplete to the hidden input', async () => {
    await renderUpstream(() => (
      <Select.Root name="country" autoComplete="country">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="US">United States</Select.Item>
              <Select.Item value="CA">Canada</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const hiddenInput = screen.getByRole('textbox', { hidden: true });
    expect(hiddenInput).toHaveAttribute('name', 'country');
    expect(hiddenInput).toHaveAttribute('autocomplete', 'country');
  });

  it('should handle browser autofill with object values', async () => {
    const items = [
      { country: 'United States', code: 'US' },
      { country: 'Canada', code: 'CA' },
    ];

    const { user } = await renderUpstream(() => (
      <Select.Root
        name="country"
        itemToStringLabel={(item: any) => item.country}
        itemToStringValue={(item: any) => item.code}
      >
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              {items.map((it) => (
                <Select.Item value={it}>{it.country}</Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');

    const selectInput = screen.getByRole('textbox', {
      hidden: true,
    });
    expect(selectInput).toHaveAttribute('name', 'country');
    fireEvent.change(selectInput, { target: { value: 'CA' } });
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Canada', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
  });

  it('should handle browser autofill with object values when autofill uses the label', async () => {
    // Browsers autofill with the displayed text (label), not the underlying value.
    // For example, Chrome will autofill "United States" (the label), not "US" (the value).
    const items = [
      { country: 'United States', code: 'US' },
      { country: 'Canada', code: 'CA' },
    ];

    const { user } = await renderUpstream(() => (
      <Select.Root
        name="country"
        itemToStringLabel={(item: any) => item.country}
        itemToStringValue={(item: any) => item.code}
      >
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              {items.map((it) => (
                <Select.Item value={it}>{it.country}</Select.Item>
              ))}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');

    const selectInput = screen.getByRole('textbox', {
      hidden: true,
    });
    expect(selectInput).toHaveAttribute('name', 'country');

    // Simulate browser autofill with the LABEL (displayed text), not the value
    fireEvent.change(selectInput, { target: { value: 'Canada' } }); // Browser sends "Canada" (label), not "CA" (value)
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Canada', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
  });

  it('matches browser autofill against an item rendered label for primitive values regardless of case', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root name="country">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="US">United States</Select.Item>
              <Select.Item value="CA">Canada</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    fireEvent.change(selectInput, { target: { value: 'canada' } });
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Canada', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
  });

  it('matches browser autofill by serialized value before an earlier rendered label', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root name="country">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="CA">US</Select.Item>
              <Select.Item value="US">United States</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    fireEvent.change(selectInput, { target: { value: 'US' } });
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'United States', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
    expect(screen.getByRole('option', { name: 'US', hidden: false })).not.toHaveAttribute(
      'data-selected',
    );
  });

  it('matches browser autofill when an earlier item has no rendered label', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root name="country">
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="US">{null}</Select.Item>
              <Select.Item value="CA">Canada</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    fireEvent.change(selectInput, { target: { value: 'Canada' } });
    await flushMicrotasks();

    await user.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'Canada', hidden: false })).toHaveAttribute(
        'data-selected',
        '',
      );
    });
  });

  it('marks the field dirty and validates after successful autofill', async () => {
    const validateSpy = vi.fn((value: unknown) => {
      return value === 'CA' ? null : 'error';
    });

    await renderUpstream(() => (
      <Field.Root validationMode="onChange" validate={validateSpy}>
        <Select.Root name="country">
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="US">United States</Select.Item>
                <Select.Item value="CA">Canada</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const selectInput = screen.getByRole('textbox', { hidden: true });

    expect(trigger).not.toHaveAttribute('data-dirty');

    fireEvent.change(selectInput, { target: { value: 'CA' } });
    await flushMicrotasks();

    await waitFor(() => {
      expect(validateSpy).toHaveBeenCalled();
    });

    expect(validateSpy.mock.calls[validateSpy.mock.calls.length - 1][0]).toBe('CA');
    expect(trigger).toHaveAttribute('data-dirty', '');
  });

  it('removes [data-dirty] in multiple mode after returning to the initial value', async () => {
    const { user } = await renderUpstream(() => (
      <Field.Root>
        <Select.Root multiple defaultOpen defaultValue={['a']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const optionB = await screen.findByRole('option', { name: 'b' });

    expect(trigger).not.toHaveAttribute('data-dirty');

    await user.click(optionB);

    await waitFor(() => {
      expect(trigger).toHaveAttribute('data-dirty', '');
    });

    await user.click(optionB);

    await waitFor(() => {
      expect(trigger).not.toHaveAttribute('data-dirty');
    });
  });

  it('compares object values with isItemEqualToValue when clearing [data-dirty] in multiple mode', async () => {
    const items = [
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b' },
    ];

    const { user } = await renderUpstream(() => (
      <Field.Root>
        <Select.Root
          multiple
          defaultOpen
          // A distinct object reference from `items[0]`, but equal to it via `isItemEqualToValue`.
          defaultValue={[{ value: 'a', label: 'a' }]}
          isItemEqualToValue={(a, b) => a.value === b.value}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value={items[0]}>a</Select.Item>
                <Select.Item value={items[1]}>b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const optionA = await screen.findByRole('option', { name: 'a' });

    expect(trigger).not.toHaveAttribute('data-dirty');

    // Deselect the initial item, then reselect it. The reselected value is `items[0]`,
    // a different object reference than the initial `defaultValue` object, so a reference
    // comparison would incorrectly report dirty.
    await user.click(optionA);

    await waitFor(() => {
      expect(trigger).toHaveAttribute('data-dirty', '');
    });

    await user.click(optionA);

    await waitFor(() => {
      expect(trigger).not.toHaveAttribute('data-dirty');
    });
  });

  it('does not invoke isItemEqualToValue with the value array in multiple mode when empty', async () => {
    const items = [
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b' },
    ];

    // A custom `isItemEqualToValue` is written for single items. Before the fix, an empty
    // selection in multiple mode handed the raw `[]` to the comparer (`[]` is non-null, so
    // `compareItemEquality` forwarded it), causing the comparer to run against the array.
    // It must instead be compared against `undefined` (nothing selected), so the comparer
    // is never invoked here. `defaultOpen` ensures the items mount and run the registration
    // effect that used to call the comparer with the raw array.
    const isItemEqualToValue = vi.fn((a: { value: string }, b: { value: string }) => {
      if (Array.isArray(b)) {
        throw new Error('isItemEqualToValue received the value array');
      }
      return a.value === b.value;
    });

    await renderUpstream(() => (
      <Select.Root multiple defaultOpen defaultValue={[]} isItemEqualToValue={isItemEqualToValue}>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value={items[0]}>a</Select.Item>
              <Select.Item value={items[1]}>b</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    expect(screen.getByTestId('trigger')).not.toBeNull();
    expect(await screen.findAllByRole('option')).toHaveLength(2);
    expect(isItemEqualToValue).not.toHaveBeenCalledWith(expect.anything(), expect.any(Array));
  });

  it('keeps [data-dirty] in multiple mode when the same values return in a different order', async () => {
    const { user } = await renderUpstream(() => (
      <Field.Root>
        <Select.Root multiple defaultOpen defaultValue={['a', 'b']}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      </Field.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    const optionA = await screen.findByRole('option', { name: 'a' });

    expect(trigger).not.toHaveAttribute('data-dirty');

    // Deselect `a` (value becomes `['b']`), then reselect it (value becomes `['b', 'a']`).
    // The set of values matches the initial `['a', 'b']`, but the order differs, so the
    // field stays dirty: the comparison is order-sensitive.
    await user.click(optionA);
    await user.click(optionA);

    await waitFor(() => {
      expect(trigger).toHaveAttribute('data-dirty', '');
    });
  });

  it.each(['disabled', 'readOnly'] as const)(
    'does not commit item selection when root is %s and forced open',
    async (lockState) => {
      const onValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Select.Root
          open
          onValueChange={onValueChange}
          disabled={lockState === 'disabled'}
          readOnly={lockState === 'readOnly'}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByRole('option', { name: 'b', hidden: false }));

      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByRole('option', { name: 'b', hidden: false })).not.toHaveAttribute(
        'data-selected',
      );
    },
  );

  describe('prop: modal', () => {
    it('should render an internal backdrop when `true`', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <Select.Root modal>
            <Select.Trigger data-testid="trigger">Open</Select.Trigger>
            <Select.Portal>
              <Select.Positioner data-testid="positioner">
                <Select.Popup>
                  <Select.Item>1</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <button>Outside</button>
        </div>
      ));

      const trigger = screen.getByTestId('trigger');

      await user.click(trigger);

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });

      const positioner = screen.getByTestId('positioner');

      expect(positioner.previousElementSibling).toHaveAttribute('role', 'presentation');
    });

    it('should not render an internal backdrop when `false`', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <Select.Root modal={false}>
            <Select.Trigger data-testid="trigger">Open</Select.Trigger>
            <Select.Portal>
              <Select.Positioner data-testid="positioner">
                <Select.Popup>
                  <Select.Item>1</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
          <button>Outside</button>
        </div>
      ));

      const trigger = screen.getByTestId('trigger');

      await user.click(trigger);

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });

      const positioner = screen.getByTestId('positioner');

      expect(positioner.previousElementSibling).toBe(null);
    });
  });

  describe('scroll arrows', () => {
    it('normalizes overlapping fractional scroll ranges when toggling scroll arrow visibility', async () => {
      let scrollTop = 0.4;

      await renderUpstream(() => (
        <Select.Root open>
          <Select.Trigger>Open</Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.ScrollUpArrow keepMounted />
                <Select.List
                  ref={(node) => {
                    if (!node) {
                      return;
                    }

                    Object.defineProperty(node, 'scrollTop', {
                      configurable: true,
                      get: () => scrollTop,
                      set: (value: number) => {
                        scrollTop = value;
                      },
                    });
                    Object.defineProperty(node, 'scrollHeight', {
                      value: 60.6,
                      configurable: true,
                    });
                    Object.defineProperty(node, 'clientHeight', {
                      value: 60,
                      configurable: true,
                    });
                  }}
                >
                  <Select.Item value="one">One</Select.Item>
                  <Select.Item value="two">Two</Select.Item>
                  <Select.Item value="three">Three</Select.Item>
                </Select.List>
                <Select.ScrollDownArrow keepMounted />
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const list = screen.getByRole('listbox');
      const upArrow = screen.getByText('▲');
      const downArrow = screen.getByText('▼');

      await waitFor(() => {
        expect(upArrow).toHaveAttribute('data-visible');
      });
      expect(downArrow).not.toHaveAttribute('data-visible');

      scrollTop = 0.2;
      fireEvent.scroll(list);

      // Both arrows are updated by the same scroll handler.
      await waitFor(() => {
        expect(downArrow).toHaveAttribute('data-visible');
      });
      expect(upArrow).not.toHaveAttribute('data-visible');
    });

    it.skipIf(isJSDOM)(
      'keeps a scroll arrow mounted while its exit animation runs',
      async ({ onTestFinished }) => {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

        onTestFinished(() => {
          globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
        });

        let scrollTop = 0;

        const style = `
          @keyframes select-scroll-arrow-close-test {
            to {
              opacity: 0;
            }
          }

          .animation-test-scroll-arrow[data-ending-style] {
            animation: select-scroll-arrow-close-test 100ms linear;
          }
        `;

        await renderUpstream(() => (
          <div>
            {}
            <style innerHTML={style} />
            <Select.Root open>
              <Select.Trigger>Open</Select.Trigger>
              <Select.Portal>
                <Select.Positioner alignItemWithTrigger={false}>
                  <Select.Popup>
                    <Select.List
                      ref={(node) => {
                        if (!node) {
                          return;
                        }

                        Object.defineProperty(node, 'scrollTop', {
                          configurable: true,
                          get: () => scrollTop,
                          set: (value: number) => {
                            scrollTop = value;
                          },
                        });
                        Object.defineProperty(node, 'scrollHeight', {
                          value: 100,
                          configurable: true,
                        });
                        Object.defineProperty(node, 'clientHeight', {
                          value: 60,
                          configurable: true,
                        });
                      }}
                    >
                      <Select.Item value="one">One</Select.Item>
                      <Select.Item value="two">Two</Select.Item>
                      <Select.Item value="three">Three</Select.Item>
                    </Select.List>
                    <Select.ScrollDownArrow
                      className="animation-test-scroll-arrow"
                      data-testid="scroll-arrow"
                    />
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        ));

        const list = screen.getByRole('listbox');

        await waitFor(() => {
          expect(screen.getByTestId('scroll-arrow')).toHaveAttribute('data-visible');
        });

        scrollTop = 40;
        fireEvent.scroll(list);

        await waitFor(() => {
          expect(screen.getByTestId('scroll-arrow')).toHaveAttribute('data-ending-style');
        });

        await waitFor(() => {
          expect(screen.queryByTestId('scroll-arrow')).toBe(null);
        });
      },
    );
  });

  describe('prop: id', () => {
    it('sets the id on the trigger', async () => {
      await renderUpstream(() => (
        <Select.Root id="test-id">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByRole('combobox');
      expect(trigger).toHaveAttribute('id', 'test-id');
    });

    it('sets a hidden input id when name is not provided', async () => {
      const { container } = await renderUpstream(() => (
        <Select.Root id="test-id">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      // eslint-disable-next-line testing-library/no-container -- No appropriate method on screen since it's a type=hidden input
      const hiddenInput = container.querySelector('input');
      expect(hiddenInput).toHaveAttribute('id', 'test-id-hidden-input');
      expect(hiddenInput).not.toHaveAttribute('name');
    });

    it('does not set a hidden input id when name is provided', async () => {
      await renderUpstream(() => (
        <Select.Root id="test-id" name="country">
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
        </Select.Root>
      ));

      const hiddenInput = screen.getByRole('textbox', { hidden: true });
      expect(hiddenInput).toHaveAttribute('name', 'country');
      expect(hiddenInput).not.toHaveAttribute('id');
    });
  });

  describe('Field', () => {
    it('[data-touched]', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Select.Root>
            <Select.Trigger data-testid="trigger" />
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="">Select</Select.Item>
                  <Select.Item value="1">Option 1</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-dirty');

      fireEvent.focus(trigger);
      fireEvent.blur(trigger);

      await flushMicrotasks();

      expect(trigger).toHaveAttribute('data-touched', '');
    });

    describe('[data-filled]', () => {
      it('adds [data-filled] attribute when already filled', async () => {
        await renderUpstream(() => (
          <Field.Root>
            <Select.Root defaultValue="1">
              <Select.Trigger data-testid="trigger" />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="1">Option 1</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>
        ));

        const trigger = screen.getByTestId('trigger');

        expect(trigger).toHaveAttribute('data-filled');
      });

      it('does not add [data-filled] attribute when single value serializes to empty string', async () => {
        await renderUpstream(() => (
          <Field.Root>
            <Select.Root value="">
              <Select.Trigger data-testid="trigger" />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="">Select</Select.Item>
                    <Select.Item value="1">Option 1</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>
        ));

        expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-filled');
      });

      it('does not add [data-filled] attribute when a non-string value serializes to empty string', async () => {
        const emptyValue = { id: 1, label: 'Empty option' };

        await renderUpstream(() => (
          <Field.Root>
            <Select.Root
              value={emptyValue}
              itemToStringLabel={(item) => item.label}
              itemToStringValue={() => ''}
            >
              <Select.Trigger data-testid="trigger" />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value={emptyValue}>Empty option</Select.Item>
                    <Select.Item value={{ id: 2, label: 'Option 1' }}>Option 1</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>
        ));

        expect(screen.getByTestId('trigger')).not.toHaveAttribute('data-filled');
      });
    });

    it('[data-focused]', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Select.Root>
            <Select.Trigger data-testid="trigger" />
            <Select.Portal>
              <Select.Positioner>
                <Select.Popup>
                  <Select.Item value="">Select</Select.Item>
                  <Select.Item value="1">Option 1</Select.Item>
                </Select.Popup>
              </Select.Positioner>
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('data-focused');

      fireEvent.focus(trigger);

      expect(trigger).toHaveAttribute('data-focused', '');

      fireEvent.blur(trigger);

      expect(trigger).not.toHaveAttribute('data-focused');
    });

    it('prop: validate', async () => {
      await renderUpstream(() => (
        <Field.Root validationMode="onBlur" validate={() => 'error'}>
          <Select.Root>
            <Select.Trigger data-testid="trigger" />
            <Select.Portal>
              <Select.Positioner />
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('aria-invalid');

      fireEvent.focus(trigger);
      fireEvent.blur(trigger);

      await flushMicrotasks();

      expect(trigger).toHaveAttribute('aria-invalid', 'true');
    });

    it('passes raw value to validate when itemToStringValue is provided', async () => {
      const items = [
        { code: 'US', label: 'United States' },
        { code: 'CA', label: 'Canada' },
      ];
      const validateSpy = vi.fn((value: unknown) => {
        expect(value).toBe(items[0]);
        return 'error';
      });

      await renderUpstream(() => (
        <Field.Root validationMode="onBlur" validate={validateSpy}>
          <Select.Root
            defaultValue={items[0]}
            itemToStringLabel={(item) => item.label}
            itemToStringValue={(item) => item.code}
          >
            <Select.Trigger data-testid="trigger">
              <Select.Value />
            </Select.Trigger>
            <Select.Portal>
              <Select.Positioner />
            </Select.Portal>
          </Select.Root>
        </Field.Root>
      ));

      const trigger = screen.getByTestId('trigger');

      fireEvent.focus(trigger);
      fireEvent.blur(trigger);

      await waitFor(() => {
        expect(validateSpy.mock.calls.length).toBe(1);
      });
      expect(trigger).toHaveAttribute('aria-invalid', 'true');
    });

    it('Field.Label', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Select.Root>
            <Select.Trigger data-testid="trigger" />
            <Select.Portal>
              <Select.Positioner />
            </Select.Portal>
          </Select.Root>
          <Field.Label data-testid="label" nativeLabel={false} render="span" />
        </Field.Root>
      ));

      expect(screen.getByTestId('trigger')).toHaveAttribute(
        'aria-labelledby',
        screen.getByTestId('label').id,
      );
    });

    it('Select.Label', async () => {
      await renderUpstream(() => (
        <Select.Root>
          <Select.Label data-testid="label" />
          <Select.Trigger data-testid="trigger" />
          <Select.Portal>
            <Select.Positioner />
          </Select.Portal>
        </Select.Root>
      ));

      expect(screen.getByTestId('trigger')).toHaveAttribute(
        'aria-labelledby',
        screen.getByTestId('label').id,
      );
    });

    it('does not set fallback aria-labelledby when no label is rendered', async () => {
      await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger" aria-label="Font" />
          <Select.Portal>
            <Select.Positioner />
          </Select.Portal>
        </Select.Root>
      ));

      await waitFor(() => {
        expect(screen.getByTestId('trigger')).not.toHaveAttribute('aria-labelledby');
      });
    });

    it('Select.Label focuses trigger without opening', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Label data-testid="label">Font</Select.Label>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="sans">Sans-serif</Select.Item>
                <Select.Item value="serif">Serif</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByTestId('label'));

      expect(screen.getByTestId('trigger')).toHaveFocus();
      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('Field.Description', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Select.Root>
            <Select.Trigger data-testid="trigger" aria-describedby="external-description" />
            <Select.Portal>
              <Select.Positioner />
            </Select.Portal>
          </Select.Root>
          <Field.Description data-testid="description" />
        </Field.Root>
      ));

      expect(screen.getByTestId('trigger')).toHaveAttribute(
        'aria-describedby',
        `external-description ${screen.getByTestId('description').id}`,
      );
    });
  });

  describe('prop: isItemEqualToValue', () => {
    it('matches object values using the provided comparator', async () => {
      const users = [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ];

      await renderUpstream(() => (
        <Select.Root
          value={{ id: 2, name: 'Bob' }}
          itemToStringLabel={(item) => item.name}
          itemToStringValue={(item) => String(item.id)}
          isItemEqualToValue={(item, value) => item.id === value.id}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {users.map((user) => (
                  <Select.Item value={user}>{user.name}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveTextContent('Bob');

      fireEvent.click(trigger);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Bob' })).toHaveAttribute('data-selected', '');
      });
    });

    it('matches object values when the popup is mounted on the initial render', async () => {
      const users = [
        { id: 1, name: 'Alice' },
        { id: 2, name: 'Bob' },
      ];

      await renderUpstream(() => (
        <Select.Root
          defaultOpen
          value={{ id: 2, name: 'Bob' }}
          itemToStringLabel={(item) => item.name}
          itemToStringValue={(item) => String(item.id)}
          isItemEqualToValue={(item, value) => item.id === value.id}
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {users.map((user) => (
                  <Select.Item value={user}>{user.name}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      expect(screen.getByRole('option', { name: 'Bob' })).toHaveAttribute('data-selected', '');
      expect(screen.getByRole('option', { name: 'Alice' })).not.toHaveAttribute('data-selected');
    });

    it('passes item as the first comparator argument in multiple mode', async () => {
      const users = [
        { id: 1, name: 'Alice', source: 'item' },
        { id: 2, name: 'Bob', source: 'item' },
      ];

      await renderUpstream(() => (
        <Select.Root
          multiple
          defaultOpen
          defaultValue={[{ id: 2, name: 'Bob', source: 'selected' }]}
          itemToStringLabel={(item) => item.name}
          itemToStringValue={(item) => String(item.id)}
          isItemEqualToValue={(item, value) =>
            item.id === value.id && item.source === 'item' && value.source === 'selected'
          }
        >
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {users.map((user) => (
                  <Select.Item value={user}>{user.name}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const option = screen.getByRole('option', { name: 'Bob' });
      expect(option).toHaveAttribute('data-selected', '');

      fireEvent.click(option);

      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'Bob' })).not.toHaveAttribute('data-selected');
      });
    });
  });

  describe('prop: highlightItemOnHover', () => {
    it('highlights an item on mouse move by default', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const optionB = screen.getByRole('option', { name: 'b' });
      await user.hover(optionB);

      await waitFor(() => {
        expect(optionB).toHaveAttribute('data-highlighted');
      });
    });

    it.skipIf(isJSDOM)(
      'highlights the first item after opening when alignItemWithTrigger is active and no value is selected',
      async () => {
        await renderUpstream(() => (
          <div style={{ 'padding-top': '120px', 'padding-left': '24px' }}>
            <Select.Root>
              <Select.Trigger data-testid="trigger" style={{ width: '120px', height: '36px' }}>
                <Select.Value placeholder="Pick one" />
              </Select.Trigger>
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup style={{ 'max-height': 'none' }}>
                    <Select.Item value="a">a</Select.Item>
                    <Select.Item value="b">b</Select.Item>
                    <Select.Item value="c">c</Select.Item>
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </div>
        ));

        const trigger = screen.getByTestId('trigger');
        fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
        fireEvent.mouseDown(trigger);

        const optionA = await screen.findByRole('option', { name: 'a' });

        await waitFor(() => {
          expect(optionA).toHaveAttribute('data-highlighted');
        });
      },
    );

    it('does not highlight items from mouse movement when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const optionB = screen.getByRole('option', { name: 'b' });
      await user.hover(optionB);

      await flushMicrotasks();

      expect(optionB).not.toHaveAttribute('data-highlighted');
    });

    it('does not remove highlight when mousing out of popup when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen highlightItemOnHover={false}>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
                <Select.Item value="b">b</Select.Item>
                <Select.Item value="c">c</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const optionA = screen.getByRole('option', { name: 'a' });
      await user.hover(optionA);

      const popup = screen.getByRole('listbox');
      await waitFor(() => {
        expect(popup).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}');

      await waitFor(() => {
        expect(optionA).toHaveAttribute('data-highlighted');
      });

      await user.unhover(popup);

      await waitFor(() => {
        expect(optionA).toHaveAttribute('data-highlighted');
      });
    });
  });

  describe('groups', () => {
    it('navigates across groups without stopping on labels or separators', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner alignItemWithTrigger={false}>
              <Select.Popup>
                <Select.Group>
                  <Select.GroupLabel>Fruits</Select.GroupLabel>
                  <Select.Item value="apple">apple</Select.Item>
                  <Select.Item value="banana">banana</Select.Item>
                </Select.Group>
                <Select.Separator />
                <Select.Group>
                  <Select.GroupLabel>Vegetables</Select.GroupLabel>
                  <Select.Item value="carrot">carrot</Select.Item>
                  <Select.Item value="leek">leek</Select.Item>
                </Select.Group>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await act(async () => {
        screen.getByTestId('trigger').focus();
      });
      await user.keyboard('{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'apple' })).toHaveFocus();
      });

      await user.keyboard('{ArrowDown}{ArrowDown}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'carrot' })).toHaveFocus();
      });

      await user.keyboard('{End}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'leek' })).toHaveFocus();
      });

      await user.keyboard('{Home}');
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'apple' })).toHaveFocus();
      });
    });
  });

  describe('trigger render cost', () => {
    it('does not re-render the trigger while navigating the list', async () => {
      let triggerRenders = 0;

      const { user } = await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger
            render={(props) => {
              triggerRenders += 1;
              return <button type="button" {...props} />;
            }}
          >
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                {Array.from({ length: 10 }, (_, index) => (
                  <Select.Item value={String(index)}>{`Item ${index}`}</Select.Item>
                ))}
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      await user.click(screen.getByRole('combobox'));
      await waitFor(() => {
        expect(screen.queryByRole('listbox')).not.toBe(null);
      });
      await flushMicrotasks();

      triggerRenders = 0;
      await user.keyboard('[ArrowDown][ArrowDown][ArrowDown]');
      await flushMicrotasks();

      // See the matching assertion in MenuRoot.test.tsx: the shared list-navigation hook must not
      // rebuild trigger props when the highlight moves.
      expect(triggerRenders).toBe(0);
    });
  });
});

hiddenInputTypeTests({
  render: createRenderer().render,
  createComponent: (props) => (
    <Select.Root {...props}>
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
    </Select.Root>
  ),
  getFocusTarget: () => screen.getByTestId('trigger'),
});

hiddenInputSizeTests({
  render: createRenderer().render,
  createComponent: (props) => (
    <Select.Root {...props}>
      <Select.Trigger>
        <Select.Value />
      </Select.Trigger>
    </Select.Root>
  ),
});

popupListConformanceTests({
  createComponent: ({ root, items, disabledItems, scrollerStyle, itemStyle, onItemClick }) => (
    <Select.Root {...root}>
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner alignItemWithTrigger={false}>
          <Select.Popup data-testid="popup">
            <Select.List data-testid="scroller" style={scrollerStyle}>
              {items.map((item) => (
                <Select.Item
                  value={item}
                  disabled={disabledItems.includes(item)}
                  style={itemStyle}
                  onClick={onItemClick}
                >
                  <Select.ItemText>{item}</Select.ItemText>
                </Select.Item>
              ))}
            </Select.List>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  ),
  render: createRenderer().render,
  itemRole: 'option',
  selectable: true,
  listEnd: 'stop',
});

popupConformanceTests({
  createComponent: (props) => (
    <Select.Root {...props.root}>
      <Select.Trigger {...props.trigger}>
        <Select.Value />
      </Select.Trigger>
      <Select.Portal {...props.portal}>
        <Select.Positioner>
          <Select.Popup {...props.popup}>
            <Select.Item>Item</Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  ),
  render: createRenderer().render,
  triggerMouseAction: 'click',
  expectedPopupRole: 'listbox',
  alwaysMounted: 'only-after-open',
});
