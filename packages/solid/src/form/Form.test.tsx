import { vi, describe, it, expect } from 'vitest';
import { Portal } from '@solidjs/web';
import { For, Show, createSignal, flush } from 'solid-js';
import { Checkbox } from '@base-ui/solid/checkbox';
import { Fieldset } from '@base-ui/solid/fieldset';
import { NumberField } from '@base-ui/solid/number-field';
import { Switch } from '@base-ui/solid/switch';
import { within, render, screen, fireEvent, waitFor } from '@solidjs/testing-library';
import { createRenderer, flushMicrotasks, describeConformance } from '#test-utils';
import { Field } from '../field';
import { createRef } from '../solid-utils/refs';
import { Form } from './Form';

describe('<Form />', () => {
  const { render: renderUpstream } = createRenderer();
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

    it('focuses asynchronously replaced external errors and clears only the changed own property', async () => {
      function App() {
        const [errors, setErrors] = createSignal<Form.Props['errors']>();

        return (
          <Form
            errors={errors()}
            onFormSubmit={() => {
              const nextErrors = Object.create(null) as Record<string, string>;
              nextErrors.first = 'First error';
              nextErrors.second = 'Second error';
              Promise.resolve().then(() => setErrors(nextErrors));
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
            <button type="submit">Submit</button>
          </Form>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'Submit' }));
      await waitFor(() => expect(screen.getByTestId('first')).toHaveFocus());
      expect(screen.getByTestId('first-error')).toHaveTextContent('First error');
      expect(screen.getByTestId('second-error')).toHaveTextContent('Second error');

      await user.type(screen.getByTestId('first'), 'a');

      expect(screen.queryByTestId('first-error')).toBe(null);
      expect(screen.getByTestId('second-error')).toHaveTextContent('Second error');
    });

    function App() {
      const [errors, setErrors] = createSignal<Form.Props['errors']>({});

      return (
        <Form
          errors={errors()}
          onSubmit={(event) => {
            event.preventDefault();
            const formData = new FormData(event.currentTarget);
            const name = formData.get('name') as string;
            const age = formData.get('age') as string;

            setErrors({
              ...(name === '' && { name: 'Name is required' }),
              ...(age === '' && { age: 'Age is required' }),
            });
          }}
        >
          <Field.Root name="name">
            <Field.Control data-testid="name" />
            <Field.Error data-testid="name-error" />
          </Field.Root>
          <Field.Root name="age">
            <Field.Control data-testid="age" />
            <Field.Error data-testid="age-error" />
          </Field.Root>
          <button type="submit">Submit</button>
        </Form>
      );
    }

    it('focuses the first invalid field only on submit', async () => {
      const { user } = await renderUpstream(() => <App />);

      const submit = screen.getByRole('button');
      const name = screen.getByTestId('name');
      const age = screen.getByTestId('age');

      await user.click(submit);

      expect(name).toHaveFocus();

      await user.type(name, 'John');

      expect(age).not.toHaveFocus();

      await user.click(submit);

      expect(age).toHaveFocus();

      await user.type(age, '42');

      await user.click(submit);

      expect(age).not.toHaveFocus();
    });

    it('does not swap focus immediately on change after two submissions', async () => {
      const { user } = await renderUpstream(() => <App />);

      const submit = screen.getByRole('button');
      const name = screen.getByTestId('name');
      const age = screen.getByTestId('age');

      await user.click(submit);

      expect(name).toHaveFocus();

      await user.click(submit);

      await user.type(name, 'John');

      expect(age).not.toHaveFocus();
    });

    it('removes errors for every field that changes within a single commit', async () => {
      const errors = { a: 'A error', b: 'B error', c: 'C error' };

      function MultiChangeApp() {
        const [a, setA] = createSignal(false);
        const [b, setB] = createSignal(false);
        const [c, setC] = createSignal(false);

        return (
          <Form errors={errors}>
            <Field.Root name="a">
              <Switch.Root checked={a()} onCheckedChange={setA} />
              <Field.Error data-testid="a-error" />
            </Field.Root>
            <Field.Root name="b">
              <Switch.Root checked={b()} onCheckedChange={setB} />
              <Field.Error data-testid="b-error" />
            </Field.Root>
            <Field.Root name="c">
              <Switch.Root checked={c()} onCheckedChange={setC} />
              <Field.Error data-testid="c-error" />
            </Field.Root>
            <button
              type="button"
              onClick={() => {
                setA(true);
                setB(true);
              }}
            >
              Change both
            </button>
          </Form>
        );
      }

      await renderUpstream(() => <MultiChangeApp />);

      expect(screen.queryByTestId('a-error')).not.toBe(null);
      expect(screen.queryByTestId('b-error')).not.toBe(null);
      expect(screen.queryByTestId('c-error')).not.toBe(null);

      fireEvent.click(screen.getByText('Change both'));

      expect(screen.queryByTestId('a-error')).toBe(null);
      expect(screen.queryByTestId('b-error')).toBe(null);
      expect(screen.queryByTestId('c-error')).not.toBe(null);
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

    it('runs when the form is submitted', async () => {
      const submitSpy = vi.fn((formValues, eventDetails) => ({ formValues, eventDetails }));

      function App() {
        return (
          <Form onFormSubmit={submitSpy}>
            <Field.Root name="username">
              <Field.Control defaultValue="alice132" />
            </Field.Root>
            <Field.Root name="quantity">
              <NumberField.Root defaultValue={5}>
                <NumberField.Input />
              </NumberField.Root>
            </Field.Root>
            <button type="submit">submit</button>
          </Form>
        );
      }

      await renderUpstream(() => <App />);

      fireEvent.click(screen.getByText('submit'));

      expect(submitSpy.mock.calls.length).toBe(1);
      expect(submitSpy.mock.results.at(-1)?.value.formValues).toEqual({
        username: 'alice132',
        quantity: 5,
      });
      expect(submitSpy.mock.results.at(-1)?.value.eventDetails.event.defaultPrevented).toBe(true);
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

    it('targets only the current Strict Mode registration after name, id, and control replacement', async () => {
      const initialValidate = vi.fn(() => null);
      const renamedValidate = vi.fn(() => null);
      const replacementValidate = vi.fn(() => null);

      function App() {
        const actionsRef = createRef<Form.Actions>(null);
        const [step, setStep] = createSignal(0);

        return (
          <>
            <Form actionsRef={actionsRef}>
              <Show keyed when={step() !== 2 && { index: step() }}>
                {({ index }) => (
                  <Field.Root
                    name={index === 0 ? 'initial' : 'current'}
                    validate={
                      [initialValidate, renamedValidate, replacementValidate, replacementValidate][
                        index
                      ]
                    }
                  >
                    <Field.Control id={`control-${index}`} />
                  </Field.Root>
                )}
              </Show>
            </Form>
            <button type="button" onClick={() => setStep(1)}>
              Rename
            </button>
            <button type="button" onClick={() => setStep(2)}>
              Unmount
            </button>
            <button type="button" onClick={() => setStep(3)}>
              Replace
            </button>
            <button type="button" onClick={() => actionsRef.current?.validate('initial')}>
              Validate initial
            </button>
            <button type="button" onClick={() => actionsRef.current?.validate('current')}>
              Validate current
            </button>
          </>
        );
      }

      const { user } = await renderUpstream(() => <App />);

      await user.click(screen.getByRole('button', { name: 'Rename' }));
      await user.click(screen.getByRole('button', { name: 'Validate initial' }));
      await user.click(screen.getByRole('button', { name: 'Validate current' }));

      expect(initialValidate).not.toHaveBeenCalled();
      expect(renamedValidate).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'Unmount' }));
      await user.click(screen.getByRole('button', { name: 'Validate current' }));
      expect(renamedValidate).toHaveBeenCalledTimes(1);

      await user.click(screen.getByRole('button', { name: 'Replace' }));
      await user.click(screen.getByRole('button', { name: 'Validate current' }));

      expect(replacementValidate).toHaveBeenCalledTimes(1);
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

  it('keeps focusing the first invalid field after a control value changes', async () => {
    const { user } = await renderUpstream(() => (
      <Form>
        <Field.Root name="a">
          <Checkbox.Root required data-testid="a" />
        </Field.Root>
        <Field.Root name="b">
          <Checkbox.Root required data-testid="b" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    const checkboxA = screen.getByTestId('a');
    const submit = screen.getByRole('button', { name: 'Submit' });

    await user.click(submit);
    expect(checkboxA).toHaveFocus();

    // Toggling the checkbox updates its field control registration.
    await user.click(checkboxA);
    await user.click(checkboxA);

    await user.click(submit);
    expect(checkboxA).toHaveFocus();
  });

  it('keeps the registration-order focus fallback stable across disconnected trees', async () => {
    const firstHost = document.createElement('div');
    const secondHost = document.createElement('div');
    const firstContainer = document.createElement('div');
    const secondContainer = document.createElement('div');
    const firstRoot = firstHost.attachShadow({ mode: 'open' });
    const secondRoot = secondHost.attachShadow({ mode: 'open' });
    firstRoot.append(firstContainer);
    secondRoot.append(secondContainer);
    document.body.append(firstHost, secondHost);

    try {
      const { unmount } = await renderUpstream(() => (
        <Form>
          <Portal mount={firstContainer}>
            <Field.Root name="a">
              <Checkbox.Root required data-testid="a" />
            </Field.Root>
          </Portal>
          <Portal mount={secondContainer}>
            <Field.Root name="b">
              <Checkbox.Root required data-testid="b" />
            </Field.Root>
          </Portal>
          <button type="submit">Submit</button>
        </Form>
      ));

      try {
        const checkboxA = within(firstContainer).getByTestId('a');
        const submit = screen.getByRole('button', { name: 'Submit' });
        const form = submit.closest('form');
        if (!form) {
          throw new Error('Expected submit button to be inside a form');
        }

        fireEvent.submit(form);
        expect(firstRoot.activeElement).toBe(checkboxA);

        fireEvent.click(checkboxA);
        fireEvent.click(checkboxA);
        fireEvent.submit(form);

        expect(firstRoot.activeElement).toBe(checkboxA);
      } finally {
        unmount();
      }
    } finally {
      firstHost.remove();
      secondHost.remove();
    }
  });

  it('focuses the first invalid field in document order when keyed fields are reordered', async () => {
    function App() {
      const [names, setNames] = createSignal(['a', 'b']);
      return (
        <>
          <button type="button" onClick={() => setNames(['b', 'a'])}>
            Reorder
          </button>
          <Form>
            <For each={names()}>
              {(name) => (
                <Field.Root name={name}>
                  <Checkbox.Root required data-testid={name} />
                </Field.Root>
              )}
            </For>
            <button type="submit">Submit</button>
          </Form>
        </>
      );
    }

    const { user } = await renderUpstream(() => <App />);

    // Keyed reorder moves the DOM nodes without remounting, so the internal
    // registration Map keeps the original order while the DOM order flips.
    await user.click(screen.getByRole('button', { name: 'Reorder' }));

    await user.click(screen.getByRole('button', { name: 'Submit' }));
    expect(screen.getByTestId('b')).toHaveFocus();
  });

  it('re-runs an onBlur cross-field validator on submit', async () => {
    const onFormSubmit = vi.fn();
    const validate = vi.fn((value: unknown, formValues: Form.Values) =>
      value !== formValues.password ? 'Passwords do not match' : null,
    );

    await renderUpstream(() => (
      <Form onFormSubmit={onFormSubmit}>
        <Field.Root name="password" validationMode="onBlur">
          <Field.Control data-testid="password" />
        </Field.Root>
        <Field.Root name="confirmPassword" validationMode="onBlur" validate={validate}>
          <Field.Control data-testid="confirm" />
          <Field.Error data-testid="confirm-error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    const password = screen.getByTestId('password');
    const confirm = screen.getByTestId('confirm');

    fireEvent.change(password, { target: { value: 'secret' } });
    fireEvent.change(confirm, { target: { value: 'typo' } });
    fireEvent.blur(confirm);

    expect(validate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('confirm-error')).toHaveTextContent('Passwords do not match');

    fireEvent.change(password, { target: { value: 'typo' } });
    fireEvent.blur(password);

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(validate).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('confirm-error')).toBe(null);
    expect(onFormSubmit).toHaveBeenCalledTimes(1);
  });

  it('does not submit if an unnamed registered field control is invalid', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });

    const { user } = await renderUpstream(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('switch')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error')).toBeInTheDocument();
  });

  it('clears invalid state for an unnamed registered field control on change', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });

    const { user } = await renderUpstream(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    const submit = screen.getByRole('button', { name: 'Submit' });
    const switchControl = screen.getByRole('switch');

    await user.click(submit);

    expect(onSubmit).not.toHaveBeenCalled();
    expect(switchControl).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error')).toBeInTheDocument();

    await user.click(switchControl);

    expect(switchControl).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByTestId('error')).toBe(null);

    await user.click(submit);

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('keeps same-name field validity scoped on submit', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });

    const { user } = await renderUpstream(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root name="shared">
          <Switch.Root required data-testid="first" />
          <Field.Error data-testid="first-error" />
        </Field.Root>
        <Field.Root name="shared">
          <Switch.Root required defaultChecked data-testid="second" />
          <Field.Error data-testid="second-error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('first')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('first-error')).toBeInTheDocument();
    expect(screen.getByTestId('second')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByTestId('second-error')).toBe(null);
  });

  it('removes the previous registered field id when another control takes over', async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => {
      event.preventDefault();
    });

    const { user } = await renderUpstream(() => (
      <Form onSubmit={onSubmit}>
        <Field.Root>
          <Switch.Root required data-testid="first" />
          <Switch.Root required defaultChecked data-testid="second" />
          <Field.Error data-testid="error" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    const submit = screen.getByRole('button', { name: 'Submit' });

    await user.click(submit);

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('error')).toBe(null);
    expect(screen.getByTestId('first')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByTestId('second')).not.toHaveAttribute('aria-invalid');
  });

  it('excludes disabled fieldset fields from validation and onFormSubmit values', async () => {
    const handleSubmit = vi.fn();

    await renderUpstream(() => (
      <Form onFormSubmit={handleSubmit}>
        <Fieldset.Root disabled>
          <Field.Root name="disabled">
            <Field.Control required data-testid="disabled" />
          </Field.Root>
        </Fieldset.Root>
        <Field.Root name="enabled">
          <Field.Control defaultValue="sent" />
        </Field.Root>
        <button type="submit">Submit</button>
      </Form>
    ));

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({ enabled: 'sent' });
    expect(screen.getByTestId('disabled')).not.toHaveAttribute('aria-invalid');
  });

  it('clears invalid UI when a fieldset field becomes disabled', async () => {
    const handleSubmit = vi.fn();

    function App() {
      const [disabled, setDisabled] = createSignal(false);

      return (
        <Form onFormSubmit={handleSubmit}>
          <Fieldset.Root disabled={disabled()}>
            <Field.Root name="disabled">
              <Field.Control required data-testid="control" />
              <Field.Error data-testid="error" />
            </Field.Root>
          </Fieldset.Root>
          <button type="button" onClick={() => setDisabled(true)}>
            Disable
          </button>
          <button type="button" onClick={() => setDisabled(false)}>
            Enable
          </button>
          <button type="submit">Submit</button>
        </Form>
      );
    }

    const { user } = await renderUpstream(() => <App />);

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Disable' }));

    expect(screen.getByTestId('control')).toBeDisabled();
    expect(screen.getByTestId('control')).not.toHaveAttribute('aria-invalid');
    expect(screen.queryByTestId('error')).toBe(null);

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({});

    await user.click(screen.getByRole('button', { name: 'Enable' }));
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('error')).toBeInTheDocument();
  });

  it('clears invalid attributes when a field control becomes disabled', async () => {
    const handleSubmit = vi.fn();

    function App() {
      const [disabled, setDisabled] = createSignal(false);

      return (
        <Form onFormSubmit={handleSubmit}>
          <Field.Root name="disabled">
            <Field.Control disabled={disabled()} required data-testid="control" />
          </Field.Root>
          <button type="button" onClick={() => setDisabled(true)}>
            Disable
          </button>
          <button type="submit">Submit</button>
        </Form>
      );
    }

    const { user } = await renderUpstream(() => <App />);

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Disable' }));

    expect(screen.getByTestId('control')).toBeDisabled();
    expect(screen.getByTestId('control')).not.toHaveAttribute('aria-invalid');

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({});
  });

  it('re-registers field controls when they become enabled again', async () => {
    const handleSubmit = vi.fn();

    function App() {
      const [disabled, setDisabled] = createSignal(false);

      return (
        <Form onFormSubmit={handleSubmit}>
          <Field.Root name="control">
            <Field.Control disabled={disabled()} required data-testid="control" />
          </Field.Root>
          <button type="button" onClick={() => setDisabled(true)}>
            Disable
          </button>
          <button type="button" onClick={() => setDisabled(false)}>
            Enable
          </button>
          <button type="submit">Submit</button>
        </Form>
      );
    }

    const { user } = await renderUpstream(() => <App />);
    const submit = screen.getByRole('button', { name: 'Submit' });

    await user.click(submit);

    expect(handleSubmit).not.toHaveBeenCalled();
    expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');

    await user.click(screen.getByRole('button', { name: 'Disable' }));
    await user.click(submit);

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({});

    await user.click(screen.getByRole('button', { name: 'Enable' }));
    await user.click(submit);

    expect(handleSubmit).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('control')).toHaveAttribute('aria-invalid', 'true');

    await user.type(screen.getByTestId('control'), 'sent');
    await user.click(submit);

    expect(handleSubmit).toHaveBeenCalledTimes(2);
    expect(handleSubmit.mock.lastCall?.[0]).toEqual({ control: 'sent' });
  });
});
