import { vi, describe, it, expect } from 'vitest';
import { Form } from '@base-ui/solid/form';
import { isJSDOM, createRenderer, act } from '#test-utils';
import { flush } from 'solid-js';
import { render, screen, fireEvent } from '@solidjs/testing-library';
import { Field } from '../index';
import type { FieldValidityState } from '../index';

describe('<Field.Validity />', () => {
  const { render: renderUpstream } = createRenderer();
  it('passes default validity data before any validation', () => {
    let lastState: FieldValidityState | undefined;

    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Validity>
          {(state) => {
            lastState = state;
            return null;
          }}
        </Field.Validity>
      </Field.Root>
    ));

    expect(lastState).toBeDefined();
    expect(lastState?.validity.valid).toBe(null);
    expect(lastState?.errors).toEqual([]);
    expect(lastState?.error).toBe('');
  });

  it('reflects the `invalid` prop in the combined validity', () => {
    let lastState: FieldValidityState | undefined;

    render(() => (
      <Field.Root invalid>
        <Field.Control />
        <Field.Validity>
          {(state) => {
            lastState = state;
            return null;
          }}
        </Field.Validity>
      </Field.Root>
    ));

    expect(lastState?.validity.valid).toBe(false);
  });

  it('passes updated validity data after a failed validation', () => {
    let lastState: FieldValidityState | undefined;

    render(() => (
      <Field.Root validationMode="onChange" validate={() => 'custom error'}>
        <Field.Control />
        <Field.Validity>
          {(state) => {
            lastState = state;
            return null;
          }}
        </Field.Validity>
      </Field.Root>
    ));

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'invalid' } });
    flush();

    expect(lastState?.value).toBe('invalid');
    expect(lastState?.validity.customError).toBe(true);
    expect(lastState?.validity.valid).toBe(false);
    expect(lastState?.error).toBe('custom error');
    expect(lastState?.errors).toEqual(['custom error']);
  });

  it('exposes valueMissing when a dirtied required control is emptied', () => {
    let lastState: FieldValidityState | undefined;

    render(() => (
      <Field.Root validationMode="onBlur">
        <Field.Control required />
        <Field.Validity>
          {(state) => {
            lastState = state;
            return null;
          }}
        </Field.Validity>
      </Field.Root>
    ));

    const input = screen.getByRole('textbox') as HTMLInputElement;

    fireEvent.focus(input);
    fireEvent.input(input, { target: { value: 'a' } });
    fireEvent.input(input, { target: { value: '' } });
    fireEvent.blur(input);
    flush();

    expect(lastState?.validity.valueMissing).toBe(true);
    expect(lastState?.validity.valid).toBe(false);
  });

  it('renders the children output', () => {
    render(() => (
      <Field.Root invalid>
        <Field.Validity>
          {(state) => <span data-testid="output">{String(state.validity.valid)}</span>}
        </Field.Validity>
      </Field.Root>
    ));

    expect(screen.getByTestId('output')).toHaveTextContent('false');
  });

  it.skipIf(isJSDOM)('defers badInput during required change revalidation', async () => {
    // Real browser input is needed: typing `e` into a number input only sets `badInput` when the
    // browser handles the keystroke, which @testing-library/user-event does not emulate.
    const { userEvent: user } = await import('vitest/browser');
    const handleValidity = vi.fn();

    await renderUpstream(() => (
      <Field.Root validationMode="onBlur" validate={() => 'custom error'}>
        <Field.Control type="number" required />
        <Field.Error match="valueMissing">Required</Field.Error>
        <Field.Error match="badInput">Invalid number</Field.Error>
        <Field.Validity>{handleValidity}</Field.Validity>
      </Field.Root>
    ));

    const input = screen.getByRole<HTMLInputElement>('spinbutton');

    await act(() => user.type(input, '1[Tab]'));

    expect(handleValidity.mock.lastCall?.[0].value).toBe('1');
    expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true);

    await act(() => user.type(input, '{Control>}a{/Control}e'));

    expect(input.validity.valueMissing).toBe(true);
    expect(input.validity.badInput).toBe(true);
    expect(handleValidity.mock.lastCall?.[0].value).toBe('1');
    expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false);
    expect(handleValidity.mock.lastCall?.[0].validity.badInput).toBe(false);
    expect(screen.queryByText('Required')).toBe(null);
    expect(screen.queryByText('Invalid number')).toBe(null);
  });

  describe('validationMode=onSubmit', () => {
    it('should pass validity data', async () => {
      const handleValidity = vi.fn();

      await renderUpstream(() => (
        <Form>
          <Field.Root>
            <Field.Control required />
            <Field.Validity>{handleValidity}</Field.Validity>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(null);

      fireEvent.click(screen.getByText('submit'));
      flush();

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(false);
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true);
      expect(handleValidity.mock.lastCall?.[0]).toHaveProperty('transitionStatus');

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'test' } });
      flush();

      expect(handleValidity.mock.lastCall?.[0].value).toBe('test');
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(true);
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false);
    });
  });
  describe('validationMode=onBlur', () => {
    it('should pass validity data', async () => {
      const handleValidity = vi.fn();

      await renderUpstream(() => (
        <Field.Root validationMode="onBlur">
          <Field.Control required />
          <Field.Validity>{handleValidity}</Field.Validity>
        </Field.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');

      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(null);

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'test' } });
      fireEvent.blur(input);

      expect(handleValidity.mock.lastCall?.[0].value).toBe('test');
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(true);
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false);
    });

    it('should correctly pass errors when validate function returns a string', async () => {
      const handleValidity = vi.fn();

      await renderUpstream(() => (
        <Field.Root validationMode="onBlur" validate={() => 'error'}>
          <Field.Control />
          <Field.Validity>{handleValidity}</Field.Validity>
        </Field.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.focus(input);
      fireEvent.blur(input);

      expect(handleValidity.mock.lastCall?.[0].error).toBe('error');
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['error']);
    });

    it('should correctly pass errors when validate function returns an array of strings', async () => {
      const handleValidity = vi.fn();

      await renderUpstream(() => (
        <Field.Root validationMode="onBlur" validate={() => ['1', '2']}>
          <Field.Control />
          <Field.Validity>{handleValidity}</Field.Validity>
        </Field.Root>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.focus(input);
      fireEvent.blur(input);

      expect(handleValidity.mock.lastCall?.[0].error).toBe('1');
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['1', '2']);
    });
  });

  it.each([{ validationMode: 'onBlur' as const }, { validationMode: 'onSubmit' as const }])(
    'surfaces valueMissing immediately after a stale custom error in $validationMode mode',
    async ({ validationMode }) => {
      const handleValidity = vi.fn();
      const validate = vi.fn(() => 'custom error');

      await renderUpstream(() => (
        <Form>
          <Field.Root validationMode={validationMode} validate={validate}>
            <Field.Control required />
            <Field.Error match="valueMissing">Required</Field.Error>
            <Field.Validity>
              {(state) => {
                handleValidity({ value: state.value, validity: { ...state.validity } });
                return null;
              }}
            </Field.Validity>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');
      const establishInvalidState = () => {
        if (validationMode === 'onBlur') {
          fireEvent.blur(input);
        } else {
          fireEvent.click(screen.getByText('submit'));
        }
      };

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'invalid' } });
      establishInvalidState();

      expect(handleValidity.mock.lastCall?.[0].value).toBe('invalid');
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true);
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(false);
      expect(validate).toHaveBeenCalledTimes(1);

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: '' } });

      expect(handleValidity.mock.lastCall?.[0].value).toBe('');
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(
        validationMode === 'onSubmit',
      );
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true);
      expect(screen.getByText('Required')).toBeVisible();
      expect(validate).toHaveBeenCalledTimes(validationMode === 'onBlur' ? 1 : 2);

      if (validationMode === 'onBlur') {
        fireEvent.blur(input);
      } else {
        fireEvent.click(screen.getByText('submit'));
      }

      expect(handleValidity.mock.lastCall?.[0].value).toBe('');
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(
        validationMode === 'onSubmit',
      );
      expect(handleValidity.mock.lastCall?.[0].validity.valueMissing).toBe(true);
      expect(screen.getByText('Required')).toBeVisible();
    },
  );
});
