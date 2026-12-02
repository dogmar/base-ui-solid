import { createSignal, flush } from 'solid-js';
import { afterEach, describe, it, expect } from 'vitest';
import { Form } from '@base-ui/solid/form';
import { isJSDOM, createRenderer, describeConformance } from '#test-utils';
import { render, screen, fireEvent, waitFor } from '@solidjs/testing-library';
import { Field } from '../index';

describe('<Field.Error />', () => {
  const { render: renderUpstream } = createRenderer();
  it('should set aria-describedby on the control automatically', () => {
    render(() => (
      <Field.Root invalid>
        <Field.Control />
        <Field.Error match>Message</Field.Error>
      </Field.Root>
    ));

    flush();
    expect(screen.getByRole('textbox')).toHaveAttribute(
      'aria-describedby',
      screen.getByText('Message').id,
    );
  });

  it('does not render while the field is valid', () => {
    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Error data-testid="error">Message</Field.Error>
      </Field.Root>
    ));

    expect(screen.queryByTestId('error')).toBe(null);
  });

  it('shows the validation error once validation fails', () => {
    render(() => (
      <Field.Root validationMode="onChange" validate={() => 'custom error message'}>
        <Field.Control />
        <Field.Error data-testid="error" />
      </Field.Root>
    ));

    expect(screen.queryByTestId('error')).toBe(null);

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } });
    flush();
    flush();

    expect(screen.getByTestId('error')).toHaveTextContent('custom error message');
  });

  describe('prop: match', () => {
    it('renders unconditionally when `match` is true', () => {
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Error data-testid="error" match>
            Message
          </Field.Error>
        </Field.Root>
      ));

      expect(screen.getByTestId('error')).toHaveTextContent('Message');
    });

    it('only renders when `match` matches constraint validation', async () => {
      render(() => (
        <Field.Root validationMode="onBlur">
          <Field.Control required minlength={2} />
          <Field.Error match="valueMissing">Message</Field.Error>
        </Field.Root>
      ));

      const input = screen.getByRole('textbox') as HTMLInputElement;

      expect(screen.queryByText('Message')).toBe(null);

      // Dirty the field and clear it so `valueMissing` counts.
      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'a' } });
      fireEvent.input(input, { target: { value: '' } });
      fireEvent.blur(input);
      flush();

      expect(screen.queryByText('Message')).not.toBe(null);

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'a' } });
      flush();

      // Unmounting waits for the (absent) exit animation to complete, which
      // resolves on a later microtask in jsdom.
      await waitFor(() => {
        expect(screen.queryByText('Message')).toBe(null);
      });
    });

    it('shows custom errors with match="customError"', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={() => 'error'}>
          <Field.Control />
          <Field.Error match="customError">Message</Field.Error>
        </Field.Root>
      ));

      expect(screen.queryByText('Message')).toBe(null);

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } });
      flush();

      expect(screen.queryByText('Message')).not.toBe(null);
    });

    it('does not render for a non-matching validity key', () => {
      render(() => (
        <Field.Root validationMode="onChange" validate={() => 'error'}>
          <Field.Control />
          <Field.Error match="typeMismatch">Message</Field.Error>
        </Field.Root>
      ));

      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } });
      flush();

      expect(screen.queryByText('Message')).toBe(null);
    });

    it('does not register an empty error id', async () => {
      await renderUpstream(() => (
        <Field.Root invalid>
          <Field.Control aria-describedby="external-description" />
          <Field.Error id="">Message</Field.Error>
        </Field.Root>
      ));

      expect(screen.getByRole('textbox')).toHaveAttribute(
        'aria-describedby',
        'external-description',
      );
    });

    it('always renders the error message when `match` is true', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Control required />
          <Field.Error match>Message</Field.Error>
        </Field.Root>
      ));

      expect(screen.queryByText('Message')).not.toBe(null);
    });

    it('should only render when `match` matches constraint validation', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root>
            <Field.Control required minlength={2} />
            <Field.Error match="valueMissing">Message</Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      expect(screen.queryByText('Message')).toBe(null);

      fireEvent.click(screen.getByText('submit'));
      expect(screen.queryByText('Message')).not.toBe(null);

      const input = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'a' } });
      expect(screen.queryByText('Message')).toBe(null);

      fireEvent.input(input, { target: { value: '' } });
      expect(screen.queryByText('Message')).not.toBe(null);
    });

    it('should show custom errors', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root validate={() => 'error'}>
            <Field.Control />
            <Field.Error match="customError">Message</Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      const input = screen.getByRole<HTMLInputElement>('textbox');

      fireEvent.focus(input);
      fireEvent.input(input, { target: { value: 'a' } });
      fireEvent.blur(input);
      expect(screen.queryByText('Message')).toBe(null);

      fireEvent.click(screen.getByText('submit'));
      expect(screen.queryByText('Message')).not.toBe(null);
    });

    it('uses `match={false}` as the default slot for Form errors', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: 'Username is reserved' }}>
          <Field.Root name="username">
            <Field.Control defaultValue="admin" required minlength={8} pattern="[a-z]+" />
            <Field.Error match="valueMissing">Username is required.</Field.Error>
            <Field.Error match="tooShort">Username must be at least 8 characters.</Field.Error>
            <Field.Error match="patternMismatch">
              Username can only include lowercase letters.
            </Field.Error>
            <Field.Error data-testid="default-error" match={false} />
          </Field.Root>
        </Form>
      ));

      expect(screen.queryByText('Username is required.')).toBe(null);
      expect(screen.queryByText('Username must be at least 8 characters.')).toBe(null);
      expect(screen.queryByText('Username can only include lowercase letters.')).toBe(null);
      expect(screen.getByTestId('default-error')).toHaveTextContent('Username is reserved');
    });

    it('uses an omitted `match` as the default slot for Form errors', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: 'Username is reserved' }}>
          <Field.Root name="username">
            <Field.Control defaultValue="admin" required minlength={8} pattern="[a-z]+" />
            <Field.Error match="valueMissing">Username is required.</Field.Error>
            <Field.Error match="tooShort">Username must be at least 8 characters.</Field.Error>
            <Field.Error match="patternMismatch">
              Username can only include lowercase letters.
            </Field.Error>
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      expect(screen.queryByText('Username is required.')).toBe(null);
      expect(screen.queryByText('Username must be at least 8 characters.')).toBe(null);
      expect(screen.queryByText('Username can only include lowercase letters.')).toBe(null);
      expect(screen.getByTestId('default-error')).toHaveTextContent('Username is reserved');
    });

    it('uses the Field.Control name fallback for Form errors', async () => {
      await renderUpstream(() => (
        <Form errors={{ email: 'Email is already taken' }}>
          <Field.Root>
            <Field.Control name="email" />
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      const control = screen.getByRole('textbox');

      expect(control).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByTestId('default-error')).toHaveTextContent('Email is already taken');

      fireEvent.input(control, { target: { value: 'next@example.com' } });

      expect(control).not.toHaveAttribute('aria-invalid');
      expect(screen.queryByTestId('default-error')).toBe(null);
    });

    it('ignores inherited Form error properties', async () => {
      await renderUpstream(() => (
        <Form errors={{}}>
          <Field.Root name="constructor">
            <Field.Control />
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
      expect(screen.queryByTestId('default-error')).toBe(null);
    });

    it('renders Form error arrays as a list', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: ['Username is reserved', 'Username is too short'] }}>
          <Field.Root name="username">
            <Field.Control defaultValue="admin" />
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      const list = screen.getByTestId('default-error').querySelector('ul');
      expect(list).not.toBe(null);
      expect(list?.querySelectorAll('li')).toHaveLength(2);
      expect(screen.getByText('Username is reserved')).not.toBe(null);
      expect(screen.getByText('Username is too short')).not.toBe(null);
    });

    it('renders single-item Form error arrays as text', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: ['Username is reserved'] }}>
          <Field.Root name="username">
            <Field.Control defaultValue="admin" />
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      expect(screen.getByTestId('default-error').querySelector('ul')).toBe(null);
      expect(screen.getByTestId('default-error')).toHaveTextContent('Username is reserved');
    });

    it('renders client validation error arrays as a list', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root validate={() => ['First error', 'Second error']}>
            <Field.Control />
            <Field.Error data-testid="default-error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.click(screen.getByText('submit'));

      const list = screen.getByTestId('default-error').querySelector('ul');
      expect(list).not.toBe(null);
      expect(list?.querySelectorAll('li')).toHaveLength(2);
      expect(screen.getByText('First error')).not.toBe(null);
      expect(screen.getByText('Second error')).not.toBe(null);
    });

    it('ignores empty Form error arrays', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: [] }}>
          <Field.Root name="username">
            <Field.Control defaultValue="admin" />
            <Field.Error data-testid="default-error" />
          </Field.Root>
        </Form>
      ));

      expect(screen.queryByTestId('default-error')).toBe(null);
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-invalid');
    });

    it('uses `match={false}` as the default slot for client validation errors', async () => {
      await renderUpstream(() => (
        <Form>
          <Field.Root>
            <Field.Control required />
            <Field.Error data-testid="default-error" match={false} />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      expect(screen.queryByTestId('default-error')).toBe(null);

      fireEvent.click(screen.getByText('submit'));

      expect(screen.getByTestId('default-error')).not.toBe(null);
    });

    it('uses the client validation path for specific matches when Form errors are present', async () => {
      await renderUpstream(() => (
        <Form errors={{ username: 'Username is reserved' }}>
          <Field.Root name="username" validate={() => 'Client validation error'}>
            <Field.Control />
            <Field.Error data-testid="custom-error" match="customError" />
            <Field.Error data-testid="default-error" />
          </Field.Root>
          <button type="submit">submit</button>
        </Form>
      ));

      fireEvent.click(screen.getByText('submit'));

      expect(screen.getByTestId('custom-error')).toHaveTextContent('Client validation error');
      expect(screen.getByTestId('custom-error')).not.toHaveTextContent('Username is reserved');
      expect(screen.getByTestId('default-error')).toHaveTextContent('Username is reserved');
    });
  });

  it('does not render when the field is disabled', () => {
    render(() => (
      <Field.Root disabled validationMode="onChange" validate={() => 'error'}>
        <Field.Control />
        <Field.Error data-testid="error">Message</Field.Error>
      </Field.Root>
    ));

    expect(screen.queryByTestId('error')).toBe(null);
  });

  it('renders multiple validation errors as a list', () => {
    render(() => (
      <Field.Root validationMode="onChange" validate={() => ['first error', 'second error']}>
        <Field.Control />
        <Field.Error data-testid="error" />
      </Field.Root>
    ));

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } });
    flush();

    const error = screen.getByTestId('error');
    const list = error.querySelector('ul');
    expect(list).not.toBe(null);
    expect(list?.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByText('first error')).not.toBe(null);
    expect(screen.getByText('second error')).not.toBe(null);
  });

  it('renders a single validation error as text', () => {
    render(() => (
      <Field.Root validationMode="onChange" validate={() => ['only error']}>
        <Field.Control />
        <Field.Error data-testid="error" />
      </Field.Root>
    ));

    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'a' } });
    flush();

    const error = screen.getByTestId('error');
    expect(error.querySelector('ul')).toBe(null);
    expect(error).toHaveTextContent('only error');
  });

  it('renders custom children instead of the error message', () => {
    render(() => (
      <Field.Root invalid>
        <Field.Error data-testid="error" match>
          Custom children
        </Field.Error>
      </Field.Root>
    ));

    expect(screen.getByTestId('error')).toHaveTextContent('Custom children');
  });

  it('removes the error and its aria-describedby link when the field becomes valid again', async () => {
    render(() => (
      <Field.Root
        validationMode="onChange"
        validate={(value) => (value === 'bad' ? 'error' : null)}
      >
        <Field.Control />
        <Field.Error data-testid="error" />
      </Field.Root>
    ));

    const input = screen.getByRole('textbox');

    fireEvent.input(input, { target: { value: 'bad' } });
    flush();
    expect(screen.getByTestId('error')).toHaveTextContent('error');
    await waitFor(() => {
      expect(input).toHaveAttribute('aria-describedby', screen.getByTestId('error').id);
    });

    fireEvent.input(input, { target: { value: 'good' } });
    flush();
    await waitFor(() => {
      expect(screen.queryByTestId('error')).toBe(null);
    });
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('updates the displayed message while the error stays mounted', async () => {
    render(() => (
      <Field.Root
        validationMode="onChange"
        validate={(value) => (value === 'a' ? 'error A' : 'error B')}
      >
        <Field.Control />
        <Field.Error data-testid="error" />
      </Field.Root>
    ));

    const input = screen.getByRole('textbox');

    fireEvent.input(input, { target: { value: 'a' } });
    flush();
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('error A');
    });

    fireEvent.input(input, { target: { value: 'b' } });
    flush();
    await waitFor(() => {
      expect(screen.getByTestId('error')).toHaveTextContent('error B');
    });
  });

  describeConformance(
    (props) => <Field.Error match {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Field.Root invalid>{node()}</Field.Root>);
      },
    }),
  );

  describe('prop: render', () => {
    it('describes the control with the id of the render element', async () => {
      await renderUpstream(() => (
        <Field.Root invalid>
          <Field.Control />
          <Field.Error match render="div" id="custom">
            Message
          </Field.Error>
        </Field.Root>
      ));

      expect(screen.getByText('Message')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-describedby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/field/error/FieldError.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Field.Root invalid>
          <Field.Control />
          <Field.Error match render="div" id={undefined}>
            Message
          </Field.Error>
        </Field.Root>
      ));

      expect(screen.getByText('Message')).not.toHaveAttribute('id');
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-describedby');
    });

    // A React Server Component can supply a react.lazy element as the render prop.
    it.todo('does not unwrap a pending lazy render element while hidden');
  });

  it('should show error messages by default', async () => {
    await renderUpstream(() => (
      <Form>
        <Field.Root>
          <Field.Control required />
          <Field.Error>Message</Field.Error>
        </Field.Root>
        <button type="submit">submit</button>
      </Form>
    ));

    expect(screen.queryByText('Message')).toBe(null);

    const input = screen.getByRole<HTMLInputElement>('textbox');

    fireEvent.focus(input);
    fireEvent.input(input, { target: { value: 'a' } });
    fireEvent.input(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(screen.queryByText('Message')).toBe(null);

    fireEvent.click(screen.getByText('submit'));
    expect(screen.queryByText('Message')).not.toBe(null);
  });

  describe.skipIf(isJSDOM)('animations', () => {
    afterEach(() => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = true;
    });

    it('triggers enter animation via data-starting-style when mounting', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      let transitionFinished = false;
      function notifyTransitionFinished() {
        transitionFinished = true;
      }

      const style = `
        .animation-test-error {
          transition: opacity 1ms;
        }

        .animation-test-error[data-starting-style],
        .animation-test-error[data-ending-style] {
          opacity: 0;
        }
      `;

      function Test() {
        const [showError, setShowError] = createSignal(false, { ownedWrite: true });

        function handleShowError() {
          setShowError(true);
        }

        return (
          <div>
            {}
            <style>{style}</style>
            <button onClick={handleShowError}>Show</button>
            <Field.Root>
              <Field.Control required />
              <Field.Error
                className="animation-test-error"
                data-testid="error"
                match={showError()}
                onTransitionEnd={notifyTransitionFinished}
              >
                Message
              </Field.Error>
            </Field.Root>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);
      expect(screen.queryByTestId('error')).toBe(null);

      await user.click(screen.getByText('Show'));

      await waitFor(() => {
        expect(transitionFinished).toBe(true);
      });

      expect(screen.getByTestId('error')).not.toBe(null);
    });

    it('applies data-ending-style before unmount', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-error[data-ending-style] {
          animation: test-anim 1ms;
        }
      `;

      function Test() {
        const [showError, setShowError] = createSignal(true, { ownedWrite: true });

        function handleHideError() {
          setShowError(false);
        }

        return (
          <div>
            {}
            <style>{style}</style>
            <button onClick={handleHideError}>Hide</button>
            <Field.Root>
              <Field.Control required />
              <Field.Error className="animation-test-error" data-testid="error" match={showError()}>
                Message
              </Field.Error>
            </Field.Root>
          </div>
        );
      }

      await renderUpstream(() => <Test />);
      expect(screen.getByTestId('error')).not.toBe(null);

      // `user.click` can yield a frame, which is long enough for the 1ms animation to finish.
      fireEvent.click(screen.getByText('Hide'));

      expect(screen.getByTestId('error')).toHaveAttribute('data-ending-style');

      await waitFor(() => {
        expect(screen.queryByTestId('error')).toBe(null);
      });
    });
  });
});
