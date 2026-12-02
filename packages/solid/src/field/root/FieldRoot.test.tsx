import { isJSDOM, createRenderer, act, describeConformance } from '#test-utils';

import { describe, it, expect, beforeEach, afterEach } from 'vitest';

import { createSignal, flush, Show } from 'solid-js';

import { render, screen, waitFor, fireEvent } from '@solidjs/testing-library';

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
  });
});
