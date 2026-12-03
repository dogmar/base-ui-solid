import {
  captureRenderError,
  createClipboardData,
  createRenderer,
  act,
  describeConformance,
} from '#test-utils';
import { expect, vi, describe, it, onTestFinished } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { OTPField } from '../index';
import { Field } from '../../field';
import { DirectionProvider } from '../../direction-provider';
import type { OTPFieldRootProps } from '../root/OTPFieldRoot';
import { REASONS } from '../../internals/reasons';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

const OTP_LENGTH = 6;

type OTPProps = Omit<OTPFieldRootProps, 'children' | 'length'> & { length?: number };

function Otp(props: OTPProps) {
  return (
    <OTPField.Root length={OTP_LENGTH} {...props}>
      {Array.from({ length: props.length ?? OTP_LENGTH }, () => (
        <OTPField.Input />
      ))}
    </OTPField.Root>
  );
}

// user-event instruments focused inputs and collapses their selection on every
// value assignment, even when the browser would preserve it for the same value.
async function renderWithNativeSelection(defaultValue: string) {
  const iframe = document.createElement('iframe');
  document.body.append(iframe);
  onTestFinished(() => iframe.remove());
  const doc = iframe.contentDocument!;
  const { getAllByRole } = render(() => <Otp defaultValue={defaultValue} />, {
    container: doc.body,
    baseElement: doc.body,
  });
  await flushMicrotasks();
  return { doc, inputs: getAllByRole<HTMLInputElement>('textbox') };
}

function getInputs() {
  return screen.getAllByRole('textbox') as HTMLInputElement[];
}

function getValues() {
  return getInputs()
    .map((input) => input.value)
    .join('');
}

function pasteText(target: HTMLElement, value: string) {
  fireEvent.paste(target, {
    clipboardData: createClipboardData(value),
  });
}

describe('<OTPField.Input />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders one textbox per slot', async () => {
    render(() => <Otp />);
    await flushMicrotasks();

    expect(getInputs()).toHaveLength(OTP_LENGTH);
  });

  it('moves focus with arrow keys', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    await flushMicrotasks();

    fireEvent.keyDown(inputs[0], { key: 'ArrowRight' });
    await flushMicrotasks();
    expect(inputs[1]).toHaveFocus();

    fireEvent.keyDown(inputs[1], { key: 'ArrowLeft' });
    await flushMicrotasks();
    expect(inputs[0]).toHaveFocus();
  });

  it('moves focus with arrow keys in RTL', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <Otp defaultValue="123456" />
      </DirectionProvider>
    ));
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    await flushMicrotasks();

    fireEvent.keyDown(inputs[0], { key: 'ArrowLeft' });
    await flushMicrotasks();
    expect(inputs[1]).toHaveFocus();

    fireEvent.keyDown(inputs[1], { key: 'ArrowRight' });
    await flushMicrotasks();
    expect(inputs[0]).toHaveFocus();
  });

  it('redirects focus to the first empty slot when a later empty slot is focused', async () => {
    render(() => <Otp defaultValue="12" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[4].focus();
    await flushMicrotasks();

    expect(inputs[2]).toHaveFocus();
  });

  it('moves focus to the next slot after typing', async () => {
    render(() => <Otp />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.input(inputs[0], { target: { value: '1' } });
    await flushMicrotasks();

    expect(inputs[0].value).toBe('1');
    expect(inputs[1]).toHaveFocus();
  });

  it('commits an IME composition once on compositionend instead of per intermediate change', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp validationType="alphanumeric" onValueChange={onValueChange} />);
    await flushMicrotasks();

    const inputs = getInputs();
    const firstInput = inputs[0];
    firstInput.focus();
    await flushMicrotasks();

    fireEvent.compositionStart(firstInput);

    // Safari can surface in-progress IME text through `input` as an accumulating string.
    fireEvent.input(firstInput, { target: { value: 'd' } });
    fireEvent.input(firstInput, { target: { value: 'dd' } });
    fireEvent.input(firstInput, { target: { value: 'ddd' } });
    await flushMicrotasks();

    // No value commits while the composition is active; the text is only buffered for display.
    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputs.map((input) => input.value)).toEqual(['ddd', '', '', '', '', '']);

    fireEvent.compositionEnd(firstInput, { target: { value: 'ddd' } });
    await flushMicrotasks();

    // The final composed value commits once across three slots, not six.
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith('ddd', expect.anything());
    expect(inputs.map((input) => input.value)).toEqual(['d', 'd', 'd', '', '', '']);
    expect(document.activeElement).toBe(inputs[3]);
  });

  it('reports characters rejected from a committed IME composition', async () => {
    const onValueChange = vi.fn();
    const onValueInvalid = vi.fn();
    render(() => <Otp onValueChange={onValueChange} onValueInvalid={onValueInvalid} />);
    await flushMicrotasks();

    const inputs = getInputs();
    const firstInput = inputs[0];
    firstInput.focus();
    await flushMicrotasks();

    fireEvent.compositionStart(firstInput);
    fireEvent.input(firstInput, { target: { value: '1a' } });
    await flushMicrotasks();

    expect(onValueInvalid).not.toHaveBeenCalled();

    fireEvent.compositionEnd(firstInput, { target: { value: '1a' } });
    await flushMicrotasks();

    expect(onValueInvalid).toHaveBeenCalledTimes(1);
    expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1a');
    expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenLastCalledWith('1', expect.anything());
    expect(inputs.map((input) => input.value)).toEqual(['1', '', '', '', '', '']);
    expect(document.activeElement).toBe(inputs[1]);
  });

  it('ignores keyboard commands while a composition is buffered', async () => {
    const onValueChange = vi.fn();
    render(() => (
      <Otp validationType="alphanumeric" defaultValue="12" onValueChange={onValueChange} />
    ));
    await flushMicrotasks();

    const inputs = getInputs();
    const thirdInput = inputs[2];
    thirdInput.focus();
    await flushMicrotasks();

    fireEvent.compositionStart(thirdInput);
    fireEvent.input(thirdInput, { target: { value: 'a' } });
    await flushMicrotasks();

    // iOS Safari fires a real `Backspace` keydown while the IME is still composing.
    fireEvent.keyDown(thirdInput, { key: 'Backspace' });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(thirdInput);
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', 'a', '', '', '']);

    // The IME deleted its own text, so the composition ends empty and nothing commits.
    fireEvent.compositionEnd(thirdInput, { target: { value: '' } });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '', '', '', '']);
  });

  it.each([{ prop: 'disabled' as const }, { prop: 'readOnly' as const }])(
    'does not commit a composition that ends after the field becomes $prop',
    async ({ prop }) => {
      const onValueChange = vi.fn();
      const [flag, setFlag] = createSignal(false);
      render(() => (
        <Otp
          validationType="alphanumeric"
          onValueChange={onValueChange}
          disabled={prop === 'disabled' ? flag() : undefined}
          readOnly={prop === 'readOnly' ? flag() : undefined}
        />
      ));
      await flushMicrotasks();

      const inputs = getInputs();
      const firstInput = inputs[0];
      firstInput.focus();
      await flushMicrotasks();

      fireEvent.compositionStart(firstInput);
      fireEvent.input(firstInput, { target: { value: 'abc' } });
      await flushMicrotasks();

      setFlag(true);
      await flushMicrotasks();

      fireEvent.compositionEnd(firstInput, { target: { value: 'abc' } });
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      expect(inputs.map((input) => input.value)).toEqual(['', '', '', '', '', '']);
    },
  );

  it('fills consecutive slots when typing multiple characters into the first input', async () => {
    render(() => <Otp />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.input(inputs[0], { target: { value: '123' } });
    await flushMicrotasks();

    expect(getValues()).toBe('123');
    expect(inputs[3]).toHaveFocus();
  });

  it('replaces consecutive slots when typing multiple characters into a later input', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.input(inputs[2], { target: { value: '99' } });
    await flushMicrotasks();

    expect(getValues()).toBe('129956');
    expect(inputs[4]).toHaveFocus();
  });

  it('keeps focus in place when typing is canceled', async () => {
    render(() => (
      <Otp
        onValueChange={(_value, details) => {
          details.cancel();
        }}
      />
    ));
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.input(inputs[0], { target: { value: '1' } });
    await flushMicrotasks();

    expect(getValues()).toBe('');
    expect(inputs[0].value).toBe('');
    expect(inputs[0]).toHaveFocus();
  });

  it('restores the slot value when typing an invalid character into a filled slot', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.input(inputs[0], { target: { value: 'x' } });
    await flushMicrotasks();

    expect(getValues()).toBe('123456');
    expect(inputs[0].value).toBe('1');
  });

  it('moves focus to the next slot when typing the same character into a filled slot', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp defaultValue="123456" onValueChange={onValueChange} />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    await flushMicrotasks();
    inputs[0].setSelectionRange(0, 1);

    fireEvent.keyDown(inputs[0], { key: '1' });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputs[1]).toHaveFocus();
  });

  it('moves focus to the first slot with Home', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[4].focus();
    fireEvent.keyDown(inputs[4], { key: 'Home' });
    await flushMicrotasks();

    expect(inputs[0]).toHaveFocus();
  });

  it('moves focus to the empty end slot with End', async () => {
    render(() => <Otp defaultValue="123" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.keyDown(inputs[0], { key: 'End' });
    await flushMicrotasks();

    expect(inputs[3]).toHaveFocus();
  });

  it('deletes the current character and moves focus to the previous slot on backspace', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.keyDown(inputs[2], { key: 'Backspace' });
    await flushMicrotasks();

    expect(getValues()).toBe('12456');
    expect(inputs[1]).toHaveFocus();
  });

  it('deletes the previous filled slot when backspacing on an empty non-first slot', async () => {
    render(() => <Otp defaultValue="12" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.keyDown(inputs[2], { key: 'Backspace' });
    await flushMicrotasks();

    expect(getValues()).toBe('1');
    expect(inputs[1]).toHaveFocus();
  });

  it('does not fire `onValueChange` for Backspace on an already-empty first slot', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp onValueChange={onValueChange} />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.keyDown(inputs[0], { key: 'Backspace' });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(inputs[0]).toHaveFocus();
  });

  it('clears the value with a modified Backspace', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[3].focus();
    fireEvent.keyDown(inputs[3], { key: 'Backspace', ctrlKey: true });
    await flushMicrotasks();

    expect(getValues()).toBe('');
    expect(inputs[0]).toHaveFocus();
  });

  it('deletes the current character with Delete without moving focus', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.keyDown(inputs[2], { key: 'Delete' });
    await flushMicrotasks();

    expect(getValues()).toBe('12456');
    expect(inputs[2]).toHaveFocus();
    expect(inputs[2].selectionStart).toBe(0);
    expect(inputs[2].selectionEnd).toBe(1);
  });

  it('does not fire `onValueChange` for Delete on an empty slot', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp defaultValue="12" onValueChange={onValueChange} />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.keyDown(inputs[2], { key: 'Delete' });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('fills consecutive slots when pasting a code', async () => {
    render(() => <Otp />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    pasteText(inputs[0], '123 456');
    await flushMicrotasks();

    expect(getValues()).toBe('123456');
    expect(inputs[5]).toHaveFocus();
  });

  it('replaces values from the middle when pasting into a later slot', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    pasteText(inputs[2], '99');
    await flushMicrotasks();

    expect(getValues()).toBe('129956');
    expect(inputs[4]).toHaveFocus();
  });

  it('keeps focus in place when paste is canceled', async () => {
    render(() => (
      <Otp
        onValueChange={(_value, details) => {
          details.cancel();
        }}
      />
    ));
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    pasteText(inputs[0], '123456');
    await flushMicrotasks();

    expect(getValues()).toBe('');
    expect(inputs[0]).toHaveFocus();
  });

  it('ignores a paste event when clipboard text is unavailable', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp onValueChange={onValueChange} />);
    await flushMicrotasks();

    const [firstInput] = getInputs();
    fireEvent.paste(firstInput, {
      clipboardData: createClipboardData(''),
    });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(getValues()).toBe('');
  });

  it('keeps arrow and home/end navigation working in readonly mode', async () => {
    render(() => <Otp defaultValue="123456" readOnly />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[0].focus();
    fireEvent.keyDown(inputs[0], { key: 'ArrowRight' });
    await flushMicrotasks();
    expect(inputs[1]).toHaveFocus();

    fireEvent.keyDown(inputs[1], { key: 'End' });
    await flushMicrotasks();
    expect(inputs[5]).toHaveFocus();
    fireEvent.keyDown(inputs[5], { key: 'Home' });
    await flushMicrotasks();
    expect(inputs[0]).toHaveFocus();
    fireEvent.keyDown(inputs[0], { key: 'ArrowDown' });
    await flushMicrotasks();
    expect(inputs[5]).toHaveFocus();
    fireEvent.keyDown(inputs[5], { key: 'ArrowUp' });
    await flushMicrotasks();
    expect(inputs[0]).toHaveFocus();
  });

  it('blocks Delete and Backspace from changing the value', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp defaultValue="123456" readOnly onValueChange={onValueChange} />);
    await flushMicrotasks();

    const inputs = getInputs();
    inputs[2].focus();
    fireEvent.keyDown(inputs[2], { key: 'Backspace' });
    fireEvent.keyDown(inputs[2], { key: 'Delete' });
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(getValues()).toBe('123456');
  });

  it('blocks paste from changing the value', async () => {
    const onValueChange = vi.fn();
    render(() => <Otp readOnly onValueChange={onValueChange} />);
    await flushMicrotasks();

    const [firstInput] = getInputs();
    pasteText(firstInput, '123456');
    await flushMicrotasks();

    expect(onValueChange).not.toHaveBeenCalled();
    expect(getValues()).toBe('');
  });

  it('assigns roving tabindex based on the active slot', async () => {
    render(() => <Otp defaultValue="12" />);
    await flushMicrotasks();

    const inputs = getInputs();

    // Unfocused: the active slot is the first empty one.
    expect(inputs[2]).toHaveAttribute('tabindex', '0');
    expect(
      inputs.filter((_, index) => index !== 2).map((input) => input.getAttribute('tabindex')),
    ).toEqual(Array(inputs.length - 1).fill('-1'));

    inputs[0].focus();
    await flushMicrotasks();

    expect(inputs[0]).toHaveAttribute('tabindex', '0');
    expect(inputs[2]).toHaveAttribute('tabindex', '-1');
  });

  it('marks each input as complete when all slots are filled', async () => {
    render(() => <Otp defaultValue="123456" />);
    await flushMicrotasks();

    getInputs().forEach((input) => {
      expect(input).toHaveAttribute('data-complete');
      expect(input).toHaveAttribute('data-filled');
    });
  });

  it('marks only filled slots with `data-filled`', async () => {
    render(() => <Otp defaultValue="12" />);
    await flushMicrotasks();

    const inputs = getInputs();
    expect(inputs[0]).toHaveAttribute('data-filled');
    expect(inputs[1]).toHaveAttribute('data-filled');
    expect(inputs[2]).not.toHaveAttribute('data-filled');
  });

  it('adds disabled and readonly state attributes to each slot', async () => {
    render(() => <Otp disabled readOnly />);
    await flushMicrotasks();

    getInputs().forEach((input) => {
      expect(input).toHaveAttribute('data-disabled');
      expect(input).toHaveAttribute('data-readonly');
    });
  });

  it('applies the Field label to every slot', async () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Code</Field.Label>
        <Field.Description data-testid="description">Enter six digits</Field.Description>
        <Otp />
      </Field.Root>
    ));
    await flushMicrotasks();

    const label = screen.getByTestId('label');
    getInputs().forEach((input) => {
      expect(input).toHaveAttribute('aria-labelledby', label.id);
      expect(input).not.toHaveAttribute('aria-describedby', screen.getByTestId('description').id);
    });
  });

  it('ignores `aria-label` on the first slot and applies it to later slots', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      render(() => (
        <OTPField.Root length={2}>
          <OTPField.Input aria-label="Character 1" />
          <OTPField.Input aria-label="Character 2" />
        </OTPField.Root>
      ));
      await flushMicrotasks();

      const inputs = getInputs();
      expect(inputs[0]).not.toHaveAttribute('aria-label');
      expect(inputs[1]).toHaveAttribute('aria-label', 'Character 2');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('throws a descriptive error when rendered outside <OTPField.Root>', async () => {
    expect(await captureRenderError(() => <OTPField.Input />)).toThrow(
      /OTPFieldRootContext is missing\. OTPField parts must be placed within <OTPField\.Root>/,
    );
  });

  describeConformance(
    (props) => <OTPField.Input {...props} />,
    () => ({
      refInstanceof: window.HTMLInputElement,
      render(node) {
        return render(() => <OTPField.Root length={1}>{node()}</OTPField.Root>);
      },
    }),
  );

  it('allows a composed mousedown handler to prevent focus', async () => {
    await renderUpstream(() => (
      <OTPField.Root length={2}>
        <OTPField.Input
          onMouseDown={(event) => {
            event.preventDefault();
          }}
        />
        <OTPField.Input />
      </OTPField.Root>
    ));

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

    expect(fireEvent.mouseDown(firstInput)).toBe(false);
    expect(firstInput).not.toHaveFocus();
  });

  it('allows a composed focus handler to prevent internal focus state', async () => {
    await renderUpstream(() => (
      <OTPField.Root data-testid="root" length={1}>
        <OTPField.Input
          onFocus={(event) => {
            event.preventBaseUIHandler();
          }}
        />
      </OTPField.Root>
    ));

    const root = screen.getByTestId('root');
    const input = screen.getByRole<HTMLInputElement>('textbox');

    await act(async () => {
      input.focus();
    });

    expect(input).toHaveFocus();
    expect(root).not.toHaveAttribute('data-focused');
  });

  const modifierKeys = [
    ['Ctrl', { ctrlKey: true }],
    ['Cmd', { metaKey: true }],
  ] as const;

  function pasteWithError(target: HTMLElement, error: Error) {
    const pasteEvent = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(pasteEvent, 'clipboardData', {
      value: {
        getData() {
          throw error;
        },
      },
    });

    fireEvent(target, pasteEvent);
  }

  it('selects the last slot after typing into it for the first time', async () => {
    await renderUpstream(() => <Otp defaultValue="12345" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    const lastInput = inputs[5];

    await act(async () => {
      lastInput.focus();
    });

    fireEvent.input(lastInput, { target: { value: '6' } });

    expect(document.activeElement).toBe(lastInput);
    expect(lastInput.selectionStart).toBe(0);
    expect(lastInput.selectionEnd).toBe(1);
  });

  it('keeps the filled slot selected when typing an invalid character', async () => {
    await renderUpstream(() => <Otp defaultValue="1" />);

    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      firstInput.focus();
    });

    fireEvent.input(firstInput, { target: { value: 'a' } });

    expect(firstInput).toHaveValue('1');
    expect(document.activeElement).toBe(firstInput);
    expect(firstInput.selectionStart).toBe(0);
    expect(firstInput.selectionEnd).toBe(1);
  });

  it('selects the slot value on mousedown', async () => {
    const {
      inputs: [firstInput],
    } = await renderWithNativeSelection('1');
    firstInput.setSelectionRange(1, 1);

    fireEvent.mouseDown(firstInput);

    expect(firstInput.selectionStart).toBe(0);
    expect(firstInput.selectionEnd).toBe(1);
  });

  it('allows a composed blur handler to preserve internal focus state', async () => {
    await renderUpstream(() => (
      <>
        <OTPField.Root data-testid="root" length={1}>
          <OTPField.Input
            onBlur={(event) => {
              event.preventBaseUIHandler();
            }}
          />
        </OTPField.Root>
        <button type="button">Outside</button>
      </>
    ));

    const root = screen.getByTestId('root');
    const input = screen.getByRole<HTMLInputElement>('textbox');
    const outside = screen.getByRole('button', { name: 'Outside' });

    await act(async () => {
      input.focus();
    });
    expect(root).toHaveAttribute('data-focused', '');

    await act(async () => {
      outside.focus();
    });

    expect(outside).toHaveFocus();
    expect(root).toHaveAttribute('data-focused', '');
  });

  it.each([
    ['ArrowUp', 0],
    ['ArrowDown', 4],
  ] as const)('moves focus to the field boundary with %s', async (key, targetIndex) => {
    await renderUpstream(() => <Otp defaultValue="1234" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[1].focus();
    });

    expect(fireEvent.keyDown(inputs[1], { key })).toBe(false);
    expect(inputs[targetIndex]).toHaveFocus();
  });

  it('stops propagation when ArrowDown moves focus to the empty end slot', async () => {
    const onKeyDown = vi.fn();

    await renderUpstream(() => (
      <div onKeyDown={onKeyDown}>
        <Otp defaultValue="1234" />
      </div>
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[1].focus();
    });

    expect(fireEvent.keyDown(inputs[1], { key: 'ArrowDown' })).toBe(false);
    expect(onKeyDown).not.toHaveBeenCalled();
    expect(inputs[4]).toHaveFocus();
  });

  it('keeps focus on the empty end slot with ArrowDown', async () => {
    await renderUpstream(() => <Otp defaultValue="12" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[2].focus();
    });

    expect(fireEvent.keyDown(inputs[2], { key: 'ArrowDown' })).toBe(false);
    expect(inputs[2]).toHaveFocus();
  });

  it('keeps focus on the final slot with ArrowDown when the value is complete', async () => {
    await renderUpstream(() => <Otp defaultValue="123456" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[5].focus();
    });

    expect(fireEvent.keyDown(inputs[5], { key: 'ArrowDown' })).toBe(false);
    expect(inputs[5]).toHaveFocus();
  });

  it('does not reselect the final slot when typing the same character', async () => {
    const { user } = await renderUpstream(() => <Otp defaultValue="123456" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');
    const lastInput = inputs[5];

    await act(async () => {
      lastInput.focus();
    });

    const select = vi.spyOn(lastInput, 'select');

    try {
      await user.keyboard('6');

      expect(select).not.toHaveBeenCalled();
      expect(lastInput).toHaveFocus();
    } finally {
      select.mockRestore();
    }
  });

  it.each(modifierKeys)(
    'moves focus to the field boundaries with %s + arrow keys',
    async (_, modifierKey) => {
      await renderUpstream(() => <Otp defaultValue="1234" />);

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

      await act(async () => {
        inputs[2].focus();
      });

      fireEvent.keyDown(inputs[2], { key: 'ArrowLeft', ...modifierKey });
      expect(document.activeElement).toBe(inputs[0]);

      fireEvent.keyDown(inputs[0], { key: 'ArrowRight', ...modifierKey });
      expect(document.activeElement).toBe(inputs[4]);
    },
  );

  it.each(modifierKeys)(
    'moves focus to the field boundaries with %s + arrow keys in RTL',
    async (_, modifierKey) => {
      await renderUpstream(() => (
        <DirectionProvider direction="rtl">
          <Otp defaultValue="1234" />
        </DirectionProvider>
      ));

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

      await act(async () => {
        inputs[2].focus();
      });

      fireEvent.keyDown(inputs[2], { key: 'ArrowLeft', ...modifierKey });
      expect(document.activeElement).toBe(inputs[4]);

      fireEvent.keyDown(inputs[4], { key: 'ArrowRight', ...modifierKey });
      expect(document.activeElement).toBe(inputs[0]);
    },
  );

  it('leaves vertical arrow navigation unhandled in disabled mode', async () => {
    const onKeyDown = vi.fn();

    await renderUpstream(() => (
      <div onKeyDown={onKeyDown}>
        <Otp defaultValue="12" disabled />
      </div>
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    const arrowUpEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'ArrowUp',
    });
    const arrowDownEvent = new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'ArrowDown',
    });

    expect(inputs[1].dispatchEvent(arrowUpEvent)).toBe(true);
    expect(inputs[1].dispatchEvent(arrowDownEvent)).toBe(true);
    expect(onKeyDown).toHaveBeenCalledTimes(2);
  });

  it('blocks Delete and Backspace from changing the value in readonly mode', async () => {
    await renderUpstream(() => <Otp defaultValue="1234" readOnly />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[1].focus();
    });

    fireEvent.keyDown(inputs[1], { key: 'Delete' });
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '', '']);
    expect(document.activeElement).toBe(inputs[1]);

    fireEvent.keyDown(inputs[1], { key: 'Backspace' });
    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '', '']);
    expect(document.activeElement).toBe(inputs[1]);
  });

  it('blocks paste from changing the value in readonly mode', async () => {
    await renderUpstream(() => <Otp defaultValue="1234" readOnly />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[1].focus();
    });

    pasteText(inputs[1], '99');

    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '', '']);
    expect(document.activeElement).toBe(inputs[1]);
  });

  it('warns in development when clipboard text cannot be read during paste handling', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await renderUpstream(() => <Otp defaultValue="12" />);

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

      await act(async () => {
        inputs[1].focus();
      });

      pasteWithError(inputs[1], new DOMException('Blocked', 'SecurityError'));

      expect(inputs.map((input) => input.value)).toEqual(['1', '2', '', '', '', '']);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[0]).toContain(
        'Base UI: <OTPField.Input> could not read clipboard text during paste handling.',
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('allows tabbing out of the field from the active slot', async () => {
    const { user } = await renderUpstream(() => (
      <>
        <Otp />
        <button type="button">Next</button>
      </>
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[0].focus();
    });

    fireEvent.input(inputs[0], { target: { value: '1' } });
    expect(document.activeElement).toBe(inputs[1]);

    await user.tab();

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Next' }));
  });

  it.each(modifierKeys)('clears all slots with %s + Backspace', async (_, modifierKey) => {
    await renderUpstream(() => <Otp defaultValue="1234" />);

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[2].focus();
    });

    fireEvent.keyDown(inputs[2], { key: 'Backspace', ...modifierKey });

    expect(inputs.map((input) => input.value)).toEqual(['', '', '', '', '', '']);
    expect(document.activeElement).toBe(inputs[0]);
  });

  it('keeps focus in place when backspace is canceled', async () => {
    await renderUpstream(() => (
      <Otp
        defaultValue="1234"
        onValueChange={(_, eventDetails) => {
          eventDetails.cancel();
        }}
      />
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    await act(async () => {
      inputs[1].focus();
    });

    fireEvent.keyDown(inputs[1], { key: 'Backspace' });

    expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '', '']);
    expect(document.activeElement).toBe(inputs[1]);
  });

  it('selects the previous slot value after backspacing into the first slot', async () => {
    const { doc, inputs } = await renderWithNativeSelection('12');

    await act(async () => {
      inputs[1].focus();
    });

    inputs[0].setSelectionRange(1, 1);
    fireEvent.keyDown(inputs[1], { key: 'Backspace' });

    expect(doc.activeElement).toBe(inputs[0]);
    expect(inputs[0].selectionStart).toBe(0);
    expect(inputs[0].selectionEnd).toBe(1);
  });

  it('applies a native label to every slot', async () => {
    await renderUpstream(() => (
      <>
        <label for="verification-code">Verification code</label>
        <OTPField.Root id="verification-code" length={OTP_LENGTH}>
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      </>
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    inputs.forEach((input) => {
      expect(input).toHaveAccessibleName('Verification code');
    });
  });

  it('keeps the shared label on the first slot even if an aria-label is provided', async () => {
    await renderUpstream(() => (
      <>
        <label for="verification-code">Verification code</label>
        <OTPField.Root id="verification-code" length={OTP_LENGTH}>
          <OTPField.Input aria-label="Character 1 of 6" />
          <OTPField.Input aria-label="Character 2 of 6" />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      </>
    ));

    const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

    expect(inputs[0]).toHaveAccessibleName('Verification code');
    expect(inputs[0]).not.toHaveAttribute('aria-label', 'Character 1 of 6');
    expect(inputs[1]).toHaveAttribute('aria-label', 'Character 2 of 6');
  });

  it('warns when aria-label is provided on the first slot without an associated label', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await renderUpstream(() => (
        <OTPField.Root length={OTP_LENGTH}>
          <OTPField.Input aria-label="Character 1 of 6" />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      ));

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[0]).toContain(
        'Base UI: <OTPField.Input> ignores `aria-label` on the first input.',
      );
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('does not warn for a first-slot aria-label when a native label is associated', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await renderUpstream(() => (
        <>
          <label for="verification-code">Verification code</label>
          <OTPField.Root id="verification-code" length={OTP_LENGTH}>
            <OTPField.Input aria-label="Character 1 of 6" />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </OTPField.Root>
        </>
      ));

      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });

  it('does not warn for a first-slot aria-label when Field.Label is associated', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Label>Verification code</Field.Label>
          <OTPField.Root length={OTP_LENGTH}>
            <OTPField.Input aria-label="Character 1 of 6" />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </OTPField.Root>
        </Field.Root>
      ));

      expect(warnSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
    }
  });
});
