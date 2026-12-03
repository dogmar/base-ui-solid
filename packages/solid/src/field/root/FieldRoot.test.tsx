import type { JSX } from '@solidjs/web';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { NumberField } from '@base-ui/solid/number-field';
import { Radio } from '@base-ui/solid/radio';
import { RadioGroup } from '@base-ui/solid/radio-group';
import { Select } from '@base-ui/solid/select';
import { Checkbox } from '@base-ui/solid/checkbox';
import { CheckboxGroup } from '@base-ui/solid/checkbox-group';
import { Switch } from '@base-ui/solid/switch';
import { Slider } from '@base-ui/solid/slider';

import { isJSDOM, createRenderer, renderWithProps, act, describeConformance } from '#test-utils';

import { createSignal, flush, Show, omit } from 'solid-js';

import { render, screen, waitFor, fireEvent } from '@solidjs/testing-library';
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext';
import { FieldSwapControl, FieldRemoveLabel } from '../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../test/hydration/createContainer';

import { Field } from '../index';

import { createRef } from '../../solid-utils/refs';

import { Form } from '../../form';

async function flushMicrotasks() {
  flush();
  for (let i = 0; i < 5; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
  flush();
}

describe('<Field.Root />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a div', () => {
    render(() => <Field.Root data-testid="field" />);
    expect(screen.getByTestId('field').tagName).toBe('DIV');
  });

  describe('prop: disabled', () => {
    it('adds data-disabled style hook to all components', () => {
      render(() => (
        <Field.Root data-testid="field" disabled>
          <Field.Control data-testid="control" />
          <Field.Label data-testid="label" />
          <Field.Description data-testid="message" />
        </Field.Root>
      ));

      const field = screen.getByTestId('field');
      const control = screen.getByTestId('control');
      const label = screen.getByTestId('label');
      const message = screen.getByTestId('message');

      expect(field).toHaveAttribute('data-disabled', '');
      expect(control).toHaveAttribute('data-disabled', '');
      expect(label).toHaveAttribute('data-disabled', '');
      expect(message).toHaveAttribute('data-disabled', '');
      expect(control).toBeDisabled();
    });

    it('keeps an explicitly invalid field marked invalid while disabled', () => {
      render(() => (
        <Field.Root data-testid="field" invalid disabled>
          <Field.Control data-testid="control" />
          <Field.Label data-testid="label" />
          <Field.Description data-testid="description" />
        </Field.Root>
      ));

      expect(screen.getByTestId('control')).not.toHaveAttribute('aria-invalid');
      expect(screen.getByTestId('description')).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('label')).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('control')).toHaveAttribute('data-invalid', '');
    });

    it('suppresses computed validity while disabled', () => {
      render(() => (
        <Field.Root data-testid="field" disabled validationMode="onChange" validate={() => 'error'}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      expect(screen.getByTestId('field')).not.toHaveAttribute('data-valid');
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid');
    });

    it('should add data-disabled style hook to all components', async () => {
      await renderUpstream(() => (
        <Field.Root data-testid="field" disabled>
          <Field.Control data-testid="control" />
          <Field.Label data-testid="label" />
          <Field.Description data-testid="message" />
        </Field.Root>
      ));

      const field = screen.getByTestId('field');
      const control = screen.getByTestId('control');
      const label = screen.getByTestId('label');
      const message = screen.getByTestId('message');

      expect(field).toHaveAttribute('data-disabled', '');
      expect(control).toHaveAttribute('data-disabled', '');
      expect(label).toHaveAttribute('data-disabled', '');
      expect(message).toHaveAttribute('data-disabled', '');
    });

    it('keeps a disabled field with form errors marked invalid', async () => {
      await renderUpstream(() => (
        <Form errors={{ name: 'Server error' }}>
          <Field.Root name="name" disabled>
            <Field.Control data-testid="control" />
          </Field.Root>
        </Form>
      ));

      const control = screen.getByTestId('control');

      expect(control).toHaveAttribute('data-invalid', '');
      // It does not participate in native constraint validation.
      expect(control).not.toHaveAttribute('aria-invalid');
    });
  });

  describe('prop: validate', () => {
    it('does not run by default when not validating on change', () => {
      const validate = vi.fn(() => null);
      render(() => (
        <Field.Root validate={validate}>
          <Field.Control />
        </Field.Root>
      ));

      const control = screen.getByRole('textbox');
      fireEvent.focus(control);
      fireEvent.input(control, { target: { value: 'a' } });
      flush();

      expect(validate).not.toHaveBeenCalled();
    });

    it('runs on change when validationMode="onChange"', () => {
      const validate = vi.fn((value: unknown) => (value === 'bad' ? 'error' : null));
      render(() => (
        <Field.Root data-testid="field" validationMode="onChange" validate={validate}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      const control = screen.getByTestId('control');

      fireEvent.input(control, { target: { value: 'bad' } });
      flush();

      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate.mock.lastCall?.[0]).toBe('bad');
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid', '');
      expect(control).toHaveAttribute('aria-invalid', 'true');

      fireEvent.input(control, { target: { value: 'good' } });
      flush();

      expect(screen.getByTestId('field')).toHaveAttribute('data-valid', '');
      expect(control).not.toHaveAttribute('aria-invalid');
    });

    it.each(
      (
        [
          ['empty string', ''],
          ['null', null],
          ['undefined', undefined],
          ['empty array', [] as string[]],
          ['array of empty strings', ['', '']],
        ] as const
      ).map(([label, result]) => ({ label, result })),
    )('treats $label result as valid', async ({ result }) => {
      const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
      render(() => (
        <Form onSubmit={onSubmit}>
          <Field.Root
            name="field"
            data-testid="field"
            validationMode="onChange"
            validate={() => result as any}
          >
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'a' } });
      flush();

      expect(screen.getByTestId('field')).toHaveAttribute('data-valid', '');
      const control = screen.getByTestId('control');
      expect(control).not.toHaveAttribute('aria-invalid');
      expect(control).not.toHaveAttribute('data-invalid');
      expect(screen.queryByTestId('error')).toBeNull();
      expect(control).toHaveProperty('validationMessage', '');
      fireEvent.click(screen.getByRole('button', { name: 'submit' }));
      await flushMicrotasks();
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('supports async validation', async () => {
      const validate = vi.fn(async () => 'async error');
      render(() => (
        <Field.Root data-testid="field" validationMode="onChange" validate={validate}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'a' } });
      flush();

      expect(validate).toHaveBeenCalledTimes(1);

      await waitFor(() => {
        expect(screen.getByTestId('field')).toHaveAttribute('data-invalid', '');
      });
    });

    it('receives the current value as the first argument', () => {
      const validate = vi.fn((_value: unknown) => null);
      render(() => (
        <Field.Root validationMode="onChange" validate={validate}>
          <Field.Control />
        </Field.Root>
      ));

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'abc' } });
      flush();

      expect(validate.mock.lastCall?.[0]).toBe('abc');
    });

    describe('async validation pending state', () => {
      function createDeferredValidate() {
        const resolvers: Array<(value: string | null) => void> = [];
        const validate = vi.fn(
          () =>
            new Promise<string | null>((resolve) => {
              resolvers.push(resolve);
            }),
        );
        return { validate, resolvers };
      }

      it.each([
        { validationMode: 'onSubmit' as const },
        { validationMode: 'onChange' as const },
        { validationMode: 'onBlur' as const },
      ])(
        'publishes neutral validity while a validator is in flight in $validationMode mode',
        async ({ validationMode }) => {
          const { validate, resolvers } = createDeferredValidate();

          render(() => (
            <Form onSubmit={(event) => event.preventDefault()}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'taken' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          } else if (validationMode === 'onSubmit') {
            fireEvent.click(screen.getByText('submit'));
          }
          flush();

          expect(validate).toHaveBeenCalledTimes(1);
          expect(root).not.toHaveAttribute('data-valid');
          expect(root).not.toHaveAttribute('data-invalid');
          expect(control).not.toHaveAttribute('aria-invalid');
          expect(screen.queryByTestId('error')).toBe(null);

          resolvers[0]('Username is taken');
          await flushMicrotasks();

          expect(root).toHaveAttribute('data-invalid', '');
          expect(control).toHaveAttribute('aria-invalid', 'true');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
        },
      );

      it.each([{ validationMode: 'onChange' as const }, { validationMode: 'onBlur' as const }])(
        'retires a previously valid result to neutral while revalidating in $validationMode mode',
        async ({ validationMode }) => {
          const { validate, resolvers } = createDeferredValidate();

          render(() => (
            <Field.Root data-testid="root" validationMode={validationMode} validate={validate}>
              <Field.Control data-testid="control" />
              <Field.Error data-testid="error" />
            </Field.Root>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'good' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          }
          flush();

          resolvers[0](null);
          await flushMicrotasks();

          expect(root).toHaveAttribute('data-valid', '');

          if (validationMode === 'onBlur') {
            fireEvent.focus(control);
            fireEvent.blur(control);
          } else {
            fireEvent.input(control, { target: { value: 'taken' } });
          }
          flush();

          // A valid result never blocks submission, so it retires to neutral mid-flight.
          expect(root).not.toHaveAttribute('data-valid');
          expect(root).not.toHaveAttribute('data-invalid');

          resolvers[1]('Username is taken');
          await flushMicrotasks();

          expect(root).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
        },
      );

      it.each([{ validationMode: 'onChange' as const }, { validationMode: 'onBlur' as const }])(
        'keeps a previously resolved error while revalidating in $validationMode mode',
        async ({ validationMode }) => {
          const { validate, resolvers } = createDeferredValidate();
          const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());

          render(() => (
            <Form onSubmit={onSubmit}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'taken' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          }
          flush();

          resolvers[0]('Username is taken');
          await flushMicrotasks();

          expect(root).toHaveAttribute('data-invalid', '');

          // A keystroke would optimistically clear the error through the revalidate path, so
          // re-trigger validation without changing the value.
          if (validationMode === 'onBlur') {
            fireEvent.focus(control);
            fireEvent.blur(control);
          } else {
            fireEvent.input(control, { target: { value: 'taken2' } });
          }
          flush();

          // The resolved error stays published mid-flight so it keeps blocking submission.
          expect(root).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');

          fireEvent.click(screen.getByText('submit'));
          flush();

          expect(onSubmit).not.toHaveBeenCalled();

          resolvers[resolvers.length - 1](null);
          await flushMicrotasks();

          expect(root).not.toHaveAttribute('data-invalid');
          expect(screen.queryByTestId('error')).toBe(null);
        },
      );

      it('retires a stale native error to neutral once the constraint passes again', async () => {
        const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
        const { validate, resolvers } = createDeferredValidate();

        render(() => (
          <Form onSubmit={onSubmit}>
            <Field.Root
              data-testid="root"
              name="email"
              validationMode="onChange"
              validate={validate}
            >
              <Field.Control data-testid="control" type="email" />
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        fireEvent.input(control, { target: { value: 'nope' } });
        flush();

        resolvers[resolvers.length - 1](null);
        await flushMicrotasks();

        expect(root).toHaveAttribute('data-invalid', '');

        fireEvent.input(control, { target: { value: 'name@example.com' } });
        flush();

        // `nextState` already carries the fresh native verdict, so the previous native error must
        // not survive the pending window and keep blocking submission.
        expect(root).not.toHaveAttribute('data-invalid');
        expect(root).not.toHaveAttribute('data-valid');
        expect(screen.queryByTestId('error')).toBe(null);

        fireEvent.click(screen.getByText('submit'));
        flush();

        expect(onSubmit).toHaveBeenCalledTimes(1);

        resolvers[resolvers.length - 1](null);
        await flushMicrotasks();

        expect(root).toHaveAttribute('data-valid', '');
      });

      it.each([
        { validationMode: 'onSubmit' as const },
        { validationMode: 'onChange' as const },
        { validationMode: 'onBlur' as const },
      ])(
        'keeps a native constraint failure published while the validator is in flight in $validationMode mode',
        async ({ validationMode }) => {
          const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
          const validate = vi.fn(() => new Promise<string | null>(() => {}));

          render(() => (
            <Form onSubmit={onSubmit}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" required />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          fireEvent.click(screen.getByText('submit'));
          flush();

          // In `onBlur` mode a native failure short-circuits the validator, so nothing is in
          // flight and the failure is published by the regular end-of-commit path instead.
          expect(validate).toHaveBeenCalledTimes(validationMode === 'onBlur' ? 0 : 1);
          expect(onSubmit).not.toHaveBeenCalled();
          expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');

          await flushMicrotasks();
        },
      );

      it('retires a resolved async error to neutral while revalidating in onSubmit mode', async () => {
        const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
        const { validate, resolvers } = createDeferredValidate();

        render(() => (
          <Form onSubmit={onSubmit}>
            <Field.Root data-testid="root" name="username" validate={validate}>
              <Field.Control data-testid="control" />
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        fireEvent.click(screen.getByText('submit'));
        flush();

        resolvers[0]('Username is taken');
        await flushMicrotasks();

        expect(root).toHaveAttribute('data-invalid', '');

        fireEvent.click(screen.getByText('submit'));
        flush();

        // An async result can't block submission in `onSubmit` mode, so the neutral state lets
        // the second submit through.
        expect(onSubmit).toHaveBeenCalledTimes(2);
        expect(root).not.toHaveAttribute('data-valid');
        expect(root).not.toHaveAttribute('data-invalid');
        expect(control).not.toHaveAttribute('aria-invalid');
        expect(screen.queryByTestId('error')).toBe(null);

        resolvers[1](null);
        await flushMicrotasks();

        expect(root).toHaveAttribute('data-valid', '');
        expect(screen.queryByTestId('error')).toBe(null);
      });

      it.each(['onSubmit', 'onChange', 'onBlur'] as const)(
        'publishes neutral validity while a validator is in flight in %s mode',
        async (validationMode) => {
          let resolveValidate: ((value: string | null) => void) | undefined;
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolveValidate = resolve;
              }),
          );

          await renderUpstream(() => (
            <Form onSubmit={(event) => event.preventDefault()}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'taken' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          } else if (validationMode === 'onSubmit') {
            fireEvent.click(screen.getByText('submit'));
          }

          expect(validate).toHaveBeenCalledTimes(1);
          expect(root).not.toHaveAttribute('data-valid');
          expect(root).not.toHaveAttribute('data-invalid');
          expect(control).not.toHaveAttribute('aria-invalid');
          expect(screen.queryByTestId('error')).toBe(null);

          await act(async () => {
            resolveValidate?.('Username is taken');
            await flushMicrotasks();
          });

          expect(root).toHaveAttribute('data-invalid', '');
          expect(control).toHaveAttribute('aria-invalid', 'true');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
        },
      );

      it.each(['onChange', 'onBlur'] as const)(
        'retires a previously valid result to neutral while revalidating in %s mode',
        async (validationMode) => {
          const resolvers: Array<(value: string | null) => void> = [];
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolvers.push(resolve);
              }),
          );

          await renderUpstream(() => (
            <Field.Root data-testid="root" validationMode={validationMode} validate={validate}>
              <Field.Control data-testid="control" />
              <Field.Error data-testid="error" />
            </Field.Root>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'good' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          }

          await act(async () => {
            resolvers[0](null);
            await flushMicrotasks();
          });

          expect(root).toHaveAttribute('data-valid', '');

          if (validationMode === 'onBlur') {
            fireEvent.focus(control);
            fireEvent.blur(control);
          } else {
            fireEvent.input(control, { target: { value: 'taken' } });
          }

          // A valid result never blocks submission, so it retires to neutral mid-flight.
          expect(root).not.toHaveAttribute('data-valid');
          expect(root).not.toHaveAttribute('data-invalid');

          await act(async () => {
            resolvers[1]('Username is taken');
            await flushMicrotasks();
          });

          expect(root).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
        },
      );

      it.each(['onChange', 'onBlur'] as const)(
        'keeps a previously resolved error while revalidating in %s mode',
        async (validationMode) => {
          const resolvers: Array<(value: string | null) => void> = [];
          const validate = vi.fn(
            () =>
              new Promise<string | null>((resolve) => {
                resolvers.push(resolve);
              }),
          );

          const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());

          await renderUpstream(() => (
            <Form onSubmit={onSubmit}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          const root = screen.getByTestId('root');
          const control = screen.getByTestId('control');

          fireEvent.input(control, { target: { value: 'taken' } });
          if (validationMode === 'onBlur') {
            fireEvent.blur(control);
          }

          await act(async () => {
            resolvers[0]('Username is taken');
            await flushMicrotasks();
          });

          expect(root).toHaveAttribute('data-invalid', '');

          // A keystroke would optimistically clear the error through the revalidate path, so
          // re-trigger validation without changing the value.
          if (validationMode === 'onBlur') {
            fireEvent.focus(control);
            fireEvent.blur(control);
          } else {
            fireEvent.input(control, { target: { value: 'taken2' } });
          }

          // The resolved error stays published mid-flight so it keeps blocking submission.
          expect(root).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');

          fireEvent.click(screen.getByText('submit'));

          expect(onSubmit).not.toHaveBeenCalled();

          await act(async () => {
            resolvers[resolvers.length - 1](null);
            await flushMicrotasks();
          });

          expect(root).not.toHaveAttribute('data-invalid');
          expect(screen.queryByTestId('error')).toBe(null);
        },
      );

      it.each(['onSubmit', 'onChange', 'onBlur'] as const)(
        'keeps a native constraint failure published while the validator is in flight in %s mode',
        async (validationMode) => {
          const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
          const validate = vi.fn(() => new Promise<string | null>(() => {}));

          await renderUpstream(() => (
            <Form onSubmit={onSubmit}>
              <Field.Root
                data-testid="root"
                name="username"
                validationMode={validationMode}
                validate={validate}
              >
                <Field.Control data-testid="control" required />
                <Field.Error data-testid="error" />
              </Field.Root>
              <button type="submit">submit</button>
            </Form>
          ));

          fireEvent.click(screen.getByText('submit'));

          // In `onBlur` mode a native failure short-circuits the validator, so nothing is in
          // flight and the failure is published by the regular end-of-commit path instead.
          expect(validate).toHaveBeenCalledTimes(validationMode === 'onBlur' ? 0 : 1);
          expect(onSubmit).not.toHaveBeenCalled();
          expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '');
          expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');

          await flushMicrotasks();
        },
      );
    });

    it('when not in <Form> the function does not run by default', async () => {
      const validateSpy = vi.fn(() => 'error');
      await renderUpstream(() => (
        <Field.Root validate={validateSpy}>
          <Field.Control />
          <Field.Error />
        </Field.Root>
      ));

      const control = screen.getByRole('textbox');
      const message = screen.queryByText('error');

      expect(message).toBe(null);

      fireEvent.focus(control);
      fireEvent.input(control, { target: { value: 'abc' } });
      expect(validateSpy.mock.calls.length).toBe(0);
      expect(screen.queryByText('error')).toBe(null);

      fireEvent.blur(control);
      expect(validateSpy.mock.calls.length).toBe(0);
      expect(screen.queryByText('error')).toBe(null);
    });

    it('runs after native validations', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root validate={(val) => (val === 'ab' ? 'custom error' : null)}>
            <Field.Control required />
            <Field.Error match="valueMissing">value missing</Field.Error>
            <Field.Error match="customError" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      expect(screen.queryByText('value missing')).toBe(null);
      expect(screen.queryByText('custom error')).toBe(null);

      const input = screen.getByRole<HTMLInputElement>('textbox');

      // submit
      fireEvent.click(screen.getByText('submit'));
      expect(screen.queryByText('value missing')).not.toBe(null);
      expect(screen.queryByText('custom error')).toBe(null);

      fireEvent.focus(input);
      // revalidate
      fireEvent.input(input, { target: { value: 'ab' } });
      expect(screen.queryByText('value missing')).toBe(null);
      expect(screen.queryByText('custom error')).not.toBe(null);

      fireEvent.input(input, { target: { value: '' } });
      expect(screen.queryByText('value missing')).not.toBe(null);
      // expect(screen.queryByText('custom error')).toBe(null);
    });

    it('should apply aria-invalid prop to control once validation finishes', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root validate={() => 'error'}>
            <Field.Control />
            <Field.Error />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const control = screen.getByRole('textbox');
      expect(control).not.toHaveAttribute('aria-invalid');

      fireEvent.click(screen.getByText('submit'));
      expect(control).toHaveAttribute('aria-invalid', 'true');
    });

    it('accepts synchronous and async validators with no return value', async () => {
      await renderUpstream(() => (
        <>
          <Field.Root data-testid="sync" validate={() => {}} />
          <Field.Root data-testid="async" validate={async () => {}} />
        </>
      ));

      expect(screen.getByTestId('sync')).toBeInTheDocument();
      expect(screen.getByTestId('async')).toBeInTheDocument();
    });

    it('receives all form values as the 2nd argument', async () => {
      const validateSpy = vi.fn();
      const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());

      await renderUpstream(() => (
        <Form onSubmit={onSubmit}>
          <Field.Root name="checkbox">
            <Checkbox.Root defaultChecked />
          </Field.Root>

          <Field.Root name="checkbox-group">
            <CheckboxGroup defaultValue={['apple', 'banana']}>
              <Field.Item>
                <Checkbox.Root value="apple" />
              </Field.Item>
              <Field.Item>
                <Checkbox.Root value="banana" />
              </Field.Item>
            </CheckboxGroup>
          </Field.Root>

          <Field.Root name="input" validate={validateSpy}>
            <Field.Control data-testid="input" type="url" defaultValue="https://base-ui.com" />
          </Field.Root>

          <Field.Root name="number-field">
            <NumberField.Root defaultValue={13}>
              <NumberField.Input />
            </NumberField.Root>
          </Field.Root>

          <Field.Root name="radio-group">
            <RadioGroup defaultValue="cats">
              <Radio.Root value="cats" />
            </RadioGroup>
          </Field.Root>

          <Field.Root name="select">
            <Select.Root defaultValue="sans">
              <Select.Trigger />
              <Select.Portal>
                <Select.Positioner>
                  <Select.Popup>
                    <Select.Item value="sans" />
                  </Select.Popup>
                </Select.Positioner>
              </Select.Portal>
            </Select.Root>
          </Field.Root>

          <Field.Root name="slider">
            <Slider.Root defaultValue={12}>
              <Slider.Control />
            </Slider.Root>
          </Field.Root>

          <Field.Root name="range-slider">
            <Slider.Root defaultValue={[25, 70]}>
              <Slider.Control />
            </Slider.Root>
          </Field.Root>

          <Field.Root name="switch">
            <Switch.Root defaultChecked={false} />
          </Field.Root>

          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.click(screen.getByText('submit'));

      expect(validateSpy.mock.calls.length).toBe(1);
      expect(validateSpy.mock.calls[0][1]).toEqual({
        checkbox: true,
        'checkbox-group': ['apple', 'banana'],
        input: 'https://base-ui.com',
        'number-field': 13,
        'radio-group': 'cats',
        select: 'sans',
        slider: 12,
        'range-slider': [25, 70],
        switch: false,
      });
      expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('unmounted fields are excluded from the validate fn', async () => {
      const validateSpy = vi.fn();
      const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
      function App() {
        const [checked, setChecked] = createSignal(true, { ownedWrite: true });

        return (
          <Form onSubmit={onSubmit}>
            <input type="checkbox" checked={checked()} onChange={() => setChecked(!checked())} />
            {checked() && (
              <Field.Root name="input1">
                <Field.Control defaultValue="one" />
              </Field.Root>
            )}
            <Field.Root name="input2" validate={validateSpy}>
              <Field.Control defaultValue="two" />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        );
      }
      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));

      expect(validateSpy.mock.calls.length).toBe(1);
      expect(validateSpy.mock.calls[0][1]).toEqual({
        input1: 'one',
        input2: 'two',
      });

      fireEvent.click(screen.getByRole('checkbox'));
      fireEvent.click(screen.getByText('submit'));

      expect(validateSpy.mock.calls.length).toBe(2);
      expect(validateSpy.mock.lastCall?.[1]).toEqual({
        input2: 'two',
      });
      expect(onSubmit).toHaveBeenCalledTimes(2);
    });

    it('submits the replacement control value when swapping field-aware controls', async () => {
      const handleSubmit = vi.fn();

      function App() {
        const [showSlider, setShowSlider] = createSignal(false, { ownedWrite: true });

        return (
          <Form onFormSubmit={handleSubmit}>
            <Field.Root name="value">
              {showSlider() ? (
                <Slider.Root defaultValue={12}>
                  <Slider.Control />
                </Slider.Root>
              ) : (
                <Select.Root defaultValue="sans">
                  <Select.Trigger />
                  <Select.Portal>
                    <Select.Positioner>
                      <Select.Popup>
                        <Select.Item value="sans" />
                      </Select.Popup>
                    </Select.Positioner>
                  </Select.Portal>
                </Select.Root>
              )}
            </Field.Root>
            <button type="button" onClick={() => setShowSlider(true)}>
              Toggle
            </button>
            <button type="submit">submit</button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));

      expect(handleSubmit).toHaveBeenCalledTimes(1);
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ value: 'sans' });

      fireEvent.click(screen.getByText('Toggle'));
      fireEvent.click(screen.getByText('submit'));

      expect(handleSubmit).toHaveBeenCalledTimes(2);
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ value: 12 });
    });

    it('excludes registration-gated controls from onFormSubmit when their field name is removed', async () => {
      const handleSubmit = vi.fn();

      function App() {
        const [name, setName] = createSignal<string | undefined>('fruits', { ownedWrite: true });

        return (
          <Form onFormSubmit={handleSubmit}>
            <Field.Root name={name()}>
              <CheckboxGroup defaultValue={['apple']}>
                <Field.Item>
                  <Checkbox.Root value="apple" />
                </Field.Item>
                <Field.Item>
                  <Checkbox.Root value="banana" />
                </Field.Item>
              </CheckboxGroup>
            </Field.Root>
            <button type="button" onClick={() => setName(undefined)}>
              Clear name
            </button>
            <button type="submit">submit</button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));

      expect(handleSubmit).toHaveBeenCalledTimes(1);
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ fruits: ['apple'] });

      fireEvent.click(screen.getByText('Clear name'));
      fireEvent.click(screen.getByText('submit'));

      expect(handleSubmit).toHaveBeenCalledTimes(2);
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({});
    });

    it('uses the Field.Control name for form submission and form validation values', async () => {
      const handleSubmit = vi.fn();
      const validate = vi.fn((_value: unknown, _formValues: Form.Values) => null);

      await renderUpstream(() => (
        <Form onFormSubmit={handleSubmit}>
          <Field.Root>
            <Field.Control name="email" defaultValue="one@example.com" />
          </Field.Root>
          <Field.Root name="confirmEmail" validate={validate}>
            <Field.Control defaultValue="one@example.com" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.click(screen.getByText('submit'));

      expect(validate.mock.lastCall?.[1]).toEqual({
        email: 'one@example.com',
        confirmEmail: 'one@example.com',
      });
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({
        email: 'one@example.com',
        confirmEmail: 'one@example.com',
      });
    });

    it('updates the Field.Control name fallback when the name changes', async () => {
      const handleSubmit = vi.fn();

      function App() {
        const [name, setName] = createSignal<string | undefined>('email', { ownedWrite: true });

        return (
          <Form onFormSubmit={handleSubmit}>
            <Field.Root>
              <Field.Control name={name()} defaultValue="one@example.com" />
            </Field.Root>
            <button type="button" onClick={() => setName('alternateEmail')}>
              Change name
            </button>
            <button type="button" onClick={() => setName(undefined)}>
              Clear name
            </button>
            <button type="submit">submit</button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ email: 'one@example.com' });

      fireEvent.click(screen.getByText('Change name'));
      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({
        alternateEmail: 'one@example.com',
      });

      fireEvent.click(screen.getByText('Clear name'));
      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({});
    });

    it('uses the Field.Control name fallback when the Field.Root name is removed', async () => {
      function App() {
        const [rootName, setRootName] = createSignal<string | undefined>('rootEmail', {
          ownedWrite: true,
        });

        return (
          <Form errors={{ email: 'Email is already taken' }}>
            <Field.Root name={rootName()}>
              <Field.Control name="email" />
              <Field.Error data-testid="default-error" />
            </Field.Root>
            <button type="button" onClick={() => setRootName(undefined)}>
              Clear root name
            </button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
      expect(screen.queryByTestId('default-error')).toBe(null);

      fireEvent.click(screen.getByText('Clear root name'));

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByTestId('default-error')).toHaveTextContent('Email is already taken');
    });

    it('updates field-aware control name fallbacks when the name changes', async () => {
      const handleSubmit = vi.fn();

      function App() {
        const [name, setName] = createSignal<string | undefined>('quantity', {
          ownedWrite: true,
        });

        return (
          <Form onFormSubmit={handleSubmit}>
            <Field.Root>
              <NumberField.Root name={name()} defaultValue={13}>
                <NumberField.Input />
              </NumberField.Root>
            </Field.Root>
            <button type="button" onClick={() => setName('amount')}>
              Change name
            </button>
            <button type="button" onClick={() => setName(undefined)}>
              Clear name
            </button>
            <button type="submit">submit</button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ quantity: 13 });

      fireEvent.click(screen.getByText('Change name'));
      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({ amount: 13 });

      fireEvent.click(screen.getByText('Clear name'));
      fireEvent.click(screen.getByText('submit'));
      expect(handleSubmit.mock.lastCall?.[0]).toEqual({});
    });
  });

  describe('prop: validationMode', () => {
    describe('onChange', () => {
      it('validates the field on change', () => {
        const validate = vi.fn((value: unknown) => ((value as string).length < 3 ? 'error' : null));

        render(() => (
          <Field.Root data-testid="field" validationMode="onChange" validate={validate}>
            <Field.Control data-testid="control" />
          </Field.Root>
        ));

        const control = screen.getByTestId('control') as HTMLInputElement;

        fireEvent.input(control, { target: { value: 'a' } });
        flush();

        expect(validate).toHaveBeenCalled();
        expect(control).toHaveAttribute('data-invalid', '');
        expect(control).toHaveAttribute('aria-invalid', 'true');
      });
    });

    describe('onBlur', () => {
      it('validates the field on blur', () => {
        const validate = vi.fn((value: unknown) => ((value as string).length < 3 ? 'error' : null));

        render(() => (
          <Field.Root data-testid="field" validationMode="onBlur" validate={validate}>
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
        ));

        const control = screen.getByTestId('control') as HTMLInputElement;

        expect(screen.queryByTestId('error')).toBe(null);

        fireEvent.focus(control);
        fireEvent.input(control, { target: { value: 'a' } });
        flush();
        expect(screen.queryByTestId('error')).toBe(null);

        fireEvent.blur(control);
        flush();

        expect(control).toHaveAttribute('data-invalid', '');
        expect(screen.queryByTestId('error')).not.toBe(null);
      });

      it('should not mark invalid if `valueMissing` is the only error and not yet dirtied', () => {
        render(() => (
          <Field.Root data-testid="field" validationMode="onBlur">
            <Field.Control data-testid="control" required />
          </Field.Root>
        ));

        const control = screen.getByTestId('control') as HTMLInputElement;

        fireEvent.focus(control);
        fireEvent.blur(control);
        flush();

        expect(control).not.toHaveAttribute('data-invalid');
      });

      it('should mark invalid if `valueMissing` is the only error and dirtied', () => {
        render(() => (
          <Field.Root data-testid="field" validationMode="onBlur">
            <Field.Control data-testid="control" required />
          </Field.Root>
        ));

        const control = screen.getByTestId('control') as HTMLInputElement;

        fireEvent.focus(control);
        fireEvent.input(control, { target: { value: 'a' } });
        fireEvent.input(control, { target: { value: '' } });
        fireEvent.blur(control);
        flush();

        expect(control).toHaveAttribute('data-invalid', '');
      });

      it('revalidates on change for `valueMissing`', () => {
        render(() => (
          <Field.Root data-testid="field" validationMode="onBlur">
            <Field.Control data-testid="control" required />
          </Field.Root>
        ));

        const control = screen.getByTestId('control') as HTMLInputElement;

        fireEvent.focus(control);
        fireEvent.input(control, { target: { value: 'a' } });
        fireEvent.input(control, { target: { value: '' } });
        fireEvent.blur(control);
        flush();

        expect(control).toHaveAttribute('data-invalid', '');

        fireEvent.focus(control);
        fireEvent.input(control, { target: { value: 'a' } });
        flush();

        expect(control).not.toHaveAttribute('data-invalid');
      });

      it('should apply [data-field] style hooks to field components', async () => {
        await renderUpstream(() => (
          <Field.Root validationMode="onBlur">
            <Field.Label data-testid="label">Label</Field.Label>
            <Field.Description data-testid="description">Description</Field.Description>
            <Field.Error data-testid="error" />
            <Field.Control data-testid="control" required />
          </Field.Root>
        ));

        const control = screen.getByTestId<HTMLInputElement>('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');
        let error = screen.queryByTestId('error');

        expect(control).not.toHaveAttribute('data-valid');
        expect(label).not.toHaveAttribute('data-valid');
        expect(description).not.toHaveAttribute('data-valid');
        expect(error).toBe(null);

        fireEvent.focus(control);
        fireEvent.input(control, { target: { value: 'a' } });
        fireEvent.input(control, { target: { value: '' } });
        fireEvent.blur(control);

        error = screen.getByTestId('error');

        expect(control).toHaveAttribute('data-invalid', '');
        expect(label).toHaveAttribute('data-invalid', '');
        expect(description).toHaveAttribute('data-invalid', '');
        expect(error).toHaveAttribute('data-invalid', '');

        act(() => {
          control.value = 'value';
          control.focus();
          control.blur();
        });

        error = screen.queryByTestId('error');

        expect(control).toHaveAttribute('data-valid', '');
        expect(label).toHaveAttribute('data-valid', '');
        expect(description).toHaveAttribute('data-valid', '');
        expect(error).toBe(null);
      });

      describe('revalidation', () => {
        it('handles both `required` and `typeMismatch`', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control type="email" required />
              <Field.Error data-testid="error" />
            </Field.Root>
          ));

          const control = screen.getByRole('textbox');
          const message = screen.queryByTestId('error');

          expect(message).toBe(null);

          fireEvent.focus(control);
          fireEvent.blur(control);

          expect(control).not.toHaveAttribute('aria-invalid');

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'tt' } });
          fireEvent.blur(control);

          expect(control).toHaveAttribute('aria-invalid', 'true');

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: '' } });
          fireEvent.blur(control);

          expect(control).toHaveAttribute('aria-invalid', 'true');

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'email@email.com' } });
          fireEvent.blur(control);

          expect(control).not.toHaveAttribute('aria-invalid');
        });

        it('revalidates on change when clearing a type mismatch leaves only `valueMissing`', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control type="email" required data-testid="control" />
              <Field.Error match="typeMismatch" data-testid="type-error">
                Invalid email
              </Field.Error>
              <Field.Error match="valueMissing" data-testid="required-error">
                Required
              </Field.Error>
            </Field.Root>
          ));

          const control = screen.getByTestId('control');

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'invalid' } });
          fireEvent.blur(control);

          expect(screen.getByTestId('type-error')).not.toBe(null);
          expect(screen.queryByTestId('required-error')).toBe(null);

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: '' } });

          expect(screen.queryByTestId('type-error')).toBe(null);
          expect(screen.getByTestId('required-error')).not.toBe(null);
        });

        it('clears valueMissing on change but defers other native errors like typeMismatch until blur when both are active', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control type="email" required data-testid="control" />
              <Field.Error data-testid="error" />
            </Field.Root>
          ));

          const control = screen.getByTestId('control');

          fireEvent.focus(control);
          fireEvent.blur(control);
          expect(control).not.toHaveAttribute('aria-invalid', 'true');
          expect(screen.queryByTestId('error')).toBe(null);

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'a' } });
          fireEvent.input(control, { target: { value: '' } });
          fireEvent.blur(control);

          expect(control).toHaveAttribute('aria-invalid', 'true');
          expect(screen.getByTestId('error')).not.toBe(null);

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 't' } });

          // The field becomes temporarily valid because only 'valueMissing' is checked for immediate clearing.
          // Other errors like 'typeMismatch' are deferred to the next blur/submit.
          expect(control).not.toHaveAttribute('aria-invalid', 'true');
          expect(screen.queryByTestId('error')).toBe(null);

          fireEvent.blur(control);

          expect(control).toHaveAttribute('aria-invalid', 'true');
          expect(screen.getByTestId('error')).not.toBe(null);
          expect(screen.getByTestId('error').textContent).not.toBe('');

          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'test@example.com' } });

          expect(control).not.toHaveAttribute('aria-invalid', 'true');
          expect(screen.queryByTestId('error')).toBe(null);

          fireEvent.blur(control);

          expect(control).not.toHaveAttribute('aria-invalid', 'true');
          expect(screen.queryByTestId('error')).toBe(null);
        });
      });

      describe('computed validity state', () => {
        it('should not mark field as invalid for valueMissing if not dirty', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control data-testid="control" required />
            </Field.Root>
          ));

          const control = screen.getByTestId('control');

          fireEvent.focus(control);
          fireEvent.blur(control);

          expect(control).not.toHaveAttribute('data-invalid');
          expect(control).not.toHaveAttribute('aria-invalid');
        });

        it('should mark field as invalid for valueMissing if dirty', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control data-testid="control" required />
            </Field.Root>
          ));

          const control = screen.getByTestId('control');

          // Mark as touched and dirtied
          fireEvent.focus(control);
          fireEvent.input(control, { target: { value: 'a' } });
          fireEvent.input(control, { target: { value: '' } });
          fireEvent.blur(control);

          // valueMissing is true, and markedDirtyRef is true, so valid should be false
          expect(control).toHaveAttribute('data-invalid', '');
          expect(control).toHaveAttribute('aria-invalid', 'true');
        });

        it('should mark field as invalid for other errors (e.g., typeMismatch) even if not dirty', async () => {
          await renderUpstream(() => (
            <Field.Root validationMode="onBlur">
              <Field.Control data-testid="control" type="email" defaultValue="not_an_email@" />
            </Field.Root>
          ));

          const control = screen.getByTestId('control');

          // Mark as touched but not dirty
          fireEvent.focus(control);
          fireEvent.blur(control);

          // typeMismatch is true, so valid should be false regardless of dirty state
          expect(control).toHaveAttribute('data-invalid', '');
          expect(control).toHaveAttribute('aria-invalid', 'true');
        });
      });

      it('does not publish errors while `valueMissing` is suppressed', async () => {
        let latestValidity: Field.Validity.State | null = null;

        await renderUpstream(() => (
          <Field.Root validationMode="onBlur">
            <Field.Control data-testid="control" required />
            <Field.Validity>
              {(validity) => {
                latestValidity = validity;
                return null;
              }}
            </Field.Validity>
          </Field.Root>
        ));

        const control = screen.getByTestId('control');

        fireEvent.focus(control);
        fireEvent.blur(control);

        expect(latestValidity!.validity.valid).toBe(true);
        expect(latestValidity!.errors).toEqual([]);
        expect(latestValidity!.error).toBe('');
      });

      it('ignores stale async validation results', async () => {
        const resolvers: Record<string, (value: string | null) => void> = {};
        const validate = vi.fn((value) => {
          return new Promise<string | null>((resolve) => {
            resolvers[value as string] = resolve;
          });
        });

        await renderUpstream(() => (
          <Field.Root validationMode="onChange" validate={validate}>
            <Field.Control />
            <Field.Error />
          </Field.Root>
        ));

        const control = screen.getByRole<HTMLInputElement>('textbox');

        fireEvent.input(control, { target: { value: 'old' } });
        fireEvent.input(control, { target: { value: 'new' } });

        await act(async () => {
          resolvers.new(null);
          await flushMicrotasks();
        });

        expect(screen.queryByText('old error')).toBe(null);
        expect(control).not.toHaveAttribute('aria-invalid');

        await act(async () => {
          resolvers.old('old error');
          await flushMicrotasks();
        });

        expect(screen.queryByText('old error')).toBe(null);
        expect(control).not.toHaveAttribute('aria-invalid');
      });
    });

    describe('onSubmit', () => {
      it('should validate the field on submit', async () => {
        await renderUpstream(() => (
          <Form>
            <Field.Root validate={() => 'error'}>
              <Field.Control />
              <Field.Error />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const message = screen.queryByText('error');

        expect(message).toBe(null);

        fireEvent.click(screen.getByText('submit'));

        expect(screen.queryByText('error')).not.toBe(null);
      });

      it('revalidates on change', async () => {
        await renderUpstream(() => (
          <Form>
            <Field.Root>
              <Field.Control type="url" required defaultValue="" />
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const control = screen.getByRole<HTMLInputElement>('textbox');

        expect(screen.queryByTestId('error')).toBe(null);

        fireEvent.click(screen.getByText('submit'));
        expect(screen.queryByTestId('error')).not.toBe(null);

        fireEvent.input(control, { target: { value: 'http://example' } });
        expect(screen.queryByTestId('error')).toBe(null);
      });
    });
  });

  describe('prop: validationDebounceTime', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('debounces validation', () => {
      const validate = vi.fn((_value: unknown) => 'error');

      render(() => (
        <Field.Root validationMode="onChange" validationDebounceTime={100} validate={validate}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      const control = screen.getByTestId('control') as HTMLInputElement;

      fireEvent.input(control, { target: { value: 'a' } });
      flush();
      expect(validate).not.toHaveBeenCalled();

      vi.advanceTimersByTime(50);
      fireEvent.input(control, { target: { value: 'ab' } });
      flush();
      expect(validate).not.toHaveBeenCalled();

      vi.advanceTimersByTime(99);
      expect(validate).not.toHaveBeenCalled();

      vi.advanceTimersByTime(1);
      flush();
      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate.mock.lastCall?.[0]).toBe('ab');
    });
  });

  describe('style hooks', () => {
    describe('touched', () => {
      it('applies [data-touched] style hook to all components when touched', () => {
        render(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
            <Field.Label data-testid="label" />
            <Field.Description data-testid="description" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');

        expect(root).not.toHaveAttribute('data-touched');

        fireEvent.focus(control);
        fireEvent.blur(control);
        flush();

        expect(root).toHaveAttribute('data-touched', '');
        expect(control).toHaveAttribute('data-touched', '');
        expect(label).toHaveAttribute('data-touched', '');
        expect(description).toHaveAttribute('data-touched', '');
      });

      it('should apply [data-touched] style hook to all components when touched', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
            <Field.Label data-testid="label" />
            <Field.Description data-testid="description" />
            <Field.Error data-testid="error" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');
        const error = screen.queryByTestId('error');

        expect(root).not.toHaveAttribute('data-touched');
        expect(control).not.toHaveAttribute('data-touched');
        expect(label).not.toHaveAttribute('data-touched');
        expect(description).not.toHaveAttribute('data-touched');
        expect(error).toBe(null);

        fireEvent.focus(control);
        fireEvent.blur(control);

        expect(root).toHaveAttribute('data-touched', '');
        expect(control).toHaveAttribute('data-touched', '');
        expect(label).toHaveAttribute('data-touched', '');
        expect(description).toHaveAttribute('data-touched', '');
        expect(error).toBe(null);
      });
    });

    describe('dirty', () => {
      it('applies [data-dirty] style hook to all components when dirty', () => {
        render(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        expect(root).not.toHaveAttribute('data-dirty');

        fireEvent.input(control, { target: { value: 'a' } });
        flush();

        expect(root).toHaveAttribute('data-dirty', '');
        expect(control).toHaveAttribute('data-dirty', '');

        fireEvent.input(control, { target: { value: '' } });
        flush();

        expect(root).not.toHaveAttribute('data-dirty');
        expect(control).not.toHaveAttribute('data-dirty');
      });

      it('should apply [data-dirty] style hook to all components when dirty', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
            <Field.Label data-testid="label" />
            <Field.Description data-testid="description" />
            <Field.Error data-testid="error" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');

        expect(root).not.toHaveAttribute('data-dirty');
        expect(control).not.toHaveAttribute('data-dirty');
        expect(label).not.toHaveAttribute('data-dirty');
        expect(description).not.toHaveAttribute('data-dirty');

        fireEvent.input(control, { target: { value: 'value' } });

        expect(root).toHaveAttribute('data-dirty', '');
        expect(control).toHaveAttribute('data-dirty', '');
        expect(label).toHaveAttribute('data-dirty', '');
        expect(description).toHaveAttribute('data-dirty', '');

        fireEvent.input(control, { target: { value: '' } });

        expect(root).not.toHaveAttribute('data-dirty');
        expect(control).not.toHaveAttribute('data-dirty');
        expect(label).not.toHaveAttribute('data-dirty');
        expect(description).not.toHaveAttribute('data-dirty');
      });

      it('should clear [data-dirty] when a null-valued control returns to its empty initial value', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <NumberField.Root>
              <NumberField.Input data-testid="control" />
            </NumberField.Root>
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        expect(root).not.toHaveAttribute('data-dirty');

        fireEvent.input(control, { target: { value: '5' } });
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.input(control, { target: { value: '' } });
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });

      it('should clear [data-dirty] when a Select returns to its null initial value', async () => {
        function App() {
          const [value, setValue] = createSignal<string | null>(null, { ownedWrite: true });
          return (
            <div>
              <Field.Root data-testid="root">
                <Select.Root value={value()} onValueChange={setValue}>
                  <Select.Trigger />
                  <Select.Portal>
                    <Select.Positioner>
                      <Select.Popup>
                        <Select.Item value="a" />
                      </Select.Popup>
                    </Select.Positioner>
                  </Select.Portal>
                </Select.Root>
              </Field.Root>
              <button type="button" onClick={() => setValue('a')}>
                set
              </button>
              <button type="button" onClick={() => setValue(null)}>
                clear
              </button>
            </div>
          );
        }

        await renderUpstream(() => <App />);
        const root = screen.getByTestId('root');

        expect(root).not.toHaveAttribute('data-dirty');

        fireEvent.click(screen.getByText('set'));
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.click(screen.getByText('clear'));
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });

      it('keeps [data-dirty] on a RadioGroup when returning to the first picked value', async () => {
        function App() {
          const [value, setValue] = createSignal<string | null>(null, { ownedWrite: true });
          return (
            <div>
              <Field.Root data-testid="root">
                <RadioGroup
                  value={value()}
                  onValueChange={(next) => setValue(next as string | null)}
                >
                  <Radio.Root value="a" />
                  <Radio.Root value="b" />
                </RadioGroup>
              </Field.Root>
              <button type="button" onClick={() => setValue('a')}>
                a
              </button>
              <button type="button" onClick={() => setValue('b')}>
                b
              </button>
            </div>
          );
        }

        await renderUpstream(() => <App />);
        const root = screen.getByTestId('root');

        expect(root).not.toHaveAttribute('data-dirty');

        fireEvent.click(screen.getByText('a'));
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.click(screen.getByText('b'));
        fireEvent.click(screen.getByText('a'));

        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });
      });
    });

    describe('filled', () => {
      it('applies [data-filled] style hook to all components when filled', () => {
        render(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        expect(root).not.toHaveAttribute('data-filled');

        fireEvent.input(control, { target: { value: 'a' } });
        flush();

        expect(root).toHaveAttribute('data-filled', '');
        expect(control).toHaveAttribute('data-filled', '');

        fireEvent.input(control, { target: { value: '' } });
        flush();

        expect(root).not.toHaveAttribute('data-filled');
      });

      it('is filled initially when the control has a defaultValue', () => {
        render(() => (
          <Field.Root data-testid="root">
            <Field.Control defaultValue="hello" />
          </Field.Root>
        ));

        flush();
        expect(screen.getByTestId('root')).toHaveAttribute('data-filled', '');
      });

      it('should apply [data-filled] style hook to all components when filled', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
            <Field.Label data-testid="label" />
            <Field.Description data-testid="description" />
            <Field.Error data-testid="error" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');

        expect(root).not.toHaveAttribute('data-filled');
        expect(control).not.toHaveAttribute('data-filled');
        expect(label).not.toHaveAttribute('data-filled');
        expect(description).not.toHaveAttribute('data-filled');

        fireEvent.input(control, { target: { value: 'value' } });

        expect(root).toHaveAttribute('data-filled', '');
        expect(control).toHaveAttribute('data-filled', '');
        expect(label).toHaveAttribute('data-filled', '');
        expect(description).toHaveAttribute('data-filled', '');

        fireEvent.input(control, { target: { value: '' } });

        expect(root).not.toHaveAttribute('data-filled');
        expect(control).not.toHaveAttribute('data-filled');
        expect(label).not.toHaveAttribute('data-filled');
        expect(description).not.toHaveAttribute('data-filled');
      });

      it('changes [data-filled] when the value is changed externally', async () => {
        function App() {
          const [value, setValue] = createSignal('', { ownedWrite: true });
          return (
            <div>
              <Field.Root>
                <Field.Control value={value()} onChange={(event) => setValue(event.target.value)} />
              </Field.Root>
              <button onClick={() => setValue('test')}>change</button>
              <button onClick={() => setValue('')}>reset</button>
            </div>
          );
        }

        const { user } = await renderUpstream(() => <App />);

        expect(screen.getByRole('textbox')).not.toHaveAttribute('data-filled', '');

        await user.click(screen.getByRole('button', { name: 'change' }));
        expect(screen.getByRole('textbox')).toHaveAttribute('data-filled', '');

        await user.click(screen.getByRole('button', { name: 'reset' }));
        expect(screen.getByRole('textbox')).not.toHaveAttribute('data-filled', '');
      });
    });

    describe('focused', () => {
      it('applies [data-focused] style hook to all components when focused', () => {
        render(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        expect(root).not.toHaveAttribute('data-focused');

        fireEvent.focus(control);
        flush();

        expect(root).toHaveAttribute('data-focused', '');
        expect(control).toHaveAttribute('data-focused', '');

        fireEvent.blur(control);
        flush();

        expect(root).not.toHaveAttribute('data-focused');
        expect(control).not.toHaveAttribute('data-focused');
      });

      it('should apply [data-focused] style hook to all components when focused', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <Field.Control data-testid="control" />
            <Field.Label data-testid="label" />
            <Field.Description data-testid="description" />
            <Field.Error data-testid="error" />
          </Field.Root>
        ));

        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');
        const label = screen.getByTestId('label');
        const description = screen.getByTestId('description');

        expect(root).not.toHaveAttribute('data-focused');
        expect(control).not.toHaveAttribute('data-focused');
        expect(label).not.toHaveAttribute('data-focused');
        expect(description).not.toHaveAttribute('data-focused');

        fireEvent.focus(control);

        expect(root).toHaveAttribute('data-focused', '');
        expect(control).toHaveAttribute('data-focused', '');
        expect(label).toHaveAttribute('data-focused', '');
        expect(description).toHaveAttribute('data-focused', '');

        fireEvent.blur(control);

        expect(root).not.toHaveAttribute('data-focused');
        expect(control).not.toHaveAttribute('data-focused');
        expect(label).not.toHaveAttribute('data-focused');
        expect(description).not.toHaveAttribute('data-focused');
      });
    });

    describe('control remount', () => {
      it('clears dirty after an empty text control returns to empty following a null-valued control', async () => {
        await renderUpstream(() => (
          <SwappableField
            data-testid="root"
            firstControl={
              <NumberField.Root>
                <NumberField.Input />
              </NumberField.Root>
            }
            secondControl={<Field.Control data-testid="control" defaultValue="" />}
          />
        ));
        const root = screen.getByTestId('root');

        fireEvent.click(screen.getByText('swap'));
        const control = screen.getByTestId('control');
        expect(root).not.toHaveAttribute('data-dirty');

        fireEvent.input(control, { target: { value: 'x' } });
        expect(root).toHaveAttribute('data-dirty', '');

        fireEvent.input(control, { target: { value: '' } });
        expect(root).not.toHaveAttribute('data-dirty');
      });

      it('keeps the original baseline when a controlled control remounts', async () => {
        function App() {
          const [value, setValue] = createSignal('a', { ownedWrite: true });
          const [mounted, setMounted] = createSignal(true, { ownedWrite: true });
          return (
            <div>
              <Field.Root data-testid="root">
                {mounted() && (
                  <Field.Control data-testid="control" value={value()} onValueChange={setValue} />
                )}
              </Field.Root>
              <button type="button" onClick={() => setMounted((prev) => !prev)}>
                toggle
              </button>
            </div>
          );
        }

        await renderUpstream(() => <App />);
        const root = screen.getByTestId('root');

        fireEvent.input(screen.getByTestId('control'), { target: { value: 'b' } });
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.click(screen.getByText('toggle'));
        fireEvent.click(screen.getByText('toggle'));

        expect(root).toHaveAttribute('data-dirty', '');

        fireEvent.input(screen.getByTestId('control'), { target: { value: 'a' } });
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });

      it('keeps the field baseline when the control is swapped', async () => {
        await renderUpstream(() => (
          <SwappableField
            data-testid="root"
            firstControl={<Field.Control defaultValue="a" />}
            secondControl={<Field.Control data-testid="control" defaultValue="x" />}
          />
        ));
        const root = screen.getByTestId('root');

        fireEvent.click(screen.getByText('swap'));
        const control = screen.getByTestId('control');

        fireEvent.input(control, { target: { value: 'y' } });
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        // The baseline is still the field's original value, not the swapped-in control's default.
        fireEvent.input(control, { target: { value: 'a' } });
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });

      // React also repeats this baseline check under Strict Mode.
      it('retains the initial number field baseline after editing', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <NumberField.Root>
              <NumberField.Input data-testid="control" />
            </NumberField.Root>
          </Field.Root>
        ));
        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        fireEvent.input(control, { target: { value: '5' } });
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.input(control, { target: { value: '' } });
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });

      it('captures the baseline only once in StrictMode', async () => {
        await renderUpstream(() => (
          <Field.Root data-testid="root">
            <NumberField.Root>
              <NumberField.Input data-testid="control" />
            </NumberField.Root>
          </Field.Root>
        ));
        const root = screen.getByTestId('root');
        const control = screen.getByTestId('control');

        fireEvent.input(control, { target: { value: '5' } });
        await waitFor(() => {
          expect(root).toHaveAttribute('data-dirty', '');
        });

        fireEvent.input(control, { target: { value: '' } });
        await waitFor(() => {
          expect(root).not.toHaveAttribute('data-dirty');
        });
      });
    });
  });

  describe('prop: dirty', () => {
    it('controls the dirty state', () => {
      const [dirty, setDirty] = createSignal(true);
      render(() => (
        <Field.Root data-testid="root" dirty={dirty()}>
          <Field.Control />
        </Field.Root>
      ));

      const root = screen.getByTestId('root');

      expect(root).toHaveAttribute('data-dirty', '');

      setDirty(false);
      flush();

      expect(root).not.toHaveAttribute('data-dirty');
    });

    it('does not update controlled dirty state from user input', () => {
      render(() => (
        <Field.Root data-testid="root" dirty={false}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'a' } });
      flush();

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-dirty');
    });

    it('uses the controlled dirty state for required validation', async () => {
      await renderUpstream(() => (
        <Field.Root dirty validationMode="onBlur">
          <Field.Control data-testid="control" required />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId('control');

      fireEvent.focus(control);
      fireEvent.blur(control);

      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByTestId('error')).not.toBe(null);
    });
  });

  describe('prop: touched', () => {
    it('controls the touched state', () => {
      render(() => (
        <Field.Root data-testid="root" touched>
          <Field.Control />
        </Field.Root>
      ));

      expect(screen.getByTestId('root')).toHaveAttribute('data-touched', '');
    });

    it('does not update controlled touched state on blur', () => {
      render(() => (
        <Field.Root data-testid="root" touched={false}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      const control = screen.getByTestId('control');
      fireEvent.focus(control);
      fireEvent.blur(control);
      flush();

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-touched');
    });
  });

  describe('prop: actionsRef', () => {
    it('validates the field when the `validate` method is called', () => {
      const actionsRef = createRef<Field.Root.Actions>();
      const validate = vi.fn(() => 'error');

      render(() => (
        <Field.Root data-testid="root" actionsRef={actionsRef} validate={validate}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');

      actionsRef.current?.validate();
      flush();

      expect(validate).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '');
    });

    it('validates the current control value when the `validate` method is called', () => {
      const actionsRef = createRef<Field.Root.Actions>();
      const validate = vi.fn((_value: unknown) => null);

      render(() => (
        <Field.Root actionsRef={actionsRef} validate={validate}>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'typed' } });
      flush();

      actionsRef.current?.validate();
      flush();

      expect(validate.mock.lastCall?.[0]).toBe('typed');
    });

    it('validates a logical field without a mounted control', async () => {
      function App() {
        const actionsRef = createRef<Field.Root.Actions>(null);
        return (
          <div>
            <Field.Root actionsRef={actionsRef} validate={() => 'Logical field error'}>
              <Field.Error />
            </Field.Root>
            <button type="button" onClick={() => actionsRef.current?.validate()}>
              validate
            </button>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'validate' }));

      expect(screen.getByText('Logical field error')).toBeVisible();
    });
  });

  describe('prop: invalid', () => {
    it('marks the field as invalid regardless of computed validity', () => {
      render(() => (
        <Field.Root data-testid="root" invalid>
          <Field.Control data-testid="control" />
        </Field.Root>
      ));

      expect(screen.getByTestId('root')).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('control')).toHaveAttribute('data-invalid', '');
    });
  });

  it('updates label association when replacing one control with another', () => {
    const [first, setFirst] = createSignal(true);

    render(() => (
      <Field.Root>
        <Show when={first()} fallback={<Field.Control data-testid="second" />}>
          <Field.Control data-testid="first" />
        </Show>
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    const label = screen.getByTestId('label');
    flush();
    expect(label).toHaveAttribute('for', screen.getByTestId('first').id);

    setFirst(false);
    flush();

    expect(label).toHaveAttribute('for', screen.getByTestId('second').id);
  });

  it('updates label associations when the control id changes', () => {
    const [id, setId] = createSignal('one');

    render(() => (
      <Field.Root>
        <Field.Control id={id()} />
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    const label = screen.getByTestId('label');
    flush();
    expect(label).toHaveAttribute('for', 'one');

    setId('two');
    flush();

    expect(label).toHaveAttribute('for', 'two');
  });

  describeConformance(
    (props) => <Field.Root {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render,
    }),
  );

  describe('custom validity ownership', () => {
    it('keeps a message set outside the field when submitting', async () => {
      const onFormSubmit = vi.fn();

      await renderUpstream(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="external">
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');
      control.setCustomValidity('external error');

      fireEvent.click(screen.getByText('submit'));

      expect(onFormSubmit).not.toHaveBeenCalled();
      expect(control.validationMessage).toBe('external error');
      expect(screen.getByTestId('error')).toHaveTextContent('external error');
    });

    it('keeps a message set outside the field when validating on change', async () => {
      await renderUpstream(() => (
        <Field.Root validationMode="onChange">
          <Field.Control data-testid="control" />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');
      control.setCustomValidity('external error');

      fireEvent.input(control, { target: { value: 'abc' } });

      expect(control.validationMessage).toBe('external error');
      expect(control).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('error')).toHaveTextContent('external error');
    });

    it('keeps a message set outside the field when revalidating on change', async () => {
      await renderUpstream(() => (
        <Field.Root validationMode="onBlur">
          <Field.Control data-testid="control" required />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');

      fireEvent.focus(control);
      fireEvent.input(control, { target: { value: 'a' } });
      fireEvent.input(control, { target: { value: '' } });
      fireEvent.blur(control);
      expect(control).toHaveAttribute('data-invalid', '');

      control.setCustomValidity('external error');
      fireEvent.input(control, { target: { value: 'abc' } });

      expect(control.validationMessage).toBe('external error');
      expect(control).toHaveAttribute('data-invalid', '');
      expect(screen.getByTestId('error')).toHaveTextContent('external error');
    });

    it('keeps other native errors deferred while a message set outside the field survives', async () => {
      const handleValidity = vi.fn();
      await renderUpstream(() => (
        <Field.Root name="field" validationMode="onBlur">
          <Field.Control type="email" required />
          <Field.Error match="typeMismatch" data-testid="type-mismatch">
            invalid email
          </Field.Error>
          <Field.Validity>{handleValidity}</Field.Validity>
        </Field.Root>
      ));

      const control = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.focus(control);
      fireEvent.input(control, { target: { value: 'a' } });
      fireEvent.input(control, { target: { value: '' } });
      fireEvent.blur(control);
      expect(control).toHaveAttribute('data-invalid', '');

      control.setCustomValidity('external error');
      fireEvent.input(control, { target: { value: 'abc' } });

      expect(screen.queryByTestId('type-mismatch')).toBe(null);
      expect(handleValidity.mock.lastCall?.[0].validity.typeMismatch).toBe(false);
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true);
      expect(handleValidity.mock.lastCall?.[0].validity.valid).toBe(false);
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['external error']);
    });

    it('clears the message it set itself', async () => {
      await renderUpstream(() => (
        <Field.Root
          validationMode="onChange"
          validate={(value) => (value === 'bad' ? 'custom error\r\nmore' : null)}
        >
          <Field.Control data-testid="control" />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');

      fireEvent.input(control, { target: { value: 'bad' } });

      expect(control.validationMessage).toBe('custom error\nmore');

      fireEvent.input(control, { target: { value: 'good' } });

      expect(control.validationMessage).toBe('');
      expect(screen.queryByTestId('error')).toBe(null);
    });

    it('restores a message its own one displaced', async () => {
      await renderUpstream(() => (
        <Field.Root
          validationMode="onChange"
          validate={(value) => (value === 'bad' ? 'custom error' : null)}
        >
          <Field.Control data-testid="control" />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');
      control.setCustomValidity('external error');

      fireEvent.input(control, { target: { value: 'bad' } });

      expect(control.validationMessage).toBe('custom error');

      fireEvent.input(control, { target: { value: 'good' } });

      expect(control.validationMessage).toBe('external error');
      expect(screen.getByTestId('error')).toHaveTextContent('external error');
    });

    it('does not restore a message that was withdrawn while its own one was installed', async () => {
      await renderUpstream(() => (
        <Field.Root
          validationMode="onChange"
          validate={(value) => (value === 'bad' ? 'custom error' : null)}
        >
          <Field.Control data-testid="control" />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');
      control.setCustomValidity('external error');

      fireEvent.input(control, { target: { value: 'bad' } });

      expect(control.validationMessage).toBe('custom error');

      control.setCustomValidity('');

      fireEvent.input(control, { target: { value: 'good' } });

      expect(control.validationMessage).toBe('');
      expect(screen.queryByTestId('error')).toBe(null);
    });

    it('does not adopt a native message as the message it displaced', async () => {
      await renderUpstream(() => (
        <Field.Root
          validationMode="onChange"
          validate={(value) => (value === 'bad' ? 'custom error' : null)}
        >
          <Field.Control data-testid="control" type="email" />
        </Field.Root>
      ));

      const control = screen.getByTestId<HTMLInputElement>('control');

      fireEvent.input(control, { target: { value: 'bad' } });
      expect(control.validationMessage).toBe('custom error');

      fireEvent.input(control, { target: { value: 'a@b.co' } });

      expect(control.validity.customError).toBe(false);
      expect(control.validationMessage).toBe('');
    });

    it.skipIf(isJSDOM)(
      'ignores a message set outside the field on a control barred from validation',
      async () => {
        const onFormSubmit = vi.fn();

        await renderUpstream(() => (
          <Form onFormSubmit={onFormSubmit}>
            <Field.Root name="field" validationMode="onChange">
              <Field.Control data-testid="control" readonly />
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        ));

        const control = screen.getByTestId<HTMLInputElement>('control');
        expect(control.willValidate).toBe(false);
        control.setCustomValidity('external error');

        fireEvent.input(control, { target: { value: 'abc' } });

        expect(control).not.toHaveAttribute('data-invalid');
        expect(screen.queryByTestId('error')).toBe(null);

        fireEvent.click(screen.getByText('submit'));

        expect(onFormSubmit).toHaveBeenCalledTimes(1);
      },
    );

    it('clears its own message on an input that became disabled', async () => {
      function App() {
        const actionsRef = createRef<Field.Root.Actions>(null);
        const [disabled, setDisabled] = createSignal(false, { ownedWrite: true });
        const [failing, setFailing] = createSignal(true, { ownedWrite: true });

        return (
          <div>
            <Field.Root
              actionsRef={actionsRef}
              validate={() => (failing() ? 'custom error' : null)}
            >
              <Field.Control data-testid="control" disabled={disabled()} />
            </Field.Root>
            <button type="button" onClick={() => actionsRef.current?.validate()}>
              validate
            </button>
            <button type="button" onClick={() => setDisabled((prev) => !prev)}>
              toggle disabled
            </button>
            <button type="button" onClick={() => setFailing(false)}>
              pass
            </button>
          </div>
        );
      }

      await renderUpstream(() => <App />);

      const control = screen.getByTestId<HTMLInputElement>('control');

      fireEvent.click(screen.getByText('validate'));

      expect(control.validationMessage).toBe('custom error');

      fireEvent.click(screen.getByText('toggle disabled'));
      fireEvent.click(screen.getByText('pass'));
      fireEvent.click(screen.getByText('validate'));
      fireEvent.click(screen.getByText('toggle disabled'));

      expect(control.validationMessage).toBe('');
    });

    it('keeps a message set outside the field on another input of the same field', async () => {
      const handleValidity = vi.fn();

      function App() {
        const actionsRef = createRef<Field.Root.Actions>(null);

        return (
          <div>
            <Field.Root
              actionsRef={actionsRef}
              validationMode="onBlur"
              validate={(value) => (value === 'cats' ? 'custom error' : null)}
            >
              <RadioGroup defaultValue="cats">
                <Radio.Root value="cats" data-testid="cats" />
                <Radio.Root value="dogs" data-testid="dogs" />
              </RadioGroup>
              <Field.Validity>{handleValidity}</Field.Validity>
            </Field.Root>
            <button type="button" onClick={() => actionsRef.current?.validate()}>
              validate
            </button>
          </div>
        );
      }

      await renderUpstream(() => <App />);

      const [cats, dogs] = document.querySelectorAll<HTMLInputElement>('input[type="radio"]');

      fireEvent.click(screen.getByText('validate'));
      expect(cats.validationMessage).toBe('custom error');

      dogs.setCustomValidity('external error');
      fireEvent.click(screen.getByTestId('dogs'));

      expect(cats.validationMessage).toBe('');
      expect(dogs.validationMessage).toBe('external error');
      expect(handleValidity.mock.lastCall?.[0].validity.customError).toBe(true);
      expect(handleValidity.mock.lastCall?.[0].errors).toEqual(['external error']);
    });

    it.skipIf(isJSDOM)('does not write its own message to a barred control', async () => {
      function App() {
        const [readOnly, setReadOnly] = createSignal(true, { ownedWrite: true });

        return (
          <div>
            <Field.Root validationMode="onChange" validate={() => 'custom error'}>
              <Field.Control data-testid="control" readonly={readOnly()} />
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="button" onClick={() => setReadOnly(false)}>
              make editable
            </button>
          </div>
        );
      }

      await renderUpstream(() => <App />);

      const control = screen.getByTestId<HTMLInputElement>('control');
      control.setCustomValidity('external error');

      fireEvent.input(control, { target: { value: 'abc' } });

      expect(screen.getByTestId('error')).toHaveTextContent('custom error');

      fireEvent.click(screen.getByText('make editable'));

      expect(control.validationMessage).toBe('external error');
    });
  });

  function SwappableField(
    props: Field.Root.Props & {
      firstControl: JSX.Element;
      secondControl: JSX.Element;
    },
  ) {
    const rootProps = omit(props, 'firstControl', 'secondControl', 'children');
    const [swapped, setSwapped] = createSignal(false, { ownedWrite: true });
    return (
      <div>
        <Field.Root {...rootProps}>
          {swapped() ? props.secondControl : props.firstControl}
          {props.children}
        </Field.Root>
        <button type="button" onClick={() => setSwapped(true)}>
          swap
        </button>
      </div>
    );
  }

  it('drops a stale explicit id when an id-less control replaces the control that owned it', async () => {
    function TestCase(props: { swapped: boolean }) {
      return (
        <Field.Root>
          <Field.Label>Label</Field.Label>
          {props.swapped ? (
            <Field.Control data-testid="control" />
          ) : (
            <Field.Control id="control" data-testid="control" />
          )}
        </Field.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, TestCase, { swapped: false });

    const label = screen.getByText('Label');
    expect(label).toHaveAttribute('for', 'control');

    await setProps({ swapped: true });

    const control = screen.getByTestId('control');
    expect(control.id).not.toBe('control');
    expect(label).toHaveAttribute('for', control.id);
  });

  it('re-associates the label when a CheckboxGroup is replaced by another control', async () => {
    function TestCase(props: { multi: boolean }) {
      return (
        <Field.Root>
          <Field.Label>Answer</Field.Label>
          {props.multi ? (
            <CheckboxGroup allValues={['a']}>
              <Checkbox.Root value="a" />
            </CheckboxGroup>
          ) : (
            <Field.Control data-testid="control" />
          )}
        </Field.Root>
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, TestCase, { multi: true });

    // The group is named through `aria-labelledby`, so it suppresses `htmlFor` entirely.
    expect(screen.getByText('Answer')).not.toHaveAttribute('for');

    await setProps({ multi: false });

    expect(screen.getByText('Answer')).toHaveAttribute('for', screen.getByTestId('control').id);
  });

  it('falls back to a generated id when the control id is removed', async () => {
    function TestCase() {
      const [controlId, setControlId] = createSignal<string | undefined>('control-a', {
        ownedWrite: true,
      });

      return (
        <>
          <Field.Root>
            <Field.Label>Label</Field.Label>
            <Field.Control id={controlId()} />
          </Field.Root>
          <button type="button" onClick={() => setControlId(undefined)}>
            Clear
          </button>
        </>
      );
    }

    await renderUpstream(() => <TestCase />);

    const label = screen.getByText('Label');
    const control = screen.getByRole('textbox');

    expect(label).toHaveAttribute('for', 'control-a');
    expect(control).toHaveAttribute('id', 'control-a');

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    const updatedId = screen.getByRole('textbox').id;

    expect(updatedId).not.toBe('');
    expect(updatedId).not.toBe('control-a');
    expect(label).toHaveAttribute('for', updatedId);
  });

  it.skipIf(isJSDOM)('does not set `aria-labelledby` during SSR when Field.Label is absent', () => {
    createHydrationContainer('FieldMissingLabel');

    expect(screen.getByTestId('trigger')).not.toHaveAttribute('aria-labelledby');
  });

  it.skipIf(isJSDOM)(
    'keeps `aria-labelledby` valid when toggling from Checkbox.Root to Select.Root after hydration',
    async () => {
      const container = createHydrationContainer('FieldSwapControl');
      const label = screen.getByTestId('label');
      const checkbox = screen.getByTestId('checkbox');

      expect(label.id).not.toBe('');
      expect(checkbox).not.toHaveAttribute('aria-labelledby');

      await renderUpstream(() => <FieldSwapControl />, { container, hydrate: true });
      await waitFor(() => {
        expect(screen.getByTestId('checkbox')).toHaveAttribute('aria-labelledby', label.id);
      });
      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));

      const trigger = screen.getByTestId('trigger');
      expect(trigger).toHaveAttribute('aria-labelledby', label.id);

      fireEvent.click(screen.getByRole('button', { name: 'Toggle' }));

      const checkboxAfterToggle = screen.getByTestId('checkbox');
      expect(checkboxAfterToggle).toHaveAttribute('aria-labelledby', label.id);
    },
  );

  it.skipIf(isJSDOM)(
    'removes `aria-labelledby` when Field.Label is removed after hydration',
    async () => {
      const container = createHydrationContainer('FieldRemoveLabel');
      const label = screen.getByTestId('label');
      const trigger = screen.getByTestId('trigger');

      expect(trigger).not.toHaveAttribute('aria-labelledby');

      await renderUpstream(() => <FieldRemoveLabel />, { container, hydrate: true });
      expect(screen.getByTestId('label')).toBe(label);
      expect(screen.getByTestId('trigger')).toBe(trigger);
      await waitFor(() => {
        expect(screen.getByTestId('trigger')).toHaveAttribute('aria-labelledby', label.id);
      });
      fireEvent.click(screen.getByRole('button', { name: 'Remove Label' }));

      expect(screen.queryByTestId('label')).toBe(null);
      expect(screen.getByTestId('trigger')).not.toHaveAttribute('aria-labelledby');
    },
  );

  // React Activity disconnects effects while keeping the hidden control's DOM and id association.
  it.todo('preserves label association without looping when a control is unmounted and remounted');

  // React Activity disconnects effects while keeping the hidden control's DOM and id association.
  it.todo('preserves a non-native label association when a control is unmounted and remounted');

  // React Activity disconnects effects while keeping the hidden control's DOM and id association.
  it.todo('keeps an explicit control id while the subtree is hidden');

  // React Activity disconnects effects while keeping the hidden control's DOM and id association.
  it.todo('keeps the group label suppressed while its subtree is hidden');

  describe('prop: validateDebounceTime', () => {
    const { clock, render: renderFakeTimers } = createRenderer();

    clock.withFakeTimers();

    it('should debounce validation', async () => {
      await renderFakeTimers(() => (
        <Field.Root
          validationDebounceTime={100}
          validationMode="onChange"
          validate={(value) => {
            const str = value as string;
            return str.length < 3 ? 'error' : null;
          }}
        >
          <Field.Control />
          <Field.Error />
        </Field.Root>
      ));

      const control = screen.getByRole<HTMLInputElement>('textbox');
      const message = screen.queryByText('error');

      expect(message).toBe(null);

      fireEvent.input(control, { target: { value: 't' } });

      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(99);

      fireEvent.input(control, { target: { value: 'te' } });

      clock.tick(99);

      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(1);

      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByText('error')).not.toBe(null);
    });

    it('should debounce validation for field-aware controls', async () => {
      const validate = vi.fn((value) => (value ? 'error' : null));

      await renderFakeTimers(() => (
        <Field.Root validationDebounceTime={100} validationMode="onChange" validate={validate}>
          <Checkbox.Root />
          <Field.Error />
        </Field.Root>
      ));

      const control = screen.getByRole('checkbox');

      fireEvent.click(control);

      expect(validate).not.toHaveBeenCalled();
      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(99);

      expect(validate).not.toHaveBeenCalled();
      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(1);

      expect(validate).toHaveBeenCalledTimes(1);
      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByText('error')).not.toBe(null);
    });

    it('should debounce validation for radio groups', async () => {
      const validate = vi.fn((value) => (value === 'b' ? 'error' : null));

      await renderFakeTimers(() => (
        <Field.Root validationDebounceTime={100} validationMode="onChange" validate={validate}>
          <RadioGroup>
            <Radio.Root value="a" data-testid="item-a" />
            <Radio.Root value="b" data-testid="item-b" />
          </RadioGroup>
          <Field.Error />
        </Field.Root>
      ));

      const control = screen.getByRole('radiogroup');

      fireEvent.click(screen.getByTestId('item-b'));

      expect(validate).not.toHaveBeenCalled();
      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(99);

      expect(validate).not.toHaveBeenCalled();
      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(1);

      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate.mock.lastCall?.[0]).toBe('b');
      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(screen.queryByText('error')).not.toBe(null);
    });

    it('drops a pending debounced validation when the control unmounts', async () => {
      const validate = vi.fn(() => 'error');

      function App() {
        const [mounted, setMounted] = createSignal(true, { ownedWrite: true });

        return (
          <div>
            <Field.Root
              data-testid="root"
              validationDebounceTime={100}
              validationMode="onChange"
              validate={validate}
            >
              {mounted() && <Field.Control data-testid="control" />}
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="button" onClick={() => setMounted(false)}>
              unmount
            </button>
          </div>
        );
      }

      await renderFakeTimers(() => <App />);

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'abc' } });

      clock.tick(99);

      fireEvent.click(screen.getByText('unmount'));

      clock.tick(100);

      expect(validate).not.toHaveBeenCalled();
      expect(screen.queryByTestId('error')).toBe(null);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    });

    it('ignores async validation results superseded during debounce', async () => {
      const resolvers: Record<string, (value: string | null) => void> = {};
      const validate = vi.fn((value) => {
        return new Promise<string | null>((resolve) => {
          resolvers[value as string] = resolve;
        });
      });

      await renderFakeTimers(() => (
        <Field.Root validationDebounceTime={100} validationMode="onChange" validate={validate}>
          <Field.Control />
          <Field.Error />
        </Field.Root>
      ));

      const control = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.input(control, { target: { value: 'old' } });
      clock.tick(100);

      expect(validate.mock.lastCall?.[0]).toBe('old');

      fireEvent.input(control, { target: { value: 'new' } });

      await act(async () => {
        resolvers.old('old error');
        await flushMicrotasks();
      });

      expect(screen.queryByText('old error')).toBe(null);
      expect(control).not.toHaveAttribute('aria-invalid');

      clock.tick(100);

      await act(async () => {
        resolvers.new(null);
        await flushMicrotasks();
      });

      expect(validate.mock.lastCall?.[0]).toBe('new');
      expect(screen.queryByText('old error')).toBe(null);
      expect(control).not.toHaveAttribute('aria-invalid');
    });

    it('drops an in-flight async validation when the control unmounts', async () => {
      let resolveValidate: ((value: string | null) => void) | undefined;
      const validate = vi.fn(
        () =>
          new Promise<string | null>((resolve) => {
            resolveValidate = resolve;
          }),
      );

      function App() {
        const [mounted, setMounted] = createSignal(true, { ownedWrite: true });

        return (
          <div>
            <Field.Root data-testid="root" validationMode="onChange" validate={validate}>
              {mounted() && <Field.Control data-testid="control" />}
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="button" onClick={() => setMounted(false)}>
              unmount
            </button>
          </div>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'abc' } });
      expect(validate).toHaveBeenCalledTimes(1);

      fireEvent.click(screen.getByText('unmount'));

      await act(async () => {
        resolveValidate?.('error');
        await flushMicrotasks();
      });

      expect(screen.queryByTestId('error')).toBe(null);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    });

    it('keeps the published error when async validation rejects', async () => {
      const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
      let commit: ((value: unknown) => Promise<void>) | undefined;

      function ReadCommit() {
        commit = useFieldRootContext().validation.commit;
        return null;
      }

      let calls = 0;
      const validate = async () => {
        calls += 1;
        if (calls === 2) {
          throw new Error('network');
        }
        return 'Username is taken';
      };

      await renderUpstream(() => (
        <Form onSubmit={onSubmit}>
          <Field.Root name="username" validationMode="onBlur" validate={validate}>
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
            <ReadCommit />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const control = screen.getByTestId('control');

      fireEvent.focus(control);
      fireEvent.input(control, { target: { value: 'taken' } });
      fireEvent.blur(control);
      await flushMicrotasks();

      expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');

      await expect(commit?.('taken')).rejects.toThrow('network');

      expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
      expect(control).toHaveAttribute('aria-invalid', 'true');

      fireEvent.click(screen.getByText('submit'));
      await flushMicrotasks();

      expect(onSubmit).not.toHaveBeenCalled();
    });

    it('drops a pending validation when another field-aware control takes ownership', async () => {
      const validate = vi.fn(() => 'error');

      function App() {
        const [showSwitch, setShowSwitch] = createSignal(false, { ownedWrite: true });

        return (
          <div>
            <Field.Root
              data-testid="root"
              validationDebounceTime={100}
              validationMode="onChange"
              validate={validate}
            >
              <Field.Control data-testid="control" />
              {showSwitch() && <Switch.Root />}
              <Field.Error data-testid="error" />
            </Field.Root>
            <button type="button" onClick={() => setShowSwitch(true)}>
              add switch
            </button>
          </div>
        );
      }

      await renderFakeTimers(() => <App />);

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'abc' } });

      clock.tick(99);

      fireEvent.click(screen.getByText('add switch'));

      clock.tick(100);

      expect(validate).not.toHaveBeenCalled();
      expect(screen.queryByTestId('error')).toBe(null);
      expect(screen.getByTestId('root')).not.toHaveAttribute('data-invalid');
    });

    it('keeps a pending debounce armed across the first registration', async () => {
      const validate = vi.fn(() => 'error');

      await renderFakeTimers(() => (
        <Field.Root
          data-testid="root"
          validationDebounceTime={100}
          validationMode="onChange"
          validate={validate}
        >
          <Field.Control data-testid="control" />
          <Field.Error data-testid="error" />
        </Field.Root>
      ));

      fireEvent.input(screen.getByTestId('control'), { target: { value: 'abc' } });

      clock.tick(100);

      expect(validate).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('error')).toHaveTextContent('error');
    });
  });

  describe('defaultValue behavior', () => {
    it('should not reset to defaultValue when input value is programmatically changed and then focused', async () => {
      const inputRef = createRef<HTMLInputElement>();

      await renderUpstream(() => (
        <Field.Root>
          <Field.Control ref={inputRef} defaultValue="foo" data-testid="input" />
        </Field.Root>
      ));

      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('foo');

      if (inputRef.current) {
        inputRef.current.value = '';
      }

      expect(input.value).toBe('');

      fireEvent.focus(input);

      expect(input.value).toBe('');
    });

    it('should not reset to defaultValue when input value is programmatically changed to non-empty value and then focused', async () => {
      const inputRef = createRef<HTMLInputElement>();

      await renderUpstream(() => (
        <Field.Root>
          <Field.Control ref={inputRef} defaultValue="foo" data-testid="input" />
        </Field.Root>
      ));

      const input = screen.getByTestId('input') as HTMLInputElement;

      expect(input.value).toBe('foo');

      if (inputRef.current) {
        inputRef.current.value = 'abc';
      }

      expect(input.value).toBe('abc');

      fireEvent.focus(input);

      expect(input.value).toBe('abc');
    });
  });
});
