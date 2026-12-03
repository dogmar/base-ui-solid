import { createSignal, flush } from 'solid-js';
import { isJSDOM, createRenderer, act, describeConformance } from '#test-utils';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { JSX } from '@solidjs/web';
import userEvent from '@testing-library/user-event';
import { REASONS } from '../../internals/reasons';
import { Combobox } from '..';
import { Field } from '../../field';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function TestCombobox(props: { rootProps?: any; inputProps?: any }): JSX.Element {
  return (
    <Combobox.Root items={['apple', 'banana', 'cherry']} {...(props.rootProps ?? {})}>
      <Combobox.Input data-testid="input" {...(props.inputProps ?? {})} />
      <Combobox.Portal>
        <Combobox.Positioner>
          <Combobox.Popup>
            <Combobox.List>
              {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}

describe('<Combobox.Input />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an input element', () => {
    render(() => <TestCombobox />);
    expect(screen.getByTestId('input').tagName).toBe('INPUT');
  });

  it('disables text helpers for the combobox pattern', () => {
    render(() => <TestCombobox />);
    const input = screen.getByTestId('input');
    expect(input).toHaveAttribute('autocomplete', 'off');
    expect(input).toHaveAttribute('spellcheck', 'false');
    expect(input).toHaveAttribute('autocapitalize', 'none');
  });

  it('respects the disabled prop on the input alone', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox inputProps={{ disabled: true }} />);
    const input = screen.getByTestId('input');

    expect(input).toHaveAttribute('disabled');
    expect(input).toHaveAttribute('data-disabled');

    await user.click(input);
    await flushMicrotasks();
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('sets aria-readonly and readonly when readOnly', () => {
    render(() => <TestCombobox rootProps={{ readOnly: true }} />);
    const input = screen.getByTestId('input');
    expect(input).toHaveAttribute('readonly');
    expect(input).toHaveAttribute('aria-readonly', 'true');
  });

  it('sets aria-required and required when required (selection mode uses hidden input)', () => {
    render(() => <TestCombobox rootProps={{ required: true }} />);
    const input = screen.getByTestId('input');
    expect(input).toHaveAttribute('aria-required', 'true');
    // In single selection mode the hidden input carries the native `required`.
    expect(input).not.toHaveAttribute('required');
  });

  it('exposes data-popup-open while open', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox />);
    const input = screen.getByTestId('input');

    expect(input).not.toHaveAttribute('data-popup-open');

    await user.click(input);
    await flushMicrotasks();

    expect(input).toHaveAttribute('data-popup-open');
  });

  it('marks the field focused/touched through Field.Root', async () => {
    const user = userEvent.setup();
    render(() => (
      <Field.Root>
        <TestCombobox rootProps={{ openOnInputClick: false }} />
      </Field.Root>
    ));
    const input = screen.getByTestId('input');

    await user.click(input);
    await flushMicrotasks();
    expect(input).toHaveAttribute('data-focused');

    (input as HTMLInputElement).blur();
    await flushMicrotasks();
    await waitFor(() => {
      expect(input).toHaveAttribute('data-touched');
    });
  });

  it('is labelled by Field.Label', async () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Fruit</Field.Label>
        <TestCombobox />
      </Field.Root>
    ));
    await flushMicrotasks();

    const input = screen.getByTestId('input');
    const label = screen.getByTestId('label');
    expect(input).toHaveAttribute('aria-labelledby', label.id);
  });

  it('clears the highlight when the user resumes typing without autoHighlight', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox />);
    const input = screen.getByTestId('input');

    await user.click(input);
    await flushMicrotasks();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(input).toHaveAttribute('aria-activedescendant');
    });

    await user.keyboard('a');
    await flushMicrotasks();

    await waitFor(() => {
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });
  });

  it('snaps back a typed value rejected by a controlled inputValue', async () => {
    const user = userEvent.setup();
    render(() => <TestCombobox rootProps={{ inputValue: 'fixed' }} />);
    const input = screen.getByTestId('input') as HTMLInputElement;

    expect(input.value).toBe('fixed');

    await user.click(input);
    await user.keyboard('a');
    await flushMicrotasks();

    await waitFor(() => {
      expect(input.value).toBe('fixed');
    });
  });

  it('owns the form value in selection mode "none" via Autocomplete', async () => {
    const user = userEvent.setup();
    const { container } = render(() => (
      <form>
        <TestCombobox rootProps={{ name: 'fruit' }} />
      </form>
    ));
    const input = screen.getByTestId('input');

    // Single selection mode: the hidden input owns the name.
    expect(input).not.toHaveAttribute('name');
    // eslint-disable-next-line testing-library/no-container -- Hidden inputs have no accessible role; inspect the native form control.
    const hidden = container.querySelector('input[name="fruit"]');
    expect(hidden).not.toBeNull();

    await user.click(input);
    await flushMicrotasks();
    await user.click(screen.getByText('banana'));
    await flushMicrotasks();

    // eslint-disable-next-line testing-library/no-container -- Inspect native form serialization through the rendered form.
    const formData = new FormData(container.querySelector('form')!);
    expect(formData.get('fruit')).toBe('banana');
  });

  describe('Space key', () => {
    function SpaceCombobox(props: { rootProps?: any }): JSX.Element {
      return (
        <Combobox.Root defaultOpen {...(props.rootProps ?? {})}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      );
    }

    it('toggles the highlighted item with Space in multiple mode while keeping the popup open', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <SpaceCombobox rootProps={{ multiple: true, onValueChange }} />);
      await flushMicrotasks();

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.keyboard('{ArrowDown}');
      const option = screen.getByRole('option', { name: 'apple' });
      expect(option).toHaveAttribute('data-highlighted');
      expect(option).not.toHaveAttribute('data-selected');
      expect(input.value).toBe('');
      expect(input).toHaveFocus();

      await user.keyboard(' ');
      await flushMicrotasks();

      expect(onValueChange.mock.lastCall?.[0]).toEqual(['apple']);
      expect(option).toHaveAttribute('data-selected');
      expect(option).toHaveAttribute('data-highlighted');
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(input.value).toBe('');
      expect(input).toHaveFocus();

      await user.keyboard(' ');
      await flushMicrotasks();

      expect(onValueChange.mock.lastCall?.[0]).toEqual([]);
      expect(option).not.toHaveAttribute('data-selected');
      expect(screen.getByRole('listbox')).toBeInTheDocument();
      expect(input.value).toBe('');
      expect(input).toHaveFocus();
    });

    it('ignores Space in an empty input without a highlighted item', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <SpaceCombobox rootProps={{ onValueChange }} />);
      await flushMicrotasks();

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      expect(screen.getByRole('option')).not.toHaveAttribute('data-highlighted');

      await user.keyboard(' ');
      await flushMicrotasks();

      expect(input.value).toBe('');
      expect(onValueChange).not.toHaveBeenCalled();
      expect(screen.getByRole('listbox')).not.toBe(null);
    });

    it('types Space into a non-empty input with a highlighted item', async () => {
      const user = userEvent.setup();
      const onValueChange = vi.fn();
      render(() => <SpaceCombobox rootProps={{ onValueChange }} />);
      await flushMicrotasks();

      const input = screen.getByRole<HTMLInputElement>('combobox');
      await user.click(input);
      await user.keyboard('a{ArrowDown}');
      expect(screen.getByRole('option')).toHaveAttribute('data-highlighted');

      await user.keyboard(' ');
      await flushMicrotasks();

      expect(input.value).toBe('a ');
      expect(onValueChange).not.toHaveBeenCalled();
    });
  });

  describeConformance(
    (props) => <Combobox.Input {...props} />,
    () => ({
      refInstanceof: window.HTMLInputElement,
      render(node) {
        return render(() => <Combobox.Root>{node()}</Combobox.Root>);
      },
    }),
  );

  describe('prop: disabled', () => {
    it('should render aria-disabled attribute when disabled', async () => {
      await renderUpstream(() => (
        <Combobox.Root>
          <Combobox.Input disabled data-testid="input" />
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('disabled');
    });

    it('should inherit disabled state from ComboboxRoot', async () => {
      await renderUpstream(() => (
        <Combobox.Root disabled>
          <Combobox.Input data-testid="input" />
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('disabled');
    });

    it('should inherit disabled state from Field.Root', async () => {
      await renderUpstream(() => (
        <Field.Root disabled>
          <Combobox.Root>
            <Combobox.Input data-testid="input" />
          </Combobox.Root>
        </Field.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('disabled');
    });

    it('should not open popup when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root>
          <Combobox.Input disabled data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('should prioritize local disabled over root disabled', async () => {
      await renderUpstream(() => (
        <Combobox.Root disabled={false}>
          <Combobox.Input disabled data-testid="input" />
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('disabled');
    });
  });

  describe('rendering as a different element', () => {
    it('renders as a <textarea> without an invalid `type` attribute and stays editable', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" render="textarea" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId<HTMLTextAreaElement>('input');
      expect(input.tagName).toBe('TEXTAREA');
      expect(input).not.toHaveAttribute('type');

      await user.type(input, 'app');
      expect(input.value).toBe('app');
    });

    it('applies combobox aria attributes to a <textarea> only while the popup is open', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" render="textarea" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      // Closed: combobox semantics are not exposed on a non-input control.
      expect(input).not.toHaveAttribute('role', 'combobox');
      expect(input).not.toHaveAttribute('aria-expanded');
      expect(input).not.toHaveAttribute('aria-controls');

      await user.type(input, 'a');
      const listbox = await screen.findByRole('listbox');

      // Open: the combobox ARIA contract is applied to the textarea.
      expect(input).toHaveAttribute('role', 'combobox');
      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(input).toHaveAttribute('aria-controls', listbox.id);
    });

    it('applies combobox aria attributes to an inline <textarea> before it is interacted with', async () => {
      await renderUpstream(() => (
        <Combobox.Root inline items={['apple', 'banana']}>
          <Combobox.Input data-testid="input" render="textarea" />
          <Combobox.List>
            {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
          </Combobox.List>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      const listbox = screen.getByRole('listbox');

      expect(input).toHaveAttribute('role', 'combobox');
      expect(input).toHaveAttribute('aria-expanded', 'true');
      expect(input).toHaveAttribute('aria-controls', listbox.id);
      expect(input).toHaveAttribute('aria-haspopup', 'listbox');
      expect(input).toHaveAttribute('aria-autocomplete', 'list');
    });
  });

  describe('prop: readOnly', () => {
    it('should render aria-readonly and readonly attributes when readOnly', async () => {
      await renderUpstream(() => (
        <Combobox.Root readOnly>
          <Combobox.Input data-testid="input" />
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('aria-readonly', 'true');
      expect(input).toHaveAttribute('readonly');
    });

    it('should open popup when readOnly', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root readOnly>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      expect(await screen.findByRole('listbox')).toHaveAttribute('aria-readonly', 'true');
    });

    it('should not change the input value when typing while readOnly', async () => {
      const onInputValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root readOnly onInputValueChange={onInputValueChange}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                  <Combobox.Item value="b">b</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await user.type(input, 'a');

      expect(input).toHaveValue('');
      expect(onInputValueChange).not.toHaveBeenCalled();
    });

    it('allows interactions when readOnly={false}', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root readOnly={false}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="a">a</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      await waitFor(() => {
        screen.getByRole('option', { name: 'a' });
      });
      await user.click(screen.getByRole('option', { name: 'a' }));
      expect(input).toHaveValue('a');
    });
  });

  describe('prop: required', () => {
    it('sets aria-required attribute when required', async () => {
      await renderUpstream(() => (
        <Combobox.Root required>
          <Combobox.Input data-testid="input" />
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      expect(input).toHaveAttribute('aria-required', 'true');
    });
  });

  describe('interaction behavior', () => {
    it('clears selected value when input text is cleared (single selection)', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']} defaultValue="apple">
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      expect(input.value).toBe('apple');

      await user.clear(input);

      expect(input.value).toBe('');

      await user.type(input, 'a');
      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));

      const options = screen.getAllByRole('option');
      options.forEach((opt) => {
        expect(opt).not.toHaveAttribute('aria-selected', 'true');
      });
    });

    it('should open popup on typing when enabled', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                  <Combobox.Item value="banana">banana</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.type(input, 'a');

      expect(screen.getByRole('listbox')).not.toBe(null);
    });

    it('should handle multiple selection with chips when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root multiple disabled defaultValue={['apple']}>
          <Combobox.Input data-testid="input" />
          <Combobox.Chips>
            <Combobox.Chip data-testid="chip">
              apple
              <Combobox.ChipRemove data-testid="remove" />
            </Combobox.Chip>
          </Combobox.Chips>
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                  <Combobox.Item value="banana">banana</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      const chip = screen.getByTestId('chip');
      const remove = screen.getByTestId('remove');

      expect(input).toHaveAttribute('disabled');
      expect(chip).toHaveAttribute('aria-disabled', 'true');
      expect(remove).toHaveAttribute('aria-disabled', 'true');

      await user.type(input, '{backspace}');
      expect(screen.getByTestId('chip')).not.toBe(null);
    });

    it('should move focus to clear button when pressing Escape and popup is closed', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']} defaultValue="apple">
          <Combobox.Input data-testid="input" />
          <Combobox.Clear data-testid="clear" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                  <Combobox.Item value="banana">banana</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      input.focus();
      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(input.value).toBe('');
      });

      await user.type(input, 'a');

      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });
      await user.click(screen.getByRole('option', { name: 'apple' }));

      await user.type(input, 'a');
      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(input.value).toBe('apple');
      });
      expect(screen.queryByRole('listbox')).toBe(null);

      await user.keyboard('{Escape}');

      await waitFor(() => {
        expect(input.value).toBe('');
      });
    });

    it('pressing Home moves caret to start', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root>
          <Combobox.Input />
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      input.focus();
      await user.type(input, 'banana');
      expect(input.value).toBe('banana');

      await user.keyboard('{Home}');

      expect(input.selectionStart).toBe(0);
      expect(input.selectionEnd).toBe(0);
    });

    it('pressing End moves caret to end', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root>
          <Combobox.Input />
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');

      input.focus();
      await user.type(input, 'apple');
      expect(input.value).toBe('apple');

      await user.keyboard('{End}');

      expect(input.selectionStart).toBe(input.value.length);
      expect(input.selectionEnd).toBe(input.value.length);
    });

    it.skipIf(isJSDOM)(
      'scrolls to the start and end when pressing Home/End on overflowing input',
      async () => {
        const { user } = await renderUpstream(() => (
          <Combobox.Root>
            <Combobox.Input style={{ width: '64px', 'font-size': '20px' }} />
          </Combobox.Root>
        ));

        const input = screen.getByRole<HTMLInputElement>('combobox');
        input.focus();

        await user.type(input, 'this is a very long combobox value');

        expect(input.scrollWidth).toBeGreaterThan(input.clientWidth);

        const expectedScroll = input.scrollWidth - input.clientWidth;

        expect(expectedScroll).toBeGreaterThan(0);

        input.scrollLeft = expectedScroll;
        input.setSelectionRange(input.value.length, input.value.length);

        await user.keyboard('{Home}');
        expect(input.selectionStart).toBe(0);
        expect(input.selectionEnd).toBe(0);
        expect(input.scrollLeft).toBe(0);

        await user.keyboard('{End}');
        expect(input.selectionStart).toBe(input.value.length);
        expect(input.selectionEnd).toBe(input.value.length);
        expect(Math.abs(input.scrollLeft - expectedScroll)).toBeLessThanOrEqual(2);
      },
    );

    it('clears the chip highlight when focus returns to the input', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root multiple defaultValue={['apple', 'banana', 'cherry']}>
          <Combobox.Chips>
            <Combobox.Chip data-testid="chip-apple">apple</Combobox.Chip>
            <Combobox.Chip data-testid="chip-banana">banana</Combobox.Chip>
            <Combobox.Chip data-testid="chip-cherry">cherry</Combobox.Chip>
            <Combobox.Input data-testid="input" />
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await act(async () => input.focus());
      await user.keyboard('{ArrowLeft}{ArrowLeft}');
      expect(screen.getByTestId('chip-banana')).toHaveFocus();

      await act(async () => input.focus());
      await user.keyboard('{ArrowLeft}');
      expect(screen.getByTestId('chip-cherry')).toHaveFocus();
    });

    it('removes the last chip after clicking from a chip back to the input', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root
          multiple
          openOnInputClick={false}
          defaultValue={['apple', 'banana', 'cherry']}
          onValueChange={handleValueChange}
        >
          <Combobox.Chips>
            <Combobox.Chip data-testid="chip-apple">apple</Combobox.Chip>
            <Combobox.Chip data-testid="chip-banana">banana</Combobox.Chip>
            <Combobox.Chip data-testid="chip-cherry">cherry</Combobox.Chip>
            <Combobox.Input data-testid="input" />
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('{ArrowLeft}');
      expect(screen.getByTestId('chip-cherry')).toHaveFocus();

      await user.click(input);
      expect(input).toHaveFocus();

      await user.keyboard('{Backspace}');

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toEqual(['apple', 'banana']);
    });

    it('removes the last chip after leaving a chip and tabbing back to the input', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <div>
          <button data-testid="outside">outside</button>
          <Combobox.Root
            multiple
            defaultValue={['apple', 'banana', 'cherry']}
            onValueChange={handleValueChange}
          >
            <Combobox.Chips>
              <Combobox.Chip data-testid="chip-apple">apple</Combobox.Chip>
              <Combobox.Chip data-testid="chip-banana">banana</Combobox.Chip>
              <Combobox.Chip data-testid="chip-cherry">cherry</Combobox.Chip>
              <Combobox.Input data-testid="input" />
            </Combobox.Chips>
          </Combobox.Root>
        </div>
      ));

      const input = screen.getByTestId('input');
      const outside = screen.getByTestId('outside');

      await user.click(outside);
      await user.tab();
      await user.keyboard('{ArrowLeft}');
      expect(screen.getByTestId('chip-cherry')).toHaveFocus();

      await user.click(outside);
      expect(outside).toHaveFocus();

      await user.tab();
      expect(input).toHaveFocus();

      await user.keyboard('{Backspace}');

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toEqual(['apple', 'banana']);
    });

    it('keeps focus on the input when navigating toward chips but none are rendered', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root multiple defaultValue={['apple']}>
          <Combobox.Chips>
            <Combobox.Input />
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');
      input.focus();
      input.setSelectionRange(0, 0);
      await user.keyboard('{ArrowLeft}');

      expect(input).toHaveFocus();
    });

    it('treats a null selectionStart as the beginning of a custom input', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root multiple defaultValue={['apple']}>
          <Combobox.Chips>
            <Combobox.Chip data-testid="chip">apple</Combobox.Chip>
            <Combobox.Input render="input" type="number" />
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('combobox');
      expect(input.selectionStart).toBe(null);
      input.focus();
      await user.keyboard('{ArrowLeft}');

      expect(screen.getByTestId('chip')).toHaveFocus();
    });

    it('keeps the popup open after modified keyboard navigation', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');
      input.focus();

      await user.keyboard('{Control>}{ArrowDown}{/Control}');
      expect(screen.getByRole('listbox')).not.toBe(null);
    });

    it('does not select an item for an IME keydown without a highlight', async () => {
      const onValueChange = vi.fn();
      await renderUpstream(() => (
        <Combobox.Root defaultOpen onValueChange={onValueChange}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  <Combobox.Item value="apple">apple</Combobox.Item>
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');
      input.focus();
      fireEvent.keyDown(input, { key: 'Enter', keyCode: 229, which: 229 });
      expect(onValueChange).not.toHaveBeenCalled();
    });

    it('clears a closed multiple value on Escape and stops propagation', async () => {
      const onValueChange = vi.fn();
      const onOuterKeyDown = vi.fn();
      const { user } = await renderUpstream(() => (
        <div onKeyDown={onOuterKeyDown}>
          <Combobox.Root multiple defaultValue={['apple']} onValueChange={onValueChange}>
            <Combobox.Input />
          </Combobox.Root>
        </div>
      ));

      screen.getByRole('combobox').focus();
      await user.keyboard('{Escape}');

      expect(onValueChange).toHaveBeenCalledWith([], expect.anything());
      expect(onOuterKeyDown).not.toHaveBeenCalled();
    });

    it('lets Escape propagate when a closed multiple value is already empty', async () => {
      const onOuterKeyDown = vi.fn();
      const { user } = await renderUpstream(() => (
        <div onKeyDown={onOuterKeyDown}>
          <Combobox.Root multiple defaultValue={[]}>
            <Combobox.Input />
          </Combobox.Root>
        </div>
      ));

      screen.getByRole('combobox').focus();
      await user.keyboard('{Escape}');

      expect(onOuterKeyDown).toHaveBeenCalled();
    });

    it('lets Escape propagate from a closed inline combobox', async () => {
      const onOuterKeyDown = vi.fn();
      const { user } = await renderUpstream(() => (
        <div onKeyDown={onOuterKeyDown}>
          <Combobox.Root inline defaultValue="apple">
            <Combobox.Input />
          </Combobox.Root>
        </div>
      ));

      screen.getByRole('combobox').focus();
      await user.keyboard('{Escape}');

      expect(onOuterKeyDown).toHaveBeenCalled();
    });

    it('closes on an empty composition update when input clicks do not open the popup', async () => {
      await renderUpstream(() => (
        <Combobox.Root
          defaultOpen
          defaultInputValue="x"
          openOnInputClick={false}
          filter={null}
          items={['apple']}
        >
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');
      fireEvent.compositionStart(input);
      fireEvent.input(input, { target: { value: '' } });

      await waitFor(() => {
        expect(screen.queryByRole('listbox')).toBe(null);
      });
    });

    it('clears the highlight on an empty composition update while staying open', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root defaultOpen defaultInputValue="x" filter={null} items={['apple']}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');
      input.focus();
      await user.keyboard('{ArrowDown}');
      expect(input).toHaveAttribute('aria-activedescendant');

      fireEvent.compositionStart(input);
      fireEvent.input(input, { target: { value: '' } });

      expect(screen.getByRole('listbox')).not.toBe(null);
      expect(input).not.toHaveAttribute('aria-activedescendant');
    });

    it('closes the popup when tabbing out', async () => {
      const { user } = await renderUpstream(() => (
        <div>
          <Combobox.Root>
            <Combobox.Input />
            <Combobox.Portal>
              <Combobox.Positioner>
                <Combobox.Popup>
                  <Combobox.List>
                    <Combobox.Item value="apple">apple</Combobox.Item>
                    <Combobox.Item value="banana">banana</Combobox.Item>
                  </Combobox.List>
                </Combobox.Popup>
              </Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
          <button type="button" data-testid="button">
            button
          </button>
        </div>
      ));

      const input = screen.getByRole('combobox');
      const button = screen.getByTestId('button');

      await user.click(input);

      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });

      await user.tab();

      await waitFor(() => {
        expect(button).toHaveFocus();
      });
      expect(screen.queryByRole('listbox')).toBe(null);

      await user.click(input);

      await waitFor(() => {
        expect(screen.getByRole('listbox')).not.toBe(null);
      });

      await user.tab();

      await waitFor(() => {
        expect(button).toHaveFocus();
      });
      expect(screen.queryByRole('listbox')).toBe(null);
    });

    it('should handle multiple selection with chips when readOnly', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root
          multiple
          readOnly
          defaultValue={['apple', 'banana']}
          onValueChange={handleValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  {value.map((item) => (
                    <Combobox.Chip>{item}</Combobox.Chip>
                  ))}
                  <Combobox.Input data-testid="input" />
                </>
              )}
            </Combobox.Value>
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      expect(input).toHaveAttribute('aria-readonly', 'true');

      await user.click(input);
      await user.keyboard('{Backspace}');

      expect(handleValueChange).not.toHaveBeenCalled();
      expect(screen.getByText('banana')).not.toBe(null);
    });

    it.skipIf(isJSDOM)(
      'preserves caret position when controlled and inserting in the middle',
      async () => {
        function Controlled() {
          const [value, setValue] = createSignal('');
          return (
            <Combobox.Root inputValue={value()} onInputValueChange={setValue}>
              <Combobox.Input />
            </Combobox.Root>
          );
        }

        // Exercise the browser's native selection. user-event installs a value setter
        // that moves the caret to the end even when the DOM value is unchanged.
        const { cdp } = await import('vitest/browser');
        const keyboard = cdp();
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        try {
          const container = frame.contentDocument!.body;
          const { getByRole } = render(() => <Controlled />, { container, baseElement: container });
          const input = getByRole<HTMLInputElement>('combobox');
          input.focus();
          await keyboard.send('Input.insertText', { text: 'abcd' });
          expect(input.value).toBe('abcd');

          // Place the caret after "ab".
          input.setSelectionRange(2, 2);
          expect(input.selectionStart).toBe(2);
          expect(input.selectionEnd).toBe(2);

          await keyboard.send('Input.insertText', { text: 'x' });
          await keyboard.send('Input.insertText', { text: 'x' });
          await keyboard.send('Input.insertText', { text: 'x' });
          expect(input.value).toBe('abxxxcd');
          expect(input.selectionStart).toBe(5);
          expect(input.selectionEnd).toBe(5);

          await keyboard.send('Input.insertText', { text: 'y' });
          expect(input.value).toBe('abxxxycd');
          expect(input.selectionStart).toBe(6);
          expect(input.selectionEnd).toBe(6);
        } finally {
          frame.remove();
        }
      },
    );

    it('does not restore an inline highlight after the highlighted slot is removed', async () => {
      function Test() {
        const [items, setItems] = createSignal(['apple']);
        return (
          <div>
            <Combobox.Root inline open items={items()}>
              <Combobox.Input />
              <Combobox.List>
                {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
              </Combobox.List>
            </Combobox.Root>
            <button type="button" onClick={() => setItems([])}>
              remove items
            </button>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);
      const input = screen.getByRole('combobox');
      input.focus();
      await user.keyboard('{ArrowDown}');
      expect(input).toHaveAttribute('aria-activedescendant');

      await user.click(screen.getByRole('button', { name: 'remove items' }));
      await user.click(input);

      expect(input).not.toHaveAttribute('aria-activedescendant');
    });

    it('removes the last rendered chip when pressing Backspace in an empty input', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root
          multiple
          defaultValue={['apple', 'banana', 'cherry']}
          onValueChange={handleValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  {value.slice(0, 2).map((item) => (
                    <Combobox.Chip>{item}</Combobox.Chip>
                  ))}
                  <Combobox.Input data-testid="input" />
                </>
              )}
            </Combobox.Value>
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('{Backspace}');

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toEqual(['apple', 'cherry']);
    });

    it('removes the last chip after tabbing from a chip back to the input', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root
          multiple
          open={false}
          defaultValue={['apple', 'banana', 'cherry']}
          onValueChange={handleValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  {value.map((item) => (
                    <Combobox.Chip data-testid={item}>{item}</Combobox.Chip>
                  ))}
                  <Combobox.Input data-testid="input" />
                </>
              )}
            </Combobox.Value>
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('{ArrowLeft}');
      expect(screen.getByTestId('cherry')).toHaveFocus();

      await user.tab();
      expect(input).toHaveFocus();

      await user.keyboard('{Backspace}');

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toEqual(['apple', 'banana']);
    });

    it('focuses the last chip with ArrowLeft after tabbing from a chip back to the input', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root multiple open={false} defaultValue={['apple', 'banana', 'cherry']}>
          <Combobox.Chips>
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  {value.map((item) => (
                    <Combobox.Chip data-testid={item}>{item}</Combobox.Chip>
                  ))}
                  <Combobox.Input data-testid="input" />
                </>
              )}
            </Combobox.Value>
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      const lastChip = screen.getByTestId('cherry');

      await user.click(input);
      await user.keyboard('{ArrowLeft}');
      expect(lastChip).toHaveFocus();

      await user.tab();
      expect(input).toHaveFocus();

      await user.keyboard('{ArrowLeft}');
      expect(lastChip).toHaveFocus();
    });

    it('removes the last selected value when no chips are rendered', async () => {
      const handleValueChange = vi.fn();
      const { user } = await renderUpstream(() => (
        <Combobox.Root
          multiple
          defaultValue={['apple', 'banana']}
          onValueChange={handleValueChange}
        >
          <Combobox.Chips>
            <Combobox.Value>
              {(value: string[]) => (
                <>
                  <span>{`+${value.length} selected`}</span>
                  <Combobox.Input data-testid="input" />
                </>
              )}
            </Combobox.Value>
          </Combobox.Chips>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');

      await user.click(input);
      await user.keyboard('{Backspace}');

      expect(handleValueChange.mock.calls.length).toBe(1);
      expect(handleValueChange.mock.calls[0][0]).toEqual(['apple']);
    });
  });

  describe('data state attributes', () => {
    it.skipIf(isJSDOM)('sets data-popup-side to the current popup side', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple']}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner side="right">
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');
      expect(input).not.toHaveAttribute('data-popup-side');

      await user.click(input);

      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBe(null));
      expect(input).toHaveAttribute('data-popup-side', 'right');

      await user.click(document.body);

      await waitFor(() => expect(screen.queryByRole('listbox')).toBe(null));
      expect(input).not.toHaveAttribute('data-popup-side');
    });

    it('toggles data-list-empty when the filtered list is empty', async () => {
      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']}>
          <Combobox.Input />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByRole('combobox');

      await user.click(input);

      await waitFor(() => expect(screen.getByRole('listbox')).not.toBe(null));
      expect(input).not.toHaveAttribute('data-list-empty');

      await user.type(input, 'zzz');

      expect(input).toHaveAttribute('data-list-empty');

      await user.clear(input);

      expect(input).not.toHaveAttribute('data-list-empty');
    });
  });

  describe('onOpenChange reason', () => {
    it('fires with reason input-press when Input is clicked', async () => {
      const onOpenChange = vi.fn();

      const { user } = await renderUpstream(() => (
        <Combobox.Root items={['apple', 'banana']} onOpenChange={onOpenChange}>
          <Combobox.Input data-testid="input" />
          <Combobox.Portal>
            <Combobox.Positioner>
              <Combobox.Popup>
                <Combobox.List>
                  {(item: string) => <Combobox.Item value={item}>{item}</Combobox.Item>}
                </Combobox.List>
              </Combobox.Popup>
            </Combobox.Positioner>
          </Combobox.Portal>
        </Combobox.Root>
      ));

      const input = screen.getByTestId('input');
      await user.click(input);

      expect(onOpenChange.mock.calls.length).toBeGreaterThan(0);
      expect(onOpenChange.mock.lastCall?.[0]).toBe(true);
      expect(onOpenChange.mock.lastCall?.[1].reason).toBe(REASONS.inputPress);
    });
  });
});
