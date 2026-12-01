import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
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
    const hidden = container.querySelector('input[name="fruit"]');
    expect(hidden).not.toBeNull();

    await user.click(input);
    await flushMicrotasks();
    await user.click(screen.getByText('banana'));
    await flushMicrotasks();

    const formData = new FormData(container.querySelector('form')!);
    expect(formData.get('fruit')).toBe('banana');
  });
});
