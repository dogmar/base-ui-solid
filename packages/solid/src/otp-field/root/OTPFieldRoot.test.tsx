import {
  renderWithProps,
  createClipboardData,
  hiddenInputSizeTests,
  createRenderer,
  act,
  describeConformance,
} from '#test-utils';

import { Form } from '@base-ui/solid/form';

import { expect, vi, describe, it } from 'vitest';

import { createSignal, flush, Show, For } from 'solid-js';

import { Portal } from '@solidjs/web';

import { fireEvent, render, screen } from '@solidjs/testing-library';
import { createHydrationContainer } from '../../../test/hydration/createContainer';

import { OTPField } from '../index';

import { Field } from '../../field';

import { Input } from '../../input';

import { REASONS } from '../../internals/reasons';

import type { OTPFieldRootProps } from './OTPFieldRoot';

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

function getInputs() {
  return screen.getAllByRole('textbox') as HTMLInputElement[];
}

function getValues() {
  return getInputs()
    .map((input) => input.value)
    .join('');
}

function getHiddenInput(name = 'otp') {
  return document.querySelector<HTMLInputElement>(`input[name="${name}"]`);
}

function pasteText(target: HTMLElement, value: string) {
  fireEvent.paste(target, {
    clipboardData: createClipboardData(value),
  });
}

describe('<OTPField.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  describe('value handling', () => {
    it('splits the default value across inputs', async () => {
      render(() => <Otp defaultValue="12a34b56" />);
      await flushMicrotasks();

      expect(getInputs().map((input) => input.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    });

    it('clamps an overlong default value to the rendered slot count', async () => {
      render(() => <Otp defaultValue="12a34b56c7" name="otp" />);
      await flushMicrotasks();

      const inputs = getInputs();
      const hiddenInput = getHiddenInput();

      expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(inputs[0]).toHaveAttribute('maxlength', '6');
      inputs.slice(1).forEach((input) => {
        expect(input).not.toHaveAttribute('maxlength');
      });
      expect(hiddenInput).toHaveValue('123456');
    });

    it('assigns slot indexes from render order when omitted', async () => {
      render(() => (
        <OTPField.Root defaultValue="123" length={3}>
          <OTPField.Input />
          <OTPField.Input />
          <OTPField.Input />
        </OTPField.Root>
      ));
      await flushMicrotasks();

      expect(getInputs().map((input) => input.value)).toEqual(['1', '2', '3']);
    });

    it('supports grouped layouts without affecting slot counting', async () => {
      render(() => (
        <OTPField.Root defaultValue="123456" length={6}>
          <div data-testid="first-group">
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </div>
          <OTPField.Separator>-</OTPField.Separator>
          <div data-testid="second-group">
            <OTPField.Input />
            <OTPField.Input />
            <OTPField.Input />
          </div>
        </OTPField.Root>
      ));
      await flushMicrotasks();

      const root = screen.getByRole('group');

      expect(root).toContainElement(screen.getByTestId('first-group'));
      expect(root).toContainElement(screen.getByTestId('second-group'));
      expect(screen.getByText('-')).toBeInTheDocument();
      expect(getInputs().map((input) => input.value)).toEqual(['1', '2', '3', '4', '5', '6']);
    });

    it('updates the rendered value in controlled mode', async () => {
      const [value, setValue] = createSignal('123456');
      render(() => <Otp value={value()} />);
      await flushMicrotasks();

      expect(getValues()).toBe('123456');

      setValue('654321');
      await flushMicrotasks();

      expect(getValues()).toBe('654321');
    });

    it('keeps the slots unchanged when a controlled owner ignores the change', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp value="" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '1' } });
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('1');
      expect(getValues()).toBe('');
      expect(firstInput.value).toBe('');
    });

    describe('prop: validationType', () => {
      describe('hidden validation input', () => {
        it('renders the hidden validation input with an alphanumeric pattern during SSR', () => {
          createHydrationContainer('OtpAlphanumeric');

          const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

          expect(hiddenInput).not.toBeNull();
          expect(hiddenInput).toHaveAttribute('pattern', '[a-zA-Z0-9]{6}');
        });
      });
    });

    describe('prop: normalizeValue', () => {
      it('composes built-in validation and custom normalization from a non-first slot', async () => {
        await renderUpstream(() => (
          <Otp
            defaultValue="12"
            validationType="alphanumeric"
            normalizeValue={(value) => value.toUpperCase()}
          />
        ));

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          inputs[2].focus();
        });

        fireEvent.input(inputs[2], { target: { value: 'a!' } });

        expect(getValues()).toBe('12A');
        expect(inputs[3]).toHaveFocus();
      });
    });

    describe('prop: onValueInvalid', () => {
      it('fires when custom normalization removes characters', async () => {
        const onValueInvalid = vi.fn();

        await renderUpstream(() => (
          <Otp
            validationType="none"
            inputMode="numeric"
            normalizeValue={(value) => value.replace(/[^0-3]/g, '')}
            onValueInvalid={onValueInvalid}
          />
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        fireEvent.input(firstInput, { target: { value: '1209' } });

        expect(getValues()).toBe('120');
        expect(onValueInvalid).toHaveBeenCalledTimes(1);
        expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1209');
        expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      });

      it('fires when custom normalization removes characters after built-in validation', async () => {
        const onValueInvalid = vi.fn();

        await renderUpstream(() => (
          <Otp
            validationType="numeric"
            normalizeValue={(value) => value.replace(/[^0-3]/g, '')}
            onValueInvalid={onValueInvalid}
          />
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        fireEvent.input(firstInput, { target: { value: '1209' } });

        expect(getValues()).toBe('120');
        expect(onValueInvalid).toHaveBeenCalledTimes(1);
        expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1209');
        expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      });

      it('fires when built-in validation removes characters before custom normalization expands the value', async () => {
        const onValueInvalid = vi.fn();

        await renderUpstream(() => (
          <Otp
            validationType="numeric"
            normalizeValue={(value) => (value === '1' ? '12' : value)}
            onValueInvalid={onValueInvalid}
          />
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        fireEvent.input(firstInput, { target: { value: '1a' } });

        expect(getValues()).toBe('12');
        expect(onValueInvalid).toHaveBeenCalledTimes(1);
        expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1a');
        expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      });

      it('fires when custom normalization removes all characters after built-in validation', async () => {
        const onValueInvalid = vi.fn();

        await renderUpstream(() => (
          <Otp validationType="numeric" normalizeValue={() => ''} onValueInvalid={onValueInvalid} />
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        fireEvent.input(firstInput, { target: { value: '1' } });

        expect(getValues()).toBe('');
        expect(onValueInvalid).toHaveBeenCalledTimes(1);
        expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1');
        expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      });

      it('fires `input-paste` when custom normalization removes characters after built-in validation', async () => {
        const onValueInvalid = vi.fn();

        await renderUpstream(() => (
          <Otp
            validationType="numeric"
            normalizeValue={(value) => value.replace(/[^0-3]/g, '')}
            onValueInvalid={onValueInvalid}
          />
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        pasteText(firstInput, '1209');

        expect(getValues()).toBe('120');
        expect(onValueInvalid).toHaveBeenCalledTimes(1);
        expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1209');
        expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
      });
    });

    describe('prop: onValueComplete', () => {
      it('fires `input-paste` when a complete paste replaces a complete OTP', async () => {
        const onValueComplete = vi.fn();

        await renderUpstream(() => <Otp onValueComplete={onValueComplete} />);

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        pasteText(firstInput, '123456');
        pasteText(firstInput, '654321');
        pasteText(firstInput, '654321');

        expect(onValueComplete).toHaveBeenCalledTimes(3);
        expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
        expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
        expect(onValueComplete.mock.calls[1]?.[0]).toBe('654321');
        expect(onValueComplete.mock.calls[1]?.[1].reason).toBe(REASONS.inputPaste);
        expect(onValueComplete.mock.calls[2]?.[0]).toBe('654321');
        expect(onValueComplete.mock.calls[2]?.[1].reason).toBe(REASONS.inputPaste);
      });

      it('fires `input-paste` when pasting into a middle slot completes the OTP', async () => {
        const onValueComplete = vi.fn();

        await renderUpstream(() => <Otp defaultValue="12" onValueComplete={onValueComplete} />);

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          inputs[2].focus();
        });

        pasteText(inputs[2], '3456');

        expect(onValueComplete).toHaveBeenCalledTimes(1);
        expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
        expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
      });

      it('does not fire later for a stale controlled completion attempt', async () => {
        vi.useFakeTimers();

        try {
          const onValueComplete = vi.fn();

          function Test() {
            const [value, setValue] = createSignal('', { ownedWrite: true });

            return (
              <>
                <Otp value={value()} onValueChange={() => {}} onValueComplete={onValueComplete} />
                <button type="button" onClick={() => setValue('654321')}>
                  Apply value
                </button>
              </>
            );
          }

          await renderUpstream(() => <Test />);

          const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
          fireEvent.input(firstInput, { target: { value: '123456' } });

          await act(async () => {
            vi.runAllTimers();
          });

          fireEvent.click(screen.getByRole('button', { name: 'Apply value' }));

          expect(onValueComplete).not.toHaveBeenCalled();
        } finally {
          vi.useRealTimers();
        }
      });

      it('fires after an asynchronously accepted controlled completion', async () => {
        vi.useFakeTimers();

        try {
          const onValueComplete = vi.fn();

          function Test() {
            const [value, setValue] = createSignal('', { ownedWrite: true });

            return (
              <Otp
                value={value()}
                onValueChange={(nextValue) => {
                  setTimeout(() => {
                    setValue(nextValue);
                  }, 10);
                }}
                onValueComplete={onValueComplete}
              />
            );
          }

          await renderUpstream(() => <Test />);

          const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
          fireEvent.input(firstInput, { target: { value: '123456' } });

          await act(async () => {
            vi.runAllTimers();
          });

          expect(onValueComplete).toHaveBeenCalledTimes(1);
          expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
          expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
        } finally {
          vi.useRealTimers();
        }
      });

      it('does not fire again when a controlled value changes from one complete value to another', async () => {
        const onValueComplete = vi.fn();

        function Test() {
          const [value, setValue] = createSignal('123456', { ownedWrite: true });

          return (
            <>
              <Otp value={value()} onValueChange={() => {}} onValueComplete={onValueComplete} />
              <button type="button" onClick={() => setValue('654321')}>
                Apply value
              </button>
            </>
          );
        }

        await renderUpstream(() => <Test />);

        fireEvent.click(screen.getByRole('button', { name: 'Apply value' }));

        expect(onValueComplete).not.toHaveBeenCalled();
      });
    });
  });

  describe('prop: validationType', () => {
    it('supports alphabetic values when set to `alpha`', async () => {
      render(() => <Otp defaultValue="1a2b3Cd4" validationType="alpha" />);
      await flushMicrotasks();

      expect(getInputs().map((input) => input.value)).toEqual(['a', 'b', 'C', 'd', '', '']);
    });

    it('supports typing alphabetic values when set to `alpha`', async () => {
      render(() => <Otp validationType="alpha" />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '1a2b3C' } });
      await flushMicrotasks();

      expect(getValues()).toBe('abC');
    });

    it('supports alphanumeric values when set to `alphanumeric`', async () => {
      render(() => <Otp validationType="alphanumeric" />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: 'A1-B2c3' } });
      await flushMicrotasks();

      expect(getValues()).toBe('A1B2c3');
    });

    it('applies single-character validation to each visible slot', async () => {
      render(() => <Otp validationType="alphanumeric" />);
      await flushMicrotasks();

      expect(getInputs()[0]).toHaveAttribute('pattern', '[a-zA-Z0-9]{1}');
    });

    it('renders the hidden validation input with the root pattern', async () => {
      render(() => <Otp name="otp" validationType="alphanumeric" />);
      await flushMicrotasks();

      expect(getHiddenInput()).toHaveAttribute('pattern', '[a-zA-Z0-9]{6}');
    });

    it('omits the hidden validation pattern when set to `none`', async () => {
      render(() => <Otp name="otp" validationType="none" />);
      await flushMicrotasks();

      const hiddenInput = getHiddenInput();

      expect(hiddenInput).not.toBeNull();
      expect(hiddenInput).not.toHaveAttribute('pattern');
    });

    it('allows a custom inputMode when validation is set to `none`', async () => {
      render(() => <Otp name="otp" validationType="none" inputMode="numeric" />);
      await flushMicrotasks();

      expect(getInputs()[0]).toHaveAttribute('inputmode', 'numeric');
      expect(getHiddenInput()).toHaveAttribute('inputmode', 'numeric');
    });

    it('allows overriding the built-in inputMode when needed', async () => {
      render(() => <Otp name="otp" validationType="numeric" inputMode="text" />);
      await flushMicrotasks();

      expect(getInputs()[0]).toHaveAttribute('inputmode', 'text');
      expect(getHiddenInput()).toHaveAttribute('inputmode', 'text');
    });
  });

  describe('prop: normalizeValue', () => {
    it('supports custom normalization when `validationType` is `none`', async () => {
      render(() => (
        <Otp
          validationType="none"
          normalizeValue={(value) => value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}
        />
      ));
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: 'ab-12 cd' } });
      await flushMicrotasks();

      expect(getValues()).toBe('AB12CD');
    });

    it('composes with built-in validation and advances focus', async () => {
      render(() => (
        <Otp validationType="alphanumeric" normalizeValue={(value) => value.toUpperCase()} />
      ));
      await flushMicrotasks();

      const inputs = getInputs();
      fireEvent.input(inputs[0], { target: { value: 'a!' } });
      await flushMicrotasks();

      expect(getValues()).toBe('A');
      expect(inputs[1]).toHaveFocus();
    });

    it('composes built-in validation and custom normalization for pasted values', async () => {
      render(() => (
        <Otp validationType="alphanumeric" normalizeValue={(value) => value.toUpperCase()} />
      ));
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, 'ab-12 cd!');
      await flushMicrotasks();

      expect(getValues()).toBe('AB12CD');
    });
  });

  describe('prop: onValueChange', () => {
    it('fires `input-change` when typing', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp onValueChange={onValueChange} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '1' } });
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('1');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    });

    it('fires `input-clear` when clearing a slot by input', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp defaultValue="1" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '' } });
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputClear);
    });

    it('fires `keyboard` when removing a character with Backspace', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp defaultValue="12" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const inputs = getInputs();
      inputs[1].focus();
      fireEvent.keyDown(inputs[1], { key: 'Backspace' });
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('1');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.keyboard);
    });

    it('fires `input-paste` when pasting', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp onValueChange={onValueChange} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, '123456');
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('123456');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
    });
  });

  describe('prop: onValueInvalid', () => {
    it('fires when typing is normalized before the OTP value updates', async () => {
      const onValueInvalid = vi.fn();
      render(() => <Otp onValueInvalid={onValueInvalid} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '1a' } });
      await flushMicrotasks();

      expect(getValues()).toBe('1');
      expect(onValueInvalid).toHaveBeenCalledTimes(1);
      expect(onValueInvalid.mock.calls[0]?.[0]).toBe('1a');
      expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    });

    it('fires `input-paste` when pasted text is normalized before the OTP value updates', async () => {
      const onValueInvalid = vi.fn();
      render(() => <Otp onValueInvalid={onValueInvalid} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, '12x3');
      await flushMicrotasks();

      expect(getValues()).toBe('123');
      expect(onValueInvalid).toHaveBeenCalledTimes(1);
      expect(onValueInvalid.mock.calls[0]?.[0]).toBe('12x3');
      expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
    });
  });

  describe('prop: onValueComplete', () => {
    it('fires when typing completes the OTP', async () => {
      const onValueComplete = vi.fn();
      render(() => <Otp defaultValue="12345" onValueComplete={onValueComplete} />);
      await flushMicrotasks();

      const inputs = getInputs();
      inputs[5].focus();
      fireEvent.input(inputs[5], { target: { value: '6' } });
      await flushMicrotasks();

      expect(onValueComplete).toHaveBeenCalledTimes(1);
      expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
      expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    });

    it('fires `input-paste` when pasting completes the OTP', async () => {
      const onValueComplete = vi.fn();
      render(() => <Otp onValueComplete={onValueComplete} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, '123456');
      await flushMicrotasks();

      expect(onValueComplete).toHaveBeenCalledTimes(1);
      expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
      expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
    });

    it('fires when a complete paste replaces a complete OTP', async () => {
      const onValueChange = vi.fn();
      const onValueComplete = vi.fn();
      render(() => (
        <Otp
          defaultValue="123456"
          onValueChange={onValueChange}
          onValueComplete={onValueComplete}
        />
      ));
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, '123456');
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      expect(onValueComplete).toHaveBeenCalledTimes(1);
      expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
    });

    it('does not fire when a completion-making paste is canceled', async () => {
      const onValueComplete = vi.fn();
      render(() => (
        <Otp
          onValueChange={(_value, details) => {
            details.cancel();
          }}
          onValueComplete={onValueComplete}
        />
      ));
      await flushMicrotasks();

      const [firstInput] = getInputs();
      pasteText(firstInput, '123456');
      await flushMicrotasks();

      expect(getValues()).toBe('');
      expect(onValueComplete).not.toHaveBeenCalled();
    });

    it('does not fire before the OTP becomes complete', async () => {
      const onValueComplete = vi.fn();
      render(() => <Otp onValueComplete={onValueComplete} />);
      await flushMicrotasks();

      const [firstInput] = getInputs();
      fireEvent.input(firstInput, { target: { value: '12345' } });
      await flushMicrotasks();

      expect(onValueComplete).not.toHaveBeenCalled();
    });
  });

  describe('prop: disabled', () => {
    it('disables every slot and prevents value changes', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp disabled name="otp" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const inputs = getInputs();
      inputs.forEach((input) => {
        expect(input).toBeDisabled();
        expect(input).toHaveAttribute('data-disabled');
      });
      expect(getHiddenInput()).toBeDisabled();

      fireEvent.input(inputs[0], { target: { value: '1' } });
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      // The synthetic input event leaves the raw DOM value behind (real
      // browsers never fire input events on disabled inputs), so assert the
      // component state through the hidden input instead.
      expect(getHiddenInput()).toHaveValue('');
    });
  });

  describe('prop: readOnly', () => {
    it('marks every slot as readonly and prevents value changes', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp readOnly name="otp" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const inputs = getInputs();
      inputs.forEach((input) => {
        expect(input).toHaveAttribute('readonly');
        expect(input).toHaveAttribute('data-readonly');
      });
      expect(getHiddenInput()).toHaveAttribute('readonly');

      fireEvent.input(inputs[0], { target: { value: '1' } });
      await flushMicrotasks();

      expect(onValueChange).not.toHaveBeenCalled();
      expect(getValues()).toBe('');
    });

    it('tracks focus state when a readonly slot receives focus', async () => {
      await renderUpstream(() => <OTPFieldFixture readOnly />);

      const root = screen.getByRole('group');
      const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

      await act(async () => {
        firstInput.focus();
      });

      expect(root).toHaveAttribute('data-focused', '');
    });
  });

  describe('prop: mask', () => {
    it('renders password slot inputs when enabled', async () => {
      render(() => (
        <OTPField.Root length={2} mask data-testid="root">
          <OTPField.Input data-testid="first" />
          <OTPField.Input data-testid="second" />
        </OTPField.Root>
      ));
      await flushMicrotasks();

      expect(screen.getByTestId('first')).toHaveAttribute('type', 'password');
      expect(screen.getByTestId('second')).toHaveAttribute('type', 'password');
    });

    describe('slot overrides', () => {
      it('allows overriding the input type on individual slots', async () => {
        await renderUpstream(() => (
          <OTPField.Root length={1} mask>
            <OTPField.Input type="tel" />
          </OTPField.Root>
        ));

        expect(screen.getByRole('textbox')).toHaveAttribute('type', 'tel');
      });
    });
  });

  describe('accessibility', () => {
    it('forwards root `aria-describedby` to the group', async () => {
      render(() => <Otp aria-describedby="external-description" />);
      await flushMicrotasks();

      expect(screen.getByRole('group')).toHaveAttribute('aria-describedby', 'external-description');
    });

    it('forwards root `aria-labelledby` to the group only', async () => {
      render(() => <Otp aria-labelledby="external-label" />);
      await flushMicrotasks();

      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'external-label');
      getInputs().forEach((input) => {
        expect(input).not.toHaveAttribute('aria-labelledby');
      });
    });

    it('applies the default autocomplete to the first slot only', async () => {
      render(() => <Otp />);
      await flushMicrotasks();

      const inputs = getInputs();
      expect(inputs[0]).toHaveAttribute('autocomplete', 'one-time-code');
      inputs.slice(1).forEach((input) => {
        expect(input).toHaveAttribute('autocomplete', 'off');
      });
    });

    it('allows overriding the autocomplete attribute', async () => {
      render(() => <Otp autoComplete="off" name="otp" />);
      await flushMicrotasks();

      expect(getInputs()[0]).toHaveAttribute('autocomplete', 'off');
      expect(getHiddenInput()).toHaveAttribute('autocomplete', 'off');
    });
  });

  describe('Field', () => {
    it('associates Field.Label with the first slot', async () => {
      render(() => (
        <Field.Root>
          <Field.Label data-testid="label">Code</Field.Label>
          <Otp id="otp-id" />
        </Field.Root>
      ));
      await flushMicrotasks();

      const label = screen.getByTestId('label');
      const inputs = getInputs();

      expect(label).toHaveAttribute('for', 'otp-id');
      expect(inputs[0]).toHaveAttribute('id', 'otp-id');
      inputs.forEach((input) => {
        expect(input).toHaveAttribute('aria-labelledby', label.id);
      });
    });

    it('applies the Field description to the group', async () => {
      render(() => (
        <Field.Root>
          <Otp />
          <Field.Description data-testid="description">Enter the code</Field.Description>
        </Field.Root>
      ));
      await flushMicrotasks();

      const description = screen.getByTestId('description');
      expect(screen.getByRole('group')).toHaveAttribute('aria-describedby', description.id);
    });

    it('validates the latest value only after focus leaves the OTP field in onBlur mode', async () => {
      const validate = vi.fn();
      render(() => (
        <div>
          <Field.Root validationMode="onBlur" validate={validate}>
            <Otp validationType="none" />
          </Field.Root>
          <button type="button" data-testid="outside">
            outside
          </button>
        </div>
      ));
      await flushMicrotasks();

      const inputs = getInputs();

      inputs[0].focus();
      fireEvent.input(inputs[0], { target: { value: '1' } });
      await flushMicrotasks();

      // Moving between slots does not commit validation.
      fireEvent.blur(inputs[1], { relatedTarget: inputs[2] });
      await flushMicrotasks();
      expect(validate).not.toHaveBeenCalled();

      fireEvent.blur(inputs[1], { relatedTarget: screen.getByTestId('outside') });
      await flushMicrotasks();

      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate.mock.lastCall?.[0]).toBe('1');
    });

    it('updates filled, focused, dirty and touched state on the root', async () => {
      render(() => (
        <Field.Root>
          <Otp data-testid="root" />
        </Field.Root>
      ));
      await flushMicrotasks();

      const root = screen.getByTestId('root');
      const inputs = getInputs();

      expect(root).not.toHaveAttribute('data-filled');
      expect(root).not.toHaveAttribute('data-focused');
      expect(root).not.toHaveAttribute('data-dirty');
      expect(root).not.toHaveAttribute('data-touched');

      inputs[0].focus();
      await flushMicrotasks();
      expect(root).toHaveAttribute('data-focused');

      fireEvent.input(inputs[0], { target: { value: '1' } });
      await flushMicrotasks();
      expect(root).toHaveAttribute('data-filled');
      expect(root).toHaveAttribute('data-dirty');

      (document.activeElement as HTMLElement | null)?.blur();
      await flushMicrotasks();
      expect(root).not.toHaveAttribute('data-focused');
      expect(root).toHaveAttribute('data-touched');
    });
  });

  it('sets `data-complete` when all slots are filled', async () => {
    render(() => <Otp defaultValue="123456" data-testid="root" />);
    await flushMicrotasks();

    expect(screen.getByTestId('root')).toHaveAttribute('data-complete');
    getInputs().forEach((input) => {
      expect(input).toHaveAttribute('data-complete');
    });
  });

  it('renders a fallback hidden input id when name is not provided', async () => {
    render(() => <Otp id="otp-id" />);
    await flushMicrotasks();

    expect(document.getElementById('otp-id-hidden-input')).toBeInstanceOf(HTMLInputElement);
  });

  describe('Form', () => {
    it('renders the hidden validation input with the provided name and submission value', async () => {
      render(() => (
        <form data-testid="form">
          <Otp name="otp" defaultValue="123456" required />
        </form>
      ));
      await flushMicrotasks();

      const hiddenInput = getHiddenInput();
      expect(hiddenInput).not.toBeNull();
      expect(hiddenInput).toHaveAttribute('minlength', '6');
      expect(hiddenInput).toHaveAttribute('maxlength', '6');
      expect(hiddenInput).toHaveAttribute('pattern', '\\d{6}');
      expect(hiddenInput).toBeRequired();
      expect(hiddenInput).toHaveAttribute('aria-hidden', 'true');
      expect(hiddenInput).toHaveAttribute('tabindex', '-1');

      const formData = new FormData(screen.getByTestId('form') as HTMLFormElement);
      expect(formData.get('otp')).toBe('123456');
    });

    it('redirects hidden validation input focus to the first visible slot', async () => {
      render(() => <Otp name="otp" />);
      await flushMicrotasks();

      getHiddenInput()!.focus();
      await flushMicrotasks();

      expect(getInputs()[0]).toHaveFocus();
    });

    it('handles autofill through the hidden input', async () => {
      const onValueChange = vi.fn();
      render(() => <Otp name="otp" onValueChange={onValueChange} />);
      await flushMicrotasks();

      const hiddenInput = getHiddenInput()!;
      fireEvent.input(hiddenInput, { target: { value: '123456' } });
      await flushMicrotasks();

      expect(onValueChange).toHaveBeenCalledTimes(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('123456');
      expect(getValues()).toBe('123456');
      expect(hiddenInput).toHaveValue('123456');
      expect(getInputs()[5]).toHaveFocus();
    });

    it('rejects invalid characters during hidden input autofill', async () => {
      const onValueInvalid = vi.fn();
      render(() => <Otp name="otp" onValueInvalid={onValueInvalid} />);
      await flushMicrotasks();

      const hiddenInput = getHiddenInput()!;
      fireEvent.input(hiddenInput, { target: { value: '12ab34' } });
      await flushMicrotasks();

      expect(onValueInvalid).toHaveBeenCalledTimes(1);
      expect(onValueInvalid.mock.calls[0]?.[0]).toBe('12ab34');
      expect(getValues()).toBe('1234');
    });

    describe('prop: autoSubmit', () => {
      it('submits the owning form when the OTP becomes complete', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent) => {
          event.preventDefault();
        });
        render(() => (
          <form onSubmit={handleSubmit}>
            <Otp name="otp" defaultValue="12345" autoSubmit />
          </form>
        ));
        await flushMicrotasks();

        const inputs = getInputs();
        inputs[5].focus();
        fireEvent.input(inputs[5], { target: { value: '6' } });
        await flushMicrotasks();

        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      it('does not auto-submit the owning form by default', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent) => {
          event.preventDefault();
        });
        render(() => (
          <form onSubmit={handleSubmit}>
            <Otp name="otp" defaultValue="12345" />
          </form>
        ));
        await flushMicrotasks();

        const inputs = getInputs();
        inputs[5].focus();
        fireEvent.input(inputs[5], { target: { value: '6' } });
        await flushMicrotasks();

        expect(handleSubmit).not.toHaveBeenCalled();
      });

      it('submits its own form outside a Field', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent) => {
          event.preventDefault();
        });
        const handleOtherSubmit = vi.fn((event: SubmitEvent) => {
          event.preventDefault();
        });
        render(() => (
          <>
            <form onSubmit={handleSubmit}>
              <Otp autoSubmit />
            </form>
            <form onSubmit={handleOtherSubmit}>
              <Input aria-label="Unrelated input" />
            </form>
          </>
        ));
        await flushMicrotasks();

        const [firstInput] = getInputs();
        fireEvent.input(firstInput, { target: { value: '123456' } });
        await flushMicrotasks();

        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleOtherSubmit).not.toHaveBeenCalled();
      });

      it('submits the hidden input form when the inputs are portaled', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent) => {
          event.preventDefault();
        });
        render(() => (
          <form onSubmit={handleSubmit}>
            <OTPField.Root length={OTP_LENGTH} autoSubmit>
              <Portal>
                {Array.from({ length: OTP_LENGTH }, () => (
                  <OTPField.Input />
                ))}
              </Portal>
            </OTPField.Root>
          </form>
        ));
        await flushMicrotasks();

        const [firstInput] = getInputs();
        expect(firstInput.form).toBe(null);

        fireEvent.input(firstInput, { target: { value: '123456' } });
        await flushMicrotasks();

        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      const flushSyncLifecycleError = 'flushSync was called from inside a lifecycle method';

      function spyOnFlushSyncLifecycleError() {
        return vi.spyOn(console, 'error').mockImplementation((...args) => {
          if (args.some((arg) => String(arg).includes(flushSyncLifecycleError))) {
            return;
          }

          throw new Error(`Unexpected console.error: ${args.map(String).join(' ')}`);
        });
      }

      it('does not auto-submit the owning form when the OTP becomes complete by default', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });

        await renderUpstream(() => (
          <form onSubmit={handleSubmit}>
            <Otp />
            <button type="submit">Submit</button>
          </form>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
        expect(handleSubmit).not.toHaveBeenCalled();
      });

      it('submits its own form when an unscoped control in another form mounts later', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });
        const handleOtherSubmit = vi.fn(
          (event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
            event.preventDefault();
          },
        );

        await renderUpstream(() => (
          <>
            <form onSubmit={handleSubmit}>
              <Otp autoSubmit />
            </form>
            <form onSubmit={handleOtherSubmit}>
              <Input aria-label="Unrelated input" />
            </form>
          </>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(handleSubmit).toHaveBeenCalledTimes(1);
        expect(handleOtherSubmit).not.toHaveBeenCalled();
      });

      it.each([
        {
          name: 'the root is portaled through render',
          renderOTPField: () => (
            <Otp
              autoSubmit
              render={(props) => <Portal mount={document.body}>{<div {...props} />}</Portal>}
            />
          ),
        },
        {
          name: 'the inputs are portaled',
          renderOTPField: () => (
            <OTPField.Root length={OTP_LENGTH} autoSubmit>
              {
                <Portal mount={document.body}>
                  {Array.from({ length: OTP_LENGTH }, () => (
                    <OTPField.Input />
                  ))}
                </Portal>
              }
            </OTPField.Root>
          ),
        },
      ])('submits the hidden input form when $name', async ({ renderOTPField }) => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });

        await renderUpstream(() => <form onSubmit={handleSubmit}>{renderOTPField()}</form>);

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        expect(firstInput.form).toBe(null);

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      it('submits the completed named OTP value from the owning form when enabled', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();

          expect(new FormData(event.currentTarget).get('otp')).toBe('123456');
        });

        await renderUpstream(() => (
          <form onSubmit={handleSubmit}>
            <Otp name="otp" required autoSubmit />
            <button type="submit">Submit</button>
          </form>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      it('keeps the completed value when the owning form has no requestSubmit method', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });
        const onValueComplete = vi.fn();

        await renderUpstream(() => (
          <form aria-label="verification" onSubmit={handleSubmit}>
            <Otp name="otp" autoSubmit onValueComplete={onValueComplete} />
          </form>
        ));

        const form = screen.getByRole<HTMLFormElement>('form', { name: 'verification' });
        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        Object.defineProperty(form, 'requestSubmit', { configurable: true, value: undefined });

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
        expect(onValueComplete).toHaveBeenCalledTimes(1);
        expect(handleSubmit).not.toHaveBeenCalled();
      });

      it('does not call flushSync inside a layout effect when auto-submitting a Base UI Form', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });
        const consoleErrorSpy = spyOnFlushSyncLifecycleError();

        try {
          await renderUpstream(() => (
            <Form onSubmit={handleSubmit}>
              <Field.Root name="otp">
                <Otp autoSubmit />
              </Field.Root>
            </Form>
          ));

          const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

          fireEvent.input(firstInput, { target: { value: '123456' } });

          expect(getValues()).toBe('123456');
          expect(handleSubmit).toHaveBeenCalledTimes(1);
          expect(consoleErrorSpy).not.toHaveBeenCalled();
        } finally {
          consoleErrorSpy.mockRestore();
        }
      });

      it('blocks invalid Base UI Form auto-submit without calling flushSync inside a layout effect', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });
        const consoleErrorSpy = spyOnFlushSyncLifecycleError();

        try {
          await renderUpstream(() => (
            <Form onSubmit={handleSubmit}>
              <Field.Root name="otp" validate={() => 'Invalid OTP'}>
                <Otp autoSubmit />
                <Field.Error data-testid="error" />
              </Field.Root>
            </Form>
          ));

          const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

          fireEvent.input(firstInput, { target: { value: '123456' } });

          expect(getValues()).toBe('123456');
          expect(handleSubmit).not.toHaveBeenCalled();
          expect(screen.getByTestId('error')).toHaveTextContent('Invalid OTP');
          expect(consoleErrorSpy).not.toHaveBeenCalled();
        } finally {
          consoleErrorSpy.mockRestore();
        }
      });

      it('keeps focus on the first invalid field when auto-submit is blocked', async () => {
        await renderUpstream(() => (
          <Form>
            <Field.Root name="email" validate={() => 'Required'}>
              <Field.Label>Email</Field.Label>
              <Field.Control />
              <Field.Error />
            </Field.Root>
            <Field.Root name="otp">
              <Otp autoSubmit />
            </Field.Root>
          </Form>
        ));

        const emailInput = screen.getByRole('textbox', { name: 'Email' });
        const otpInputs = screen
          .getAllByRole<HTMLInputElement>('textbox')
          .filter((input) => input !== emailInput);

        fireEvent.input(otpInputs[0], { target: { value: '123456' } });

        expect(emailInput).toHaveAttribute('aria-invalid', 'true');
        expect(emailInput).toHaveFocus();
      });

      it('does not submit the owning form before the OTP becomes complete when enabled', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });

        await renderUpstream(() => (
          <form onSubmit={handleSubmit}>
            <Otp autoSubmit />
            <button type="submit">Submit</button>
          </form>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '12345' } });

        expect(getValues()).toBe('12345');
        expect(handleSubmit).not.toHaveBeenCalled();
      });
    });

    it('blocks form submission while the code is incomplete', async () => {
      await renderUpstream(() => (
        <form data-testid="form">
          <OTPFieldFixture defaultValue="123" name="otp" required />
          <button type="submit">Submit</button>
        </form>
      ));

      expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(false);
    });

    it('allows form submission when the code is complete', async () => {
      await renderUpstream(() => (
        <form data-testid="form">
          <OTPFieldFixture defaultValue="123456" name="otp" required />
          <button type="submit">Submit</button>
        </form>
      ));

      expect(screen.getByTestId<HTMLFormElement>('form').checkValidity()).toBe(true);
    });

    it('renders the hidden validation input with the provided name', async () => {
      await renderUpstream(() => <OTPFieldFixture name="otp" />);

      expect(document.querySelector('input[name="otp"]')).not.toBeNull();
    });

    it('handles password manager autofill through the hidden input', async () => {
      const onValueChange = vi.fn();
      const onValueInvalid = vi.fn();
      const onValueComplete = vi.fn();

      await renderUpstream(() => (
        <OTPFieldFixture
          name="otp"
          onValueChange={onValueChange}
          onValueInvalid={onValueInvalid}
          onValueComplete={onValueComplete}
        />
      ));

      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

      expect(hiddenInput).not.toBeNull();

      fireEvent.input(hiddenInput!, { target: { value: '12a34b56' } });

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

      expect(inputs.map((input) => input.value)).toEqual(['1', '2', '3', '4', '5', '6']);
      expect(document.activeElement).toBe(inputs[5]);
      expect(onValueChange.mock.calls.length).toBe(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('123456');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      expect(onValueInvalid).toHaveBeenCalledTimes(1);
      expect(onValueInvalid.mock.calls[0]?.[0]).toBe('12a34b56');
      expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      expect(onValueComplete.mock.calls.length).toBe(1);
      expect(onValueComplete.mock.calls[0]?.[0]).toBe('123456');
      expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    });

    it('composes validation and custom normalization during hidden input autofill', async () => {
      const onValueChange = vi.fn();
      const onValueInvalid = vi.fn();
      const onValueComplete = vi.fn();

      await renderUpstream(() => (
        <OTPFieldFixture
          name="otp"
          validationType="alphanumeric"
          normalizeValue={(value) => value.toUpperCase()}
          onValueChange={onValueChange}
          onValueInvalid={onValueInvalid}
          onValueComplete={onValueComplete}
        />
      ));

      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

      expect(hiddenInput).not.toBeNull();

      fireEvent.input(hiddenInput!, { target: { value: 'ab-12 cd!' } });

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

      expect(inputs.map((input) => input.value)).toEqual(['A', 'B', '1', '2', 'C', 'D']);
      expect(document.activeElement).toBe(inputs[5]);
      expect(onValueChange.mock.calls.length).toBe(1);
      expect(onValueChange.mock.calls[0]?.[0]).toBe('AB12CD');
      expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      expect(onValueInvalid).toHaveBeenCalledTimes(1);
      expect(onValueInvalid.mock.calls[0]?.[0]).toBe('ab-12 cd!');
      expect(onValueInvalid.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
      expect(onValueComplete.mock.calls.length).toBe(1);
      expect(onValueComplete.mock.calls[0]?.[0]).toBe('AB12CD');
      expect(onValueComplete.mock.calls[0]?.[1].reason).toBe(REASONS.inputChange);
    });

    it('accepts valid hidden-input autofill and moves focus to the first slot when autofill is cleared', async () => {
      const onValueChange = vi.fn();
      const onValueInvalid = vi.fn();

      await renderUpstream(() => (
        <Otp name="otp" onValueChange={onValueChange} onValueInvalid={onValueInvalid} />
      ));

      const inputs = screen.getAllByRole<HTMLInputElement>('textbox');
      const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

      expect(hiddenInput).not.toBeNull();

      fireEvent.input(hiddenInput!, { target: { value: '123456' } });

      expect(getValues()).toBe('123456');
      expect(inputs[5]).toHaveFocus();
      expect(onValueInvalid).not.toHaveBeenCalled();

      fireEvent.input(hiddenInput!, { target: { value: '' } });

      expect(getValues()).toBe('');
      expect(inputs[0]).toHaveFocus();
      expect(inputs[0]).toHaveAttribute('tabindex', '0');
      expect(inputs[5]).toHaveAttribute('tabindex', '-1');
      expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['123456', '']);
      expect(onValueInvalid).not.toHaveBeenCalled();
    });

    it.each([
      { lockState: 'readOnly', ariaInvalid: 'true' },
      { lockState: 'disabled', ariaInvalid: null },
    ] as const)(
      'ignores hidden-input autofill when $lockState inside Field',
      async ({ lockState, ariaInvalid }) => {
        const onValueChange = vi.fn();
        const onValueInvalid = vi.fn();
        const onValueComplete = vi.fn();

        await renderUpstream(() => (
          <Form errors={{ otp: 'test' }}>
            <Field.Root name="otp">
              <Otp
                readOnly={lockState === 'readOnly'}
                disabled={lockState === 'disabled'}
                onValueChange={onValueChange}
                onValueInvalid={onValueInvalid}
                onValueComplete={onValueComplete}
              />
              <Field.Error data-testid="error" />
            </Field.Root>
          </Form>
        ));

        const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

        expect(hiddenInput).not.toBeNull();
        expect(screen.getByTestId('error')).toHaveTextContent('test');
        const inputs = screen.getAllByRole('textbox');
        expect(inputs.map((input) => input.getAttribute('aria-invalid'))).toEqual(
          inputs.map(() => ariaInvalid),
        );

        fireEvent.input(hiddenInput!, { target: { value: '12a34b56' } });

        expect(getValues()).toBe('');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onValueInvalid).not.toHaveBeenCalled();
        expect(onValueComplete).not.toHaveBeenCalled();
        expect(screen.getByTestId('error')).toHaveTextContent('test');
      },
    );

    it.each([{ lockState: 'readOnly' }, { lockState: 'disabled' }] as const)(
      'ignores hidden-input autofill when $lockState outside Field',
      async ({ lockState }) => {
        const onValueChange = vi.fn();
        const onValueInvalid = vi.fn();
        const onValueComplete = vi.fn();

        await renderUpstream(() => (
          <Otp
            readOnly={lockState === 'readOnly'}
            disabled={lockState === 'disabled'}
            name="otp"
            onValueChange={onValueChange}
            onValueInvalid={onValueInvalid}
            onValueComplete={onValueComplete}
          />
        ));

        const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

        expect(hiddenInput).not.toBeNull();
        // Without a Field wrapper, nothing marks the inputs invalid.
        const inputs = screen.getAllByRole('textbox');
        expect(inputs.map((input) => input.getAttribute('aria-invalid'))).toEqual(
          inputs.map(() => null),
        );

        fireEvent.input(hiddenInput!, { target: { value: '12a34b56' } });

        expect(getValues()).toBe('');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onValueInvalid).not.toHaveBeenCalled();
        expect(onValueComplete).not.toHaveBeenCalled();
      },
    );

    describe('prop: form', () => {
      it('submits an associated external form when used with `autoSubmit`', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();

          expect(new FormData(event.currentTarget).get('otp')).toBe('123456');
        });

        await renderUpstream(() => (
          <>
            <form id="verification-form" onSubmit={handleSubmit}>
              <button type="submit">Submit</button>
            </form>
            <Otp form="verification-form" name="otp" autoSubmit />
          </>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
        expect(handleSubmit).toHaveBeenCalledTimes(1);
      });

      it('does not submit an ancestor form when the explicit form id is not a form', async () => {
        const handleSubmit = vi.fn((event: SubmitEvent & { currentTarget: HTMLFormElement }) => {
          event.preventDefault();
        });

        await renderUpstream(() => (
          <>
            <div id="verification-form" />
            <form onSubmit={handleSubmit}>
              <Otp form="verification-form" name="otp" autoSubmit />
            </form>
          </>
        ));

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
        expect(handleSubmit).not.toHaveBeenCalled();
      });
    });

    describe('server-side rendering', () => {
      it('renders visible inputs with unique IDs', () => {
        createHydrationContainer('OtpWithId');

        const inputs = screen.getByTestId('root').querySelectorAll('input');

        expect(Array.from(inputs, (input) => input.id)).toEqual([
          'verification-code',
          'verification-code-2',
          'verification-code-3',
          'verification-code-4',
          'verification-code-5',
          'verification-code-6',
        ]);
      });

      it('renders a hidden validation input with the provided length', () => {
        createHydrationContainer('OtpNumeric');

        const hiddenInput = document.querySelector<HTMLInputElement>('input[name="otp"]');

        expect(hiddenInput).not.toBeNull();
        expect(hiddenInput).toHaveAttribute('minlength', '6');
        expect(hiddenInput).toHaveAttribute('maxlength', '6');
        expect(hiddenInput).toHaveAttribute('pattern', '\\d{6}');
      });
    });
  });

  describe('external value changes', () => {
    it.each([
      { name: 'cleared', nextValue: '', expectedIndex: 0 },
      { name: 'shortened', nextValue: '12', expectedIndex: 2 },
    ])(
      'moves focus to the first empty slot when a controlled value is $name while focused',
      async ({ nextValue, expectedIndex }) => {
        const [value, setValue] = createSignal('111111');
        render(() => <Otp value={value()} onValueChange={() => {}} />);
        await flushMicrotasks();

        const inputs = getInputs();
        inputs[5].focus();
        await flushMicrotasks();

        expect(inputs[5]).toHaveFocus();

        setValue(nextValue);
        await flushMicrotasks();

        expect(inputs[expectedIndex]).toHaveFocus();
        expect(inputs[expectedIndex]).toHaveAttribute('tabindex', '0');
        expect(inputs[5]).toHaveAttribute('tabindex', '-1');
      },
    );

    it('keeps focus on a slot that is still within the shortened value', async () => {
      const [value, setValue] = createSignal('111111');
      render(() => <Otp value={value()} onValueChange={() => {}} />);
      await flushMicrotasks();

      const inputs = getInputs();
      inputs[1].focus();
      await flushMicrotasks();

      setValue('111');
      await flushMicrotasks();

      expect(inputs[1]).toHaveFocus();
    });

    it('does not steal focus from outside the field when the value is cleared', async () => {
      const [value, setValue] = createSignal('111111');
      render(() => (
        <>
          <Otp value={value()} onValueChange={setValue} />
          <button type="button" onClick={() => setValue('')}>
            Clear
          </button>
        </>
      ));
      await flushMicrotasks();

      const button = screen.getByRole('button', { name: 'Clear' });
      button.focus();
      fireEvent.click(button);
      await flushMicrotasks();

      expect(getValues()).toBe('');
      expect(button).toHaveFocus();
    });
  });

  describe('[data-focused] without a blur event', () => {
    it('is removed when the focused field becomes disabled', async () => {
      const [disabled, setDisabled] = createSignal(false);
      render(() => (
        <Field.Root data-testid="field">
          <Otp data-testid="first" disabled={disabled()} />
        </Field.Root>
      ));
      await flushMicrotasks();

      getInputs()[0].focus();
      await flushMicrotasks();

      expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
      expect(screen.getByTestId('first')).toHaveAttribute('data-focused', '');

      setDisabled(true);
      await flushMicrotasks();

      expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
      expect(screen.getByTestId('first')).not.toHaveAttribute('data-focused');
    });

    it('is removed when the focused field unmounts', async () => {
      const [mounted, setMounted] = createSignal(true);
      render(() => (
        <Field.Root data-testid="field">
          <Show when={mounted()}>
            <Otp data-testid="first" />
          </Show>
        </Field.Root>
      ));
      await flushMicrotasks();

      getInputs()[0].focus();
      await flushMicrotasks();

      expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');

      setMounted(false);
      await flushMicrotasks();

      expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
    });

    it('is removed when the focused slot unmounts', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const [firstMounted, setFirstMounted] = createSignal(true);

      try {
        render(() => (
          <Field.Root data-testid="field">
            <OTPField.Root length={3} data-testid="otp">
              <Show when={firstMounted()}>
                <OTPField.Input />
              </Show>
              <OTPField.Input />
              <OTPField.Input />
            </OTPField.Root>
          </Field.Root>
        ));
        await flushMicrotasks();

        getInputs()[0].focus();
        await flushMicrotasks();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
        expect(screen.getByTestId('otp')).toHaveAttribute('data-focused', '');

        setFirstMounted(false);
        await flushMicrotasks();

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
        expect(screen.getByTestId('otp')).not.toHaveAttribute('data-focused');
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('is kept when a previously focused slot unmounts after focus moves to a sibling', async () => {
      // `inputCount` trails `length` by a render, so shrinking both at once warns about a
      // mismatch that never reaches the DOM. Silencing it keeps the test from passing only on
      // CI's retry, where `warn`'s dedupe swallows the message it failed on the first time.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      function TestCase(props: { firstMounted?: boolean }) {
        return (
          <Field.Root data-testid="field">
            <OTPField.Root
              length={props.firstMounted !== false ? 3 : 2}
              defaultValue="1"
              data-testid="otp"
            >
              {props.firstMounted !== false && <OTPField.Input />}
              <OTPField.Input />
              <OTPField.Input />
            </OTPField.Root>
          </Field.Root>
        );
      }

      try {
        const { setProps } = await renderWithProps<Parameters<typeof TestCase>[0]>(
          renderUpstream,
          TestCase,
          {},
        );
        const [first, second] = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          first.focus();
        });
        await act(async () => {
          second.focus();
        });

        expect(second).toHaveFocus();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
        expect(screen.getByTestId('otp')).toHaveAttribute('data-focused', '');

        await setProps({ firstMounted: false });

        expect(second).toHaveFocus();
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
        expect(screen.getByTestId('otp')).toHaveAttribute('data-focused', '');
      } finally {
        warnSpy.mockRestore();
      }
    });

    it('is removed when the focused slot unmounts but its field remains', async () => {
      // Unmounting one slot leaves `length` out of sync with the rendered inputs, which is
      // irrelevant to what this test asserts. `warn` dedupes on the message, so `length={3}`
      // keeps this silenced warning from consuming the messages other tests assert.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      function TestCase(props: { firstMounted?: boolean }) {
        return (
          <Field.Root data-testid="field">
            <OTPField.Root length={3} data-testid="otp">
              {props.firstMounted !== false && <OTPField.Input />}
              <OTPField.Input />
              <OTPField.Input />
            </OTPField.Root>
          </Field.Root>
        );
      }

      try {
        const { setProps } = await renderWithProps<Parameters<typeof TestCase>[0]>(
          renderUpstream,
          TestCase,
          {},
        );

        await act(async () => {
          screen.getAllByRole<HTMLInputElement>('textbox')[0].focus();
        });
        expect(screen.getByTestId('field')).toHaveAttribute('data-focused', '');
        expect(screen.getByTestId('otp')).toHaveAttribute('data-focused', '');

        await setProps({ firstMounted: false });

        expect(screen.getByTestId('field')).not.toHaveAttribute('data-focused');
        expect(screen.getByTestId('otp')).not.toHaveAttribute('data-focused');
      } finally {
        warnSpy.mockRestore();
      }
    });
  });

  describeConformance(
    (props) => <OTPField.Root length={1} {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render,
    }),
  );

  function OTPFieldFixture(props: Omit<OTPField.Root.Props, 'children' | 'length'> = {}) {
    return (
      <OTPField.Root length={6} {...props}>
        {Array.from({ length: 6 }, () => (
          <OTPField.Input />
        ))}
      </OTPField.Root>
    );
  }

  it('updates standalone filled and focused state on the root', async () => {
    await renderUpstream(() => <OTPFieldFixture data-testid="root" />);

    const root = screen.getByTestId('root');
    const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

    expect(root).not.toHaveAttribute('data-filled');
    expect(root).not.toHaveAttribute('data-focused');

    await act(async () => {
      firstInput.focus();
    });

    expect(root).toHaveAttribute('data-focused', '');

    fireEvent.input(firstInput, { target: { value: '1' } });

    expect(root).toHaveAttribute('data-filled', '');

    fireEvent.blur(firstInput);

    expect(root).not.toHaveAttribute('data-focused');
  });

  describe('interactions', () => {
    describe('typing', () => {
      it('fills consecutive slots when typing multiple characters into the first input', async () => {
        await renderUpstream(() => <Otp />);

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(firstInput, { target: { value: '123456' } });

        expect(getValues()).toBe('123456');
      });

      it('replaces consecutive slots when typing multiple characters into a later input', async () => {
        await renderUpstream(() => <Otp defaultValue="123456" />);

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        fireEvent.input(inputs[2], { target: { value: '99' } });

        expect(getValues()).toBe('129956');
      });
    });

    describe('pasting', () => {
      it('fills consecutive slots when pasting a code', async () => {
        const onValueChange = vi.fn();

        await renderUpstream(() => <Otp onValueChange={onValueChange} />);

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');
        pasteText(firstInput, '123456');

        expect(getValues()).toBe('123456');
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange.mock.calls[0]?.[0]).toBe('123456');
        expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.inputPaste);
      });
    });

    describe('external value changes', () => {
      it('keeps focus on the tab stop when leading slots unmount as the value is cleared', async () => {
        const onValueChange = vi.fn();

        function TrailingSlots(props: { length: number; value: string }) {
          return (
            <OTPField.Root length={props.length} value={props.value} onValueChange={onValueChange}>
              {
                <For
                  each={Array.from(
                    { length: props.length },
                    (_, index) => OTP_LENGTH - props.length + index,
                  )}
                  keyed={(slot) => slot}
                >
                  {() => <OTPField.Input />}
                </For>
              }
            </OTPField.Root>
          );
        }

        const { setProps } = await renderWithProps<Parameters<typeof TrailingSlots>[0]>(
          renderUpstream,
          TrailingSlots,
          { length: OTP_LENGTH, value: '123456' },
        );

        const lastInput = screen.getAllByRole<HTMLInputElement>('textbox')[5];

        await act(async () => {
          lastInput.focus();
        });

        expect(lastInput).toHaveFocus();

        // The slot-count dev warning lags one commit behind a runtime `length` change.
        vi.spyOn(console, 'warn').mockImplementation(() => {});

        await setProps({ length: 3, value: '' });

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        expect(inputs).toHaveLength(3);
        expect(inputs[0]).toHaveFocus();
        expect(inputs[0]).toHaveAttribute('tabindex', '0');
        expect(inputs[2]).toHaveAttribute('tabindex', '-1');
      });

      it('keeps focus on a slot that is still reachable after a controlled value shrinks', async () => {
        const onValueChange = vi.fn();
        const [value, setValue] = createSignal('111111');
        await renderUpstream(() => <Otp value={value()} onValueChange={onValueChange} />);

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          inputs[1].focus();
        });

        await act(async () => {
          setValue('111');
        });

        expect(inputs[1]).toHaveFocus();
      });

      it('does not move focus into the field when the value is cleared while focus is outside', async () => {
        function Test() {
          const [value, setValue] = createSignal('111111', { ownedWrite: true });

          return (
            <>
              <Otp value={value()} onValueChange={setValue} />
              <button type="button" onClick={() => setValue('')}>
                Clear
              </button>
            </>
          );
        }

        await renderUpstream(() => <Test />);

        const button = screen.getByRole('button', { name: 'Clear' });

        await act(async () => {
          button.focus();
        });

        fireEvent.click(button);

        expect(getValues()).toBe('');
        expect(button).toHaveFocus();
      });

      it('accepts typing and Backspace after a controlled clear while focused', async () => {
        vi.useFakeTimers();

        try {
          function Test() {
            const [value, setValue] = createSignal('', { ownedWrite: true });

            return (
              <Otp
                value={value()}
                onValueChange={setValue}
                onValueComplete={() => {
                  setTimeout(() => {
                    setValue('');
                  }, 300);
                }}
              />
            );
          }

          await renderUpstream(() => <Test />);

          const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

          await act(async () => {
            inputs[0].focus();
          });

          fireEvent.input(inputs[0], { target: { value: '111111' } });

          expect(inputs[5]).toHaveFocus();

          await act(async () => {
            vi.advanceTimersByTime(300);
          });

          expect(getValues()).toBe('');
          expect(inputs[0]).toHaveFocus();

          fireEvent.input(inputs[0], { target: { value: '9' } });

          expect(inputs[1]).toHaveFocus();

          fireEvent.input(inputs[1], { target: { value: '8' } });

          expect(getValues()).toBe('98');
          expect(inputs[2]).toHaveFocus();

          fireEvent.keyDown(inputs[2], { key: 'Backspace' });

          expect(inputs[1]).toHaveFocus();

          fireEvent.keyDown(inputs[1], { key: 'Backspace' });

          expect(getValues()).toBe('');
          expect(inputs[0]).toHaveFocus();
        } finally {
          vi.useRealTimers();
        }
      });
    });

    describe('keyboard', () => {
      it('removes a character and moves focus to the previous slot with backspace', async () => {
        const onValueChange = vi.fn();

        await renderUpstream(() => <Otp defaultValue="1234" onValueChange={onValueChange} />);

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          inputs[1].focus();
        });

        fireEvent.keyDown(inputs[1], { key: 'Backspace' });

        expect(getValues()).toBe('134');
        expect(document.activeElement).toBe(inputs[0]);
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange.mock.calls[0]?.[0]).toBe('134');
        expect(onValueChange.mock.calls[0]?.[1].reason).toBe(REASONS.keyboard);
      });

      it('does not fire `onValueChange` for Delete on an empty slot', async () => {
        const onValueChange = vi.fn();

        await renderUpstream(() => <Otp defaultValue="1" onValueChange={onValueChange} />);

        const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          inputs[1].focus();
        });

        fireEvent.keyDown(inputs[1], { key: 'Delete' });

        expect(getValues()).toBe('1');
        expect(onValueChange).not.toHaveBeenCalled();
      });

      it('does not fire `onValueChange` for Backspace on an already-empty first slot', async () => {
        const onValueChange = vi.fn();

        await renderUpstream(() => <Otp onValueChange={onValueChange} />);

        const [firstInput] = screen.getAllByRole<HTMLInputElement>('textbox');

        await act(async () => {
          firstInput.focus();
        });

        fireEvent.keyDown(firstInput, { key: 'Backspace' });

        expect(getValues()).toBe('');
        expect(document.activeElement).toBe(firstInput);
        expect(onValueChange).not.toHaveBeenCalled();
      });

      it('does not move focus later for a stale controlled change', async () => {
        vi.useFakeTimers();

        try {
          function Test() {
            const [value, setValue] = createSignal('', { ownedWrite: true });

            return (
              <>
                <Otp value={value()} onValueChange={() => {}} />
                <button type="button" onClick={() => setValue('9')}>
                  Apply value
                </button>
              </>
            );
          }

          await renderUpstream(() => <Test />);

          const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

          await act(async () => {
            inputs[0].focus();
          });

          fireEvent.input(inputs[0], { target: { value: '1' } });

          await act(async () => {
            vi.runAllTimers();
          });

          fireEvent.click(screen.getByRole('button', { name: 'Apply value' }));

          expect(document.activeElement).toBe(inputs[0]);
        } finally {
          vi.useRealTimers();
        }
      });

      it('moves focus after an asynchronously accepted controlled change', async () => {
        vi.useFakeTimers();

        try {
          function Test() {
            const [value, setValue] = createSignal('', { ownedWrite: true });

            return (
              <Otp
                value={value()}
                onValueChange={(nextValue) => {
                  setTimeout(() => {
                    setValue(nextValue);
                  }, 10);
                }}
              />
            );
          }

          await renderUpstream(() => <Test />);

          const inputs = screen.getAllByRole<HTMLInputElement>('textbox');

          await act(async () => {
            inputs[0].focus();
          });

          fireEvent.input(inputs[0], { target: { value: '1' } });

          await act(async () => {
            vi.runAllTimers();
          });

          expect(document.activeElement).toBe(inputs[1]);
        } finally {
          vi.useRealTimers();
        }
      });
    });
  });

  it('warns when length does not match the rendered input count', async () => {
    const warnSpy = vi
      .spyOn(console, 'warn')
      .mockName('console.warn')
      .mockImplementation(() => {});

    await renderUpstream(() => (
      <OTPField.Root length={OTP_LENGTH}>
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
        <OTPField.Input />
      </OTPField.Root>
    ));

    const warnings = warnSpy.mock.calls.filter(([message]) =>
      String(message).startsWith('Base UI:'),
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0]?.[0]).toContain(
      'Base UI: <OTPField.Root> `length` must match the number of rendered <OTPField.Input /> parts.',
    );
    expect(warnings[0]?.[0]).toContain('Received `length={6}` but rendered 5 inputs.');

    warnSpy.mockRestore();
  });

  it('warns with singular input wording when one input is rendered', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await renderUpstream(() => (
        <OTPField.Root length={2}>
          <OTPField.Input />
        </OTPField.Root>
      ));

      const warnings = warnSpy.mock.calls.filter(([message]) =>
        String(message).startsWith('Base UI:'),
      );
      expect(warnings).toHaveLength(1);
      expect(warnings[0]?.[0]).toContain('Received `length={2}` but rendered 1 input.');
    } finally {
      warnSpy.mockRestore();
    }
  });

  it.each([0, -1, 3.7, Number.NaN, Number.POSITIVE_INFINITY])(
    'warns when length is not a positive integer (%p)',
    async (invalidLength) => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

      try {
        await renderUpstream(() => <OTPField.Root length={invalidLength} />);

        const warnings = warnSpy.mock.calls.filter(([message]) =>
          String(message).startsWith('Base UI:'),
        );
        expect(warnings).toHaveLength(1);
        expect(warnings[0]?.[0]).toContain(
          `Base UI: <OTPField.Root> \`length\` must be a positive integer. Received \`length={${String(invalidLength)}}\`.`,
        );
      } finally {
        warnSpy.mockRestore();
      }
    },
  );
});

hiddenInputSizeTests({
  render: createRenderer().render,
  createComponent: (props) => (
    <OTPField.Root length={1} {...props}>
      <OTPField.Input />
    </OTPField.Root>
  ),
});
