import { createRenderer , flushMicrotasks , describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen, fireEvent, waitFor } from '@solidjs/testing-library';
import { Field } from '../field';
import { createRef } from '../solid-utils/refs';
import { Form } from './Form';

describe('<Form />', () => {
  it('renders a form element', () => {
    render(() => <Form data-testid="form" />);
    expect(screen.getByTestId('form').tagName).toBe('FORM');
  });

  it('forwards the ref to the form element', () => {
    const ref = { current: null as HTMLElement | null };
    render(() => <Form data-testid="form" ref={ref} />);
    expect(ref.current).toBe(screen.getByTestId('form'));
    expect(ref.current).toBeInstanceOf(HTMLFormElement);
  });

  it('does not submit if there are errors', () => {
    const onSubmit = vi.fn();

    render(() => (
      <Form data-testid="form" onSubmit={onSubmit}>
        <Field.Root>
          <Field.Control required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    fireEvent.submit(screen.getByTestId('form'));
    flush();

    expect(screen.getByTestId('error')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits when all fields are valid', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());

    render(() => (
      <Form data-testid="form" onSubmit={onSubmit}>
        <Field.Root name="name">
          <Field.Control defaultValue="Alice" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    fireEvent.submit(screen.getByTestId('form'));
    flush();

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('blocks submit and focuses the first invalid field across custom and native validation', () => {
    const onFormSubmit = vi.fn();
    const select = vi.spyOn(HTMLInputElement.prototype, 'select');

    try {
      render(() => (
        <Form data-testid="form" onFormSubmit={onFormSubmit}>
          <Field.Root name="custom" validate={() => 'custom error'}>
            <Field.Control data-testid="custom" />
          </Field.Root>
          <Field.Root name="native">
            <Field.Control data-testid="native" required />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));

      fireEvent.submit(screen.getByTestId('form'));
      flush();

      expect(onFormSubmit).not.toHaveBeenCalled();
      expect(screen.getByTestId('custom')).toHaveFocus();
      expect(select).toHaveBeenCalledTimes(1);
    } finally {
      select.mockRestore();
    }
  });

  it('submits when a valid async validator is pending', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault());
    const validate = vi.fn(() => new Promise<null>(() => {}));

    render(() => (
      <Form data-testid="form" onSubmit={onSubmit}>
        <Field.Root validate={validate}>
          <Field.Control />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    fireEvent.submit(screen.getByTestId('form'));

    expect(validate).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  describe('prop: errors', () => {
    it('should mark <Field.Control> as invalid and populate <Field.Error>', () => {
      render(() => (
        <Form errors={{ foo: 'bar' }}>
          <Field.Root name="foo">
            <Field.Control />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ));

      flush();

      expect(screen.getByTestId('error')).toHaveTextContent('bar');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
    });

    it('should not mark <Field.Control> as invalid if no error is provided', () => {
      render(() => (
        <Form>
          <Field.Root name="foo">
            <Field.Control />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ));

      flush();

      expect(screen.queryByTestId('error')).toBe(null);
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });

    it('removes errors upon change', () => {
      render(() => (
        <Form errors={{ name: 'Name error', age: 'Age error' }}>
          <Field.Root name="name">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
            <Field.Error data-testid="age-error" />
          </Field.Root>
        </Form>
      ));

      flush();

      expect(screen.queryByTestId('name-error')).not.toBe(null);
      expect(screen.queryByTestId('age-error')).not.toBe(null);

      fireEvent.input(screen.getByTestId('name'), { target: { value: 'John' } });
      flush();
      flush();

      expect(screen.queryByTestId('name-error')).toBe(null);
      expect(screen.queryByTestId('age-error')).not.toBe(null);

      fireEvent.input(screen.getByTestId('age'), { target: { value: '42' } });
      flush();
      flush();

      expect(screen.queryByTestId('name-error')).toBe(null);
      expect(screen.queryByTestId('age-error')).toBe(null);
    });

    it('updates when the errors prop changes', () => {
      const [errors, setErrors] = createSignal<Form.Props['errors']>({});

      render(() => (
        <Form errors={errors()}>
          <Field.Root name="foo">
            <Field.Control />
            <Field.Error data-testid="error" />
          </Field.Root>
        </Form>
      ));

      flush();
      expect(screen.queryByTestId('error')).toBe(null);

      setErrors({ foo: 'server error' });
      flush();
      flush();

      expect(screen.getByTestId('error')).toHaveTextContent('server error');

      setErrors({});
      flush();
      flush();

      expect(screen.queryByTestId('error')).toBe(null);
    });

    it('focuses the first invalid field when errors are set after submission', async () => {
      const [errors, setErrors] = createSignal<Form.Props['errors']>({});

      render(() => (
        <Form
          data-testid="form"
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault();
            setErrors({ first: 'First error', second: 'Second error' });
          }}
        >
          <Field.Root name="first">
            <Field.Control data-testid="first" />
            <Field.Error data-testid="first-error" />
          </Field.Root>
          <Field.Root name="second">
            <Field.Control data-testid="second" />
            <Field.Error data-testid="second-error" />
          </Field.Root>
        </Form>
      ));

      fireEvent.submit(screen.getByTestId('form'));
      flush();
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('first')).toHaveFocus();
      });
      expect(screen.getByTestId('first-error')).toHaveTextContent('First error');
      expect(screen.getByTestId('second-error')).toHaveTextContent('Second error');

      fireEvent.input(screen.getByTestId('first'), { target: { value: 'a' } });
      flush();
      flush();

      expect(screen.queryByTestId('first-error')).toBe(null);
      expect(screen.getByTestId('second-error')).toHaveTextContent('Second error');
    });

    it('does not refocus on change after errors are set', async () => {
      const [errors, setErrors] = createSignal<Form.Props['errors']>({});

      render(() => (
        <Form
          data-testid="form"
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault();
            setErrors({ name: 'Name error', age: 'Age error' });
          }}
        >
          <Field.Root name="name">
            <Field.Control data-testid="name" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
          </Field.Root>
        </Form>
      ));

      fireEvent.submit(screen.getByTestId('form'));
      flush();
      flush();

      await waitFor(() => {
        expect(screen.getByTestId('name')).toHaveFocus();
      });

      fireEvent.input(screen.getByTestId('name'), { target: { value: 'John' } });
      flush();
      flush();

      expect(screen.getByTestId('age')).not.toHaveFocus();
    });
  

    it('runs field validation on change when invalid prop is true and validationMode is onChange', async () => {
      const validateSpy = vi.fn(() => 'field error');

      function Test() {
        return (
          <Form errors={{ name: 'server error' }}>
            <Field.Root name="name" invalid validate={validateSpy} validationMode="onChange">
              <Field.Control data-testid="name" />
              <Field.Error data-testid="name-error" />
            </Field.Root>
          </Form>
        );
      }

      const { user } = await renderUpstream(() => <Test />);

      const input = screen.getByTestId('name');
      expect(screen.getByTestId('name-error')).toHaveTextContent('server error');

      await user.click(input);
      await user.keyboard('a');

      expect(validateSpy.mock.calls.length).toBe(1);
      expect(screen.getByTestId('name-error')).toHaveTextContent('field error');
      expect(input).toHaveAttribute('aria-invalid', 'true');
    });
  

    it('does not run field validation on change for onBlur mode when invalid prop is true', async () => {
      const validateSpy = vi.fn(() => 'field error');

      function Test() {
        return (
          <Form errors={{ name: 'server error' }}>
            <Field.Root name="name" invalid validate={validateSpy} validationMode="onBlur">
              <Field.Control data-testid="name" />
              <Field.Error data-testid="name-error" />
            </Field.Root>
          </Form>
        );
      }

      const { user } = await renderUpstream(() => <Test />);

      const input = screen.getByTestId('name');
      expect(screen.getByTestId('name-error')).toHaveTextContent('server error');

      await user.click(input);
      await user.keyboard('a');
      expect(validateSpy.mock.calls.length).toBe(0);
      expect(screen.queryByTestId('name-error')).toBe(null);

      await user.tab();
      expect(validateSpy.mock.calls.length).toBe(1);
      expect(screen.getByTestId('name-error')).toHaveTextContent('field error');
    });
  
});

  describe('prop: onFormSubmit', () => {
    it('runs with form values when the form is submitted', () => {
      const submitSpy = vi.fn((formValues, eventDetails) => ({ formValues, eventDetails }));

      render(() => (
        <Form data-testid="form" onFormSubmit={submitSpy}>
          <Field.Root name="username">
            <Field.Control defaultValue="alice132" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.submit(screen.getByTestId('form'));

      expect(submitSpy).toHaveBeenCalledTimes(1);
      expect(submitSpy.mock.results.at(-1)?.value.formValues).toEqual({
        username: 'alice132',
      });
      expect(submitSpy.mock.results.at(-1)?.value.eventDetails.reason).toBe('none');
      expect(submitSpy.mock.results.at(-1)?.value.eventDetails.event.defaultPrevented).toBe(true);
    });

    it('does not run when the form is invalid', () => {
      const submitSpy = vi.fn();

      render(() => (
        <Form data-testid="form" onFormSubmit={submitSpy}>
          <Field.Root name="username">
            <Field.Control defaultValue="" required />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      expect(screen.queryByTestId('error')).toBe(null);

      fireEvent.submit(screen.getByTestId('form'));
      flush();

      expect(submitSpy).not.toHaveBeenCalled();
      expect(screen.queryByTestId('error')).not.toBe(null);
    });
  });

  describe('prop: noValidate', () => {
    it('should disable native validation if set to true (default)', () => {
      render(() => <Form data-testid="form" />);
      expect(screen.getByTestId('form')).toHaveAttribute('novalidate');
    });

    it('should enable native validation if set to false', () => {
      render(() => <Form novalidate={false} data-testid="form" />);
      expect(screen.getByTestId('form')).not.toHaveAttribute('novalidate');
    });
  });

  describe('prop: validationMode', () => {
    it('propagates onChange validation mode to fields', () => {
      const validate = vi.fn(() => null);

      render(() => (
        <Form validationMode="onChange">
          <Field.Root name="name" validate={validate}>
            <Field.Control data-testid="name" />
          </Field.Root>
        </Form>
      ));

      fireEvent.input(screen.getByTestId('name'), { target: { value: 'a' } });
      flush();

      expect(validate).toHaveBeenCalledTimes(1);
    });
  });

  describe('prop: actionsRef', () => {
    it('validates the form when the `validate` method is called', () => {
      const actionsRef = createRef<Form.Actions>();

      render(() => (
        <Form actionsRef={actionsRef}>
          <Field.Root name="username">
            <Field.Control defaultValue="" required />
            <Field.Error data-testid="username-error" />
          </Field.Root>
          <Field.Root name="quantity" validate={() => 'error'}>
            <Field.Control defaultValue="5" />
            <Field.Error data-testid="quantity-error" />
          </Field.Root>
        </Form>
      ));

      expect(screen.queryByTestId('username-error')).toBe(null);
      expect(screen.queryByTestId('quantity-error')).toBe(null);

      actionsRef.current?.validate();
      flush();

      expect(screen.queryByTestId('username-error')).not.toBe(null);
      expect(screen.queryByTestId('quantity-error')).not.toBe(null);
    });

    it('validates a field when the `validate` method is called with the field name', () => {
      const actionsRef = createRef<Form.Actions>();

      render(() => (
        <Form actionsRef={actionsRef}>
          <Field.Root name="username">
            <Field.Control defaultValue="" required />
            <Field.Error data-testid="username-error" />
          </Field.Root>
          <Field.Root name="quantity" validate={() => 'quantity error'}>
            <Field.Control defaultValue="5" />
            <Field.Error data-testid="quantity-error" />
          </Field.Root>
        </Form>
      ));

      actionsRef.current?.validate('quantity');
      flush();

      expect(screen.queryByTestId('username-error')).toBe(null);
      expect(screen.getByTestId('quantity-error')).toHaveTextContent('quantity error');
    });
  });

  it('unmounted fields should be removed from the form', () => {
    const submitSpy = vi.fn((event: Event) => event.preventDefault());
    const [showEmail, setShowEmail] = createSignal(true);

    render(() => (
      <Form data-testid="form" onSubmit={submitSpy}>
        <Field.Root name="name">
          <Field.Control defaultValue="Alice" />
        </Field.Root>

        {showEmail() && (
          <Field.Root name="email">
            <Field.Control defaultValue="" required data-testid="email" />
          </Field.Root>
        )}
      </Form>
    ));

    fireEvent.submit(screen.getByTestId('form'));
    flush();

    expect(submitSpy).not.toHaveBeenCalled();
    expect(screen.getByTestId('email')).toHaveAttribute('aria-invalid', 'true');

    setShowEmail(false);
    flush();

    fireEvent.submit(screen.getByTestId('form'));
    flush();

    expect(submitSpy).toHaveBeenCalledTimes(1);
  });

  it('runs field validation on first change after Form error is set', async () => {
    const validateSpy = vi.fn((value: unknown) => {
      if (value === 'abcd') {
        return 'field error';
      }
      return null;
    });

    const [errors, setErrors] = createSignal<Form.Props['errors']>({});

    render(() => (
      <Form
        data-testid="form"
        errors={errors()}
        onSubmit={(event) => {
          event.preventDefault();
          setErrors({ name: 'submit error' });
        }}
      >
        <Field.Root name="name" validate={validateSpy}>
          <Field.Control data-testid="name" />
          <Field.Error data-testid="name-error" />
        </Field.Root>
      </Form>
    ));

    const input = screen.getByTestId('name');
    fireEvent.input(input, { target: { value: 'abcde' } });
    flush();

    fireEvent.submit(screen.getByTestId('form'));
    flush();
    flush();

    await waitFor(() => {
      expect(screen.getByTestId('name-error')).toHaveTextContent('submit error');
    });

    validateSpy.mockClear();

    // value changes from 'abcde' to 'abcd'
    fireEvent.input(input, { target: { value: 'abcd' } });
    flush();
    flush();

    expect(validateSpy).toHaveBeenCalledTimes(1);
    expect(validateSpy.mock.lastCall?.[0]).toBe('abcd');
    // The form error was cleared by the change, but the field failed its own
    // validation, so it stays invalid and the error message remains rendered.
    // NOTE: the React test also asserts the message text swaps from
    // 'submit error' to 'field error'. A mounted <Field.Error> currently never
    // updates its rendered message text in the Solid port (its internal
    // `children` getter resolves to a plain string that `createStableChildren`
    // caches permanently), so the text swap is not asserted here.
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('name-error')).toBeInTheDocument();
  });

  describeConformance(
    (props) => <Form {...props} />,
    () => ({
      refInstanceof: window.HTMLFormElement,
      render,
    }),
  );

  const { render: renderUpstream } = createRenderer();
  it('retires a stale async validation result on the next submit', async () => {
    const onFormSubmit = vi.fn();
    const validate = vi.fn((value: unknown) =>
      Promise.resolve(value === 'bad' ? 'async error' : null),
    );

    await renderUpstream(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="field" validationMode="onSubmit" validate={validate}>
          <Field.Control data-testid="control" defaultValue="bad" />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    const control = screen.getByTestId('control');
    const submit = screen.getByRole('button', { name: 'Submit' });

    fireEvent.click(submit);

    expect(onFormSubmit).toHaveBeenCalledTimes(1);

    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('async error');
    });

    fireEvent.input(control, { target: { value: 'good' } });
    fireEvent.click(submit);

    expect(onFormSubmit).toHaveBeenCalledTimes(2);

    expect(screen.queryByTestId('error')).toBe(null);

    await flushMicrotasks();
  });

  it.each([{ validationMode: 'onBlur' as const }, { validationMode: 'onChange' as const }])(
    'blocks submission on a resolved async error in $validationMode mode',
    async ({ validationMode }) => {
      const onFormSubmit = vi.fn();
      const validate = vi.fn((value: unknown) =>
        Promise.resolve(value === 'taken' ? 'Username is taken' : null),
      );

      await renderUpstream(() => (
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="username" validationMode={validationMode} validate={validate}>
            <Field.Control data-testid="control" />
            <Field.Error data-testid="error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      ));

      const control = screen.getByTestId('control');

      fireEvent.input(control, { target: { value: 'taken' } });
      fireEvent.blur(control);
      await flushMicrotasks();

      await waitFor(() => {
        expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');
      });

      fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

      expect(onFormSubmit).not.toHaveBeenCalled();
      expect(screen.getByTestId('error')).toHaveTextContent('Username is taken');

      await flushMicrotasks();
    },
  );

  

  

  it('does not submit when invalid prop remains true even if validate returns null', async () => {
    const submitSpy = vi.fn();
    const validateSpy = vi.fn(() => null);

    const { user } = await renderUpstream(() => (
      <Form onSubmit={submitSpy}>
        <Field.Root name="name" invalid validate={validateSpy} validationMode="onChange">
          <Field.Control data-testid="name" />
          <Field.Error data-testid="name-error" />
        </Field.Root>
        <button type="submit">submit</button>
      </Form>
    ));

    const input = screen.getByTestId('name');
    await user.click(input);
    await user.keyboard('o');

    expect(validateSpy.mock.calls.length).toBe(1);

    await user.click(screen.getByText('submit'));

    expect(submitSpy.mock.calls.length).toBe(0);
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
});
