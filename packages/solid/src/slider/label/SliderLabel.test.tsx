import { Portal } from '@solidjs/web';
import { act, createRenderer, describeConformance } from '#test-utils';
import { expect, describe, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, within } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Slider } from '../index';
import { Field } from '../../field';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Slider.Label />', () => {
  const { render: renderUpstream } = createRenderer();
  it('focuses the registered thumb when composed within a Field', async () => {
    render(() => (
      <Field.Root>
        <Slider.Root defaultValue={50}>
          <Slider.Label data-testid="label">Volume</Slider.Label>
          <Slider.Control>
            <input aria-label="Unrelated range" type="range" />
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      </Field.Root>
    ));
    await settle();

    await userEvent.click(screen.getByTestId('label'));

    expect(screen.getByRole('slider', { name: 'Volume' })).toHaveFocus();
    expect(screen.getByRole('slider', { name: 'Unrelated range' })).not.toHaveFocus();
  });

  it('does nothing when a Field slider has no thumb to focus', async () => {
    render(() => (
      <Field.Root>
        <Slider.Root defaultValue={50}>
          <Slider.Label data-testid="label">Volume</Slider.Label>
          <Slider.Control />
        </Slider.Root>
      </Field.Root>
    ));
    await settle();

    await userEvent.click(screen.getByTestId('label'));

    expect(document.body).toHaveFocus();
  });
  it('focuses the thumb in its shadow root when the outer document has a matching ID', async () => {
    const user = userEvent.setup();
    const host = document.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);
    document.body.appendChild(host);
    const unrelatedControl = document.createElement('input');
    unrelatedControl.setAttribute('aria-label', 'Unrelated control');
    document.body.appendChild(unrelatedControl);

    try {
      const { unmount } = render(
        () => (
          <Field.Root>
            <Slider.Root defaultValue={50}>
              <Slider.Label>Volume</Slider.Label>
              <Slider.Control>
                <Slider.Thumb />
              </Slider.Control>
            </Slider.Root>
          </Field.Root>
        ),
        { container },
      );
      await settle();

      try {
        const thumb = within(container).getByRole('slider');
        expect(thumb.id).not.toBe('');
        unrelatedControl.id = thumb.id;

        await user.click(within(container).getByText('Volume'));

        expect(shadowRoot.activeElement).toBe(thumb);
        expect(unrelatedControl).not.toHaveFocus();
      } finally {
        unmount();
      }
    } finally {
      host.remove();
      unrelatedControl.remove();
    }
  });

  describeConformance(
    (props) => <Slider.Label {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Slider.Root defaultValue={50}>
            {node()}
            <Slider.Control>
              <Slider.Thumb />
            </Slider.Control>
          </Slider.Root>
        ));
      },
    }),
  );

  describe('prop: render', () => {
    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/slider/label/SliderLabel.test.tsx.
    // This label intentionally omits the component id prop. React can inspect an id on its
    // JSX render element; Solid cannot inspect a render callback. Keep this case for upstream
    // comparisons and revisit if Solid adds an explicit label-id override.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('labels the thumb with the id of the render element', async () => {
      await renderUpstream(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Label render="div" id="custom">
            Volume
          </Slider.Label>
          <Slider.Control>
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      ));

      expect(screen.getByText('Volume')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('slider')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/slider/label/SliderLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Slider.Root defaultValue={50}>
          <Slider.Label render="div" id={undefined}>
            Volume
          </Slider.Label>
          <Slider.Control>
            <Slider.Thumb />
          </Slider.Control>
        </Slider.Root>
      ));

      expect(screen.getByText('Volume')).not.toHaveAttribute('id');
      expect(screen.getByRole('slider')).not.toHaveAttribute('aria-labelledby');
    });
  });

  it('focuses a thumb in the light DOM from a label in a shadow root', async () => {
    const host = document.createElement('div');
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const container = document.createElement('div');
    shadowRoot.appendChild(container);
    document.body.appendChild(host);

    try {
      const { user, unmount } = await renderUpstream(() => (
        <Field.Root>
          <Slider.Root defaultValue={50}>
            <Portal mount={container}>
              <Slider.Label>Volume</Slider.Label>
            </Portal>
            <Slider.Control>
              <input aria-label="Unrelated range" type="range" />
              <Slider.Thumb />
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ));

      try {
        await user.click(within(container).getByText('Volume'));

        expect(screen.getAllByRole('slider')[1]).toHaveFocus();
      } finally {
        unmount();
      }
    } finally {
      host.remove();
    }
  });

  it('does not throw when the label is clicked in a detached React root', async () => {
    const container = document.createElement('div');

    const { unmount } = await renderUpstream(
      () => (
        <Field.Root>
          <Slider.Root defaultValue={50}>
            <Slider.Label>Volume</Slider.Label>
            <Slider.Control>
              <Slider.Thumb />
            </Slider.Control>
          </Slider.Root>
        </Field.Root>
      ),
      { container },
    );

    const errors: ErrorEvent[] = [];
    function handleError(event: ErrorEvent) {
      event.preventDefault();
      errors.push(event);
    }
    window.addEventListener('error', handleError);

    try {
      await act(async () => {
        within(container).getByText('Volume').click();
      });

      expect(errors).toHaveLength(0);
    } finally {
      window.removeEventListener('error', handleError);
      unmount();
    }
  });
});
