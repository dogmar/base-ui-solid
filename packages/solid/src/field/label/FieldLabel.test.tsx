import { renderWithProps, createRenderer, describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import { render, screen, within } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Field } from '../index';

describe('<Field.Label />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a label element', () => {
    render(() => (
      <Field.Root>
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    expect(screen.getByTestId('label').tagName).toBe('LABEL');
  });

  it('should set htmlFor (rendered as `for`) referencing the control automatically', () => {
    render(() => (
      <Field.Root data-testid="field">
        <Field.Control />
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    flush();
    expect(screen.getByTestId('label')).toHaveAttribute('for', screen.getByRole('textbox').id);
  });

  it('uses an explicit control id in `for`', () => {
    render(() => (
      <Field.Root>
        <Field.Control id="explicit-id" />
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    flush();
    expect(screen.getByTestId('label')).toHaveAttribute('for', 'explicit-id');
  });

  it('when nativeLabel={false}, clicking focuses the associated control', async () => {
    render(() => (
      <Field.Root>
        <Field.Control data-testid="control" />
        <Field.Label nativeLabel={false} render={(props) => <div {...props} />} data-testid="label">
          Label
        </Field.Label>
      </Field.Root>
    ));

    flush();
    const label = screen.getByTestId('label');
    const control = screen.getByTestId('control');

    expect(label).not.toHaveAttribute('for');

    await userEvent.click(label);
    flush();
    expect(control).toHaveFocus();
  });

  describe('control selection', () => {
    it('keeps the selected control id when another control unmounts', () => {
      const [second, setSecond] = createSignal(true);

      render(() => (
        <Field.Root>
          <Field.Control id="a" />
          <Show when={second()}>
            <Field.Control id="b" />
          </Show>
          <Field.Label data-testid="label">Label</Field.Label>
        </Field.Root>
      ));

      flush();
      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a');

      setSecond(false);
      flush();

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a');
    });

    it('falls over to the remaining control when the selected one unmounts', () => {
      const [first, setFirst] = createSignal(true);

      render(() => (
        <Field.Root>
          <Show when={first()}>
            <Field.Control id="a" />
          </Show>
          <Field.Control id="b" />
          <Field.Label data-testid="label">Label</Field.Label>
        </Field.Root>
      ));

      flush();
      expect(screen.getByTestId('label')).toHaveAttribute('for', 'a');

      setFirst(false);
      flush();

      expect(screen.getByTestId('label')).toHaveAttribute('for', 'b');
    });
  });

  it('reflects the disabled state from Field.Item', () => {
    render(() => (
      <Field.Root>
        <Field.Item disabled>
          <Field.Label data-testid="label">Label</Field.Label>
        </Field.Item>
      </Field.Root>
    ));

    expect(screen.getByTestId('label')).toHaveAttribute('data-disabled');
  });

  it('prevents text selection on double click', () => {
    render(() => (
      <Field.Root>
        <Field.Control />
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    const label = screen.getByTestId('label');
    const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
    label.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  describe('prop: id', () => {
    it('updates the label id and the control reference when it changes', () => {
      const [id, setId] = createSignal('first');
      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label id={id()}>Label</Field.Label>
        </Field.Root>
      ));
      flush();

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'first');

      setId('second');
      flush();

      expect(screen.getByText('Label')).toHaveAttribute('id', 'second');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'second');
    });

    it('labels the control with the new id when the id changes', async () => {
      const { setProps } = await renderWithProps(renderUpstream, TestLabel, { id: 'first' });

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'first');

      await setProps({ id: 'second' });

      expect(screen.getByText('Label')).toHaveAttribute('id', 'second');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'second');
    });
  });

  describe('shadow DOM', () => {
    it('preserves native label activation inside a shadow root', async () => {
      const user = userEvent.setup();
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);
      document.body.appendChild(host);

      try {
        const { unmount } = render(
          () => (
            <Field.Root>
              <Field.Label>Name</Field.Label>
              <Field.Control />
            </Field.Root>
          ),
          { container },
        );
        flush();

        try {
          const control = container.querySelector('input')!;

          await user.click(container.querySelector('label')!);

          expect(shadowRoot.activeElement).toBe(control);
        } finally {
          unmount();
        }
      } finally {
        host.remove();
      }
    });

    it('focuses a control in its shadow root from a non-native label', async () => {
      const user = userEvent.setup();
      const host = document.createElement('div');
      const shadowRoot = host.attachShadow({ mode: 'open' });
      const container = document.createElement('div');
      shadowRoot.appendChild(container);
      document.body.appendChild(host);

      try {
        const { unmount } = render(
          () => (
            <Field.Root>
              <Field.Label nativeLabel={false} render="div">
                Name
              </Field.Label>
              <Field.Control />
            </Field.Root>
          ),
          { container },
        );
        flush();

        try {
          const control = container.querySelector('input')!;

          await user.click(within(container).getByText('Name'));

          expect(shadowRoot.activeElement).toBe(control);
        } finally {
          unmount();
        }
      } finally {
        host.remove();
      }
    });
  });

  describe('dev warnings', () => {
    it('does not warn by default', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      render(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label>Label</Field.Label>
        </Field.Root>
      ));
      flush();

      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });

    it('errors if nativeLabel=true but the element is not a label', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      try {
        render(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel render={(props) => <div {...props} />}>
              Label
            </Field.Label>
          </Field.Root>
        ));
        flush();

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy.mock.lastCall?.[0]).toContain(
          '<Field.Label> expected a <label> element because the `nativeLabel` prop is true.',
        );
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('errors if nativeLabel=false but the element is a label', () => {
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

      try {
        render(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel={false}>Label</Field.Label>
          </Field.Root>
        ));
        flush();

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy.mock.lastCall?.[0]).toContain(
          '<Field.Label> expected a non-<label> element because the `nativeLabel` prop is false.',
        );
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('errors if nativeLabel=true but ref is not a label', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {});

      try {
        await renderUpstream(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel render="div">
              Label
            </Field.Label>
          </Field.Root>
        ));

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            'Base UI: <Field.Label> expected a <label> element because the `nativeLabel` prop is true. ' +
              'Rendering a non-<label> disables native label association, so `htmlFor` will not ' +
              'work. Use a real <label> in the `render` prop, or set `nativeLabel` to `false`.',
          ),
        );
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('errors if nativeLabel=false but ref is a label', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {});

      try {
        await renderUpstream(() => (
          <Field.Root>
            <Field.Control />
            <Field.Label nativeLabel={false}>Label</Field.Label>
          </Field.Root>
        ));

        expect(errorSpy).toHaveBeenCalledTimes(1);
        expect(errorSpy).toHaveBeenCalledWith(
          expect.stringContaining(
            'Base UI: <Field.Label> expected a non-<label> element because the `nativeLabel` prop is false. ' +
              'Rendering a <label> assumes native label behavior while Base UI treats it as ' +
              'non-native, which can cause unexpected pointer behavior. Use a non-<label> in the ' +
              '`render` prop, or set `nativeLabel` to `true`.',
          ),
        );
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('does not warn when the render function returns no element', async () => {
      const errorSpy = vi
        .spyOn(console, 'error')
        .mockName('console.error')
        .mockImplementation(() => {});

      await renderUpstream(() => (
        <Field.Root>
          <Field.Label render={() => null}>Label</Field.Label>
        </Field.Root>
      ));

      expect(errorSpy).not.toHaveBeenCalled();
      errorSpy.mockRestore();
    });
  });

  describeConformance(
    (props) => <Field.Label {...props} />,
    () => ({
      refInstanceof: window.HTMLLabelElement,
      testRenderPropWith: 'label',
      render(node) {
        return render(() => <Field.Root>{node()}</Field.Root>);
      },
    }),
  );

  it('should set htmlFor referencing the control automatically', async () => {
    await renderUpstream(() => (
      <Field.Root data-testid="field">
        <Field.Control />
        <Field.Label data-testid="label">Label</Field.Label>
      </Field.Root>
    ));

    expect(screen.getByTestId('label')).toHaveAttribute('for', screen.getByRole('textbox').id);
  });

  describe('prop: render', () => {
    it('labels the control with the id of the render element', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label render="label" id="custom">
            Label
          </Field.Label>
        </Field.Root>
      ));

      expect(screen.getByText('Label')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/field/label/FieldLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Field.Root>
          <Field.Control />
          <Field.Label render="label" id={undefined}>
            Label
          </Field.Label>
        </Field.Root>
      ));

      expect(screen.getByText('Label')).not.toHaveAttribute('id');
      expect(screen.getByRole('textbox')).not.toHaveAttribute('aria-labelledby');
    });

    it('labels the control with the id prop when the render element id goes away', async () => {
      const { setProps } = await renderWithProps(renderUpstream, TestLabel, {
        id: 'temporary',
      });

      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'temporary');

      await setProps({ id: 'fallback' });

      expect(screen.getByText('Label')).toHaveAttribute('id', 'fallback');
      expect(screen.getByRole('textbox')).toHaveAttribute('aria-labelledby', 'fallback');
    });
  });
});

function TestLabel(props: Field.Label.Props) {
  return (
    <Field.Root>
      <Field.Control />
      <Field.Label {...props}>Label</Field.Label>
    </Field.Root>
  );
}
