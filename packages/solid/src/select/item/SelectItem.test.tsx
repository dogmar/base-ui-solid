import { isJSDOM, createRenderer, act, describeConformance } from '#test-utils';

import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { createSignal, flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import userEvent from '@testing-library/user-event';

import { Select } from '..';

import { useSelectRootContext } from '../root/SelectRootContext';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestSelect(props: {
  rootProps?: Select.Root.Props<string> | undefined;
  itemProps?: Partial<Select.Item.Props> | undefined;
}): JSX.Element {
  return (
    <Select.Root {...(props.rootProps ?? {})}>
      <Select.Trigger data-testid="trigger">
        <Select.Value />
      </Select.Trigger>
      <Select.Portal>
        <Select.Positioner>
          <Select.Popup>
            <Select.Item value="a">a</Select.Item>
            <Select.Item value="b" {...(props.itemProps ?? {})}>
              b
            </Select.Item>
          </Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  );
}

describe('<Select.Item />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('removes the registered value when a NaN option unmounts', async () => {
    let values: unknown[] = [];
    function ReadRegistration() {
      values = useSelectRootContext().context.valuesRef.current;
      return null;
    }
    const [visible, setVisible] = createSignal(true);
    await renderUpstream(() => (
      <Select.Root defaultOpen>
        <ReadRegistration />
        <Select.Trigger />
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              {visible() && <Select.Item value={NaN}>Not a number</Select.Item>}
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));
    expect(screen.getByRole('option')).toHaveTextContent('Not a number');
    expect(values).toContainEqual(NaN);
    await act(async () => {
      setVisible(false);
    });
    expect(screen.queryByRole('option')).toBeNull();
    expect(values).not.toContainEqual(NaN);
  });

  it('renders options with the correct role and default aria-selected', async () => {
    render(() => <TestSelect />);

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const options = screen.getAllByRole('option');
    expect(options).toHaveLength(2);
    for (const option of options) {
      expect(option).toHaveAttribute('aria-selected', 'false');
      expect(option).not.toHaveAttribute('data-selected');
    }
  });

  it('marks the selected item with aria-selected and data-selected', async () => {
    render(() => <TestSelect rootProps={{ defaultValue: 'b' }} />);

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const optionB = screen.getByRole('option', { name: 'b' });
    expect(optionB).toHaveAttribute('aria-selected', 'true');
    expect(optionB).toHaveAttribute('data-selected', '');

    const optionA = screen.getByRole('option', { name: 'a' });
    expect(optionA).toHaveAttribute('aria-selected', 'false');
    expect(optionA).not.toHaveAttribute('data-selected');
  });

  it('selects a value on click', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(() => <TestSelect rootProps={{ onValueChange }} />);

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    await user.click(screen.getByRole('option', { name: 'b' }));
    await flushMicrotasks();

    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange.mock.calls[0][0]).toBe('b');
  });

  describe('prop: disabled', () => {
    it('renders aria-disabled and data-disabled and blocks selection', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <TestSelect rootProps={{ onValueChange }} itemProps={{ disabled: true }} />);

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      const optionB = screen.getByRole('option', { name: 'b' });
      expect(optionB).toHaveAttribute('aria-disabled', 'true');
      expect(optionB).toHaveAttribute('data-disabled', '');

      await user.click(optionB);
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describe('prop: label', () => {
    it('is used for typeahead matching instead of the text content', async () => {
      const user = userEvent.setup();
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="a" label="Apple">
                  first
                </Select.Item>
                <Select.Item value="b" label="Banana">
                  second
                </Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      (screen.getByRole('listbox') as HTMLElement).focus();
      await user.keyboard('Ban');
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'second' })).toHaveAttribute(
        'data-highlighted',
        '',
      );
    });
  });

  it('highlights the item on hover by default', async () => {
    const user = userEvent.setup();
    render(() => <TestSelect />);

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const optionB = screen.getByRole('option', { name: 'b' });
    await user.hover(optionB);
    await flushMicrotasks();

    expect(optionB).toHaveAttribute('data-highlighted', '');
  });

  it('does not highlight the item on hover when highlightItemOnHover is false', async () => {
    const user = userEvent.setup();
    render(() => <TestSelect rootProps={{ highlightItemOnHover: false }} />);

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const optionB = screen.getByRole('option', { name: 'b' });
    await user.hover(optionB);
    await flushMicrotasks();

    expect(optionB).not.toHaveAttribute('data-highlighted');
  });

  describeConformance(
    (props) => <Select.Item value="" {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      button: true,
      render(node) {
        return render(() => <Select.Root open>{node()}</Select.Root>);
      },
    }),
  );

  it('treats a null value as an empty selection in multiple mode', async () => {
    const handleValueChange = vi.fn();

    // A controlled multiple select can legitimately be handed `null` (for example while its
    // value is still loading) instead of an array.
    const { user } = await renderUpstream(() => (
      <Select.Root multiple value={null} onValueChange={handleValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    await user.click(screen.getByTestId('trigger'));

    const option = await screen.findByRole('option', { name: 'one' });
    expect(option).toHaveAttribute('aria-selected', 'false');

    await user.click(option);

    expect(handleValueChange).toHaveBeenCalledWith(['one'], expect.anything());
  });

  it.skipIf(!isJSDOM)('navigating with keyboard should focus item', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
              <Select.Item value="three">three</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByRole('listbox')).not.toBe(null);
    });
    await waitFor(() => {
      expect(screen.getByText('one')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await waitFor(() => {
      expect(screen.getByText('two')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await waitFor(() => {
      expect(screen.getByText('three')).toHaveFocus();
    });
  });

  it.skipIf(!isJSDOM)('should select item when Enter key is pressed', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    await user.keyboard('{ArrowDown}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(screen.getByTestId('value').textContent).toBe('two');
    });
  });

  it('should focus disabled items', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two" disabled>
                two
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    await act(() => screen.getByTestId('trigger').focus());
    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'one' })).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'two' })).toHaveFocus();
    });
  });

  it('should not select disabled item', async () => {
    const handleValueChange = vi.fn();
    const { user } = await renderUpstream(() => (
      <Select.Root onValueChange={handleValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two" disabled>
                two
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    await user.click(screen.getByTestId('trigger'));
    await user.click(await screen.findByRole('option', { name: 'two' }));

    expect(handleValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('value').textContent).toBe('');
    expect(screen.getByRole('listbox')).toBeVisible();
  });

  it('should not select disabled item when Enter is pressed', async () => {
    const handleValueChange = vi.fn();
    const { user } = await renderUpstream(() => (
      <Select.Root onValueChange={handleValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two" disabled>
                two
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    await act(() => screen.getByTestId('trigger').focus());
    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'one' })).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'two' })).toHaveFocus();
    });

    await user.keyboard('{Enter}');

    expect(handleValueChange).not.toHaveBeenCalled();
    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('inherits the disabled state from the root', async () => {
    const handleClick = vi.fn();

    const { user } = await renderUpstream(() => (
      <Select.Root open disabled>
        <Select.Trigger>
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one" onClick={handleClick}>
                one
              </Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const item = screen.getByRole('option', { name: 'one' });
    expect(item).toHaveAttribute('data-disabled');

    await user.click(item);

    expect(handleClick).not.toHaveBeenCalled();
    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('should call onClick exactly once for a regular click', async () => {
    const handleClick = vi.fn();

    await renderUpstream(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one" onClick={handleClick}>
                one
              </Select.Item>
              <Select.Item value="two">two</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    fireEvent.click(screen.getByRole('option', { name: 'one' }));
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('one');
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it('should select an unhighlighted item with the mouse', async () => {
    await renderUpstream(() => (
      <Select.Root defaultOpen highlightItemOnHover={false}>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const option = screen.getByRole('option', { name: 'two' });

    expect(option).not.toHaveAttribute('data-highlighted');

    fireEvent.pointerDown(option, { pointerType: 'mouse' });
    fireEvent.mouseDown(option);
    fireEvent.mouseUp(option);
    fireEvent.click(option, { detail: 1 });

    await waitFor(() => {
      expect(screen.getByTestId('value').textContent).toBe('two');
    });
  });

  it('should highlight a hovered item and commit it with a mouse click', async () => {
    const onValueChange = vi.fn();

    await renderUpstream(() => (
      <Select.Root onValueChange={onValueChange}>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
              <Select.Item value="three">three</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');

    fireEvent.pointerDown(trigger, { pointerType: 'mouse' });
    fireEvent.mouseDown(trigger);
    fireEvent.pointerUp(trigger, { pointerType: 'mouse' });
    fireEvent.mouseUp(trigger);
    fireEvent.click(trigger);
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBe(null);
    });

    const option = screen.getByRole('option', { name: 'two' });

    fireEvent.pointerEnter(option, { pointerType: 'mouse' });
    fireEvent.mouseMove(option);

    await waitFor(() => {
      expect(option).toHaveAttribute('data-highlighted');
    });

    fireEvent.pointerDown(option, { pointerType: 'mouse' });
    fireEvent.mouseDown(option);
    fireEvent.pointerUp(option, { pointerType: 'mouse' });
    fireEvent.mouseUp(option);
    fireEvent.click(option);
    await flushMicrotasks();

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('two', expect.anything());
    await waitFor(() => {
      expect(screen.getByTestId('value').textContent).toBe('two');
    });
  });

  it('should ignore an unhighlighted item with a generic virtual click', async () => {
    await renderUpstream(() => (
      <Select.Root defaultOpen highlightItemOnHover={false}>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const option = screen.getByRole('option', { name: 'two' });

    expect(option).not.toHaveAttribute('data-highlighted');

    fireEvent.click(option, { detail: 0 });
    await flushMicrotasks();

    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('should focus the selected item upon opening the popup', async () => {
    const { user } = await renderUpstream(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value data-testid="value" />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner>
            <Select.Popup>
              <Select.Item value="one">one</Select.Item>
              <Select.Item value="two">two</Select.Item>
              <Select.Item value="three">three</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await user.click(screen.getByRole('option', { name: 'three' }));
    fireEvent.click(trigger);

    await waitFor(() => {
      expect(screen.getByRole('option', { name: 'three' })).toHaveFocus();
    });
  });

  it.skipIf(isJSDOM)(
    'should allow pointer click after a typeahead sequence that ends with Space',
    async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen>
          <Select.Trigger data-testid="trigger">
            <Select.Value data-testid="value" />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner>
              <Select.Popup>
                <Select.Item value="one">Item One</Select.Item>
                <Select.Item value="two">Item Two</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const [firstItem, secondItem] = screen.getAllByRole('option');

      await act(async () => {
        firstItem.focus();
      });

      await user.keyboard('item t ');

      await waitFor(() => {
        expect(secondItem).toHaveFocus();
      });

      await user.click(secondItem);

      await waitFor(() => {
        expect(screen.getByTestId('value').textContent).toBe('two');
      });
    },
  );

  describe('style hooks', () => {
    it('should apply data-highlighted attribute when item is highlighted', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultValue="a">
          <Select.Trigger data-testid="trigger" />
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

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'a' })).toHaveAttribute('data-highlighted', '');
      expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-highlighted');

      await waitFor(() => expect(screen.getByRole('option', { name: 'a' })).toHaveFocus());
      await user.keyboard('{ArrowDown}');
      await flushMicrotasks();

      expect(screen.getByRole('option', { name: 'a' })).not.toHaveAttribute('data-highlighted');
      expect(screen.getByRole('option', { name: 'b' })).toHaveAttribute('data-highlighted', '');
    });

    it('should apply data-selected attribute when item is selected', async () => {
      await renderUpstream(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger" />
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

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      fireEvent.click(screen.getByRole('option', { name: 'a' }));
      await flushMicrotasks();

      fireEvent.click(screen.getByTestId('trigger'));
      await waitFor(() => {
        expect(screen.getByRole('option', { name: 'a' })).toHaveAttribute('data-selected', '');
      });
      expect(screen.getByRole('option', { name: 'b' })).not.toHaveAttribute('data-selected');
    });
  });
});
