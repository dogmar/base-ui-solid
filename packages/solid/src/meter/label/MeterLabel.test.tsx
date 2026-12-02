import { captureRenderError, createRenderer, describeConformance } from '#test-utils';
import { describe, it, expect } from 'vitest';
import { Show, createSignal, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Meter } from '..';

describe('<Meter.Label />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a span with role="presentation"', () => {
    render(() => (
      <Meter.Root value={50}>
        <Meter.Label data-testid="label">Battery level</Meter.Label>
      </Meter.Root>
    ));
    const label = screen.getByTestId('label');
    expect(label.tagName).toBe('SPAN');
    expect(label).toHaveAttribute('role', 'presentation');
  });

  it('updates and clears the meter label association', () => {
    const [labelId, setLabelId] = createSignal('label-a');
    const [showLabel, setShowLabel] = createSignal(true);

    render(() => (
      <Meter.Root value={50}>
        <Show when={showLabel()}>
          <Meter.Label id={labelId()}>Battery level</Meter.Label>
        </Show>
      </Meter.Root>
    ));

    const meter = screen.getByRole('meter');
    expect(meter).toHaveAttribute('aria-labelledby', 'label-a');

    setLabelId('label-b');
    flush();
    expect(meter).toHaveAttribute('aria-labelledby', 'label-b');

    setShowLabel(false);
    flush();
    expect(meter).not.toHaveAttribute('aria-labelledby');
  });

  it('throws a descriptive error when rendered outside <Meter.Root>', async () => {
    expect(await captureRenderError(() => <Meter.Label />)).toThrow(
      'Base UI: MeterRootContext is missing. Meter parts must be placed within <Meter.Root>.',
    );
  });

  describeConformance(
    (props) => <Meter.Label {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Meter.Root value={50}>{node()}</Meter.Root>);
      },
      refInstanceof: window.HTMLSpanElement,
    }),
  );

  describe('prop: render', () => {
    it('labels the meter with the id of the render element', async () => {
      await renderUpstream(() => (
        <Meter.Root value={30}>
          <Meter.Label render="span" id="custom">
            Battery
          </Meter.Label>
        </Meter.Root>
      ));

      expect(screen.getByText('Battery')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('meter')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/meter/label/MeterLabel.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Meter.Root value={30}>
          <Meter.Label render="span" id={undefined}>
            Battery
          </Meter.Label>
        </Meter.Root>
      ));

      expect(screen.getByText('Battery')).not.toHaveAttribute('id');
      expect(screen.getByRole('meter')).not.toHaveAttribute('aria-labelledby');
    });
  });
});
