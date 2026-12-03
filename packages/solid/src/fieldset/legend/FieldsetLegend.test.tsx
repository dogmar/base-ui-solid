import { captureRenderError, createRenderer, describeConformance } from '#test-utils';
import { render, screen } from '@solidjs/testing-library';
import { describe, it, expect } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import { HydratedFieldset } from '../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { Fieldset } from '../index';

describe('<Fieldset.Legend />', () => {
  const { render: renderUpstream } = createRenderer();
  it('renders a div element', () => {
    render(() => (
      <Fieldset.Root>
        <Fieldset.Legend data-testid="legend">Legend</Fieldset.Legend>
      </Fieldset.Root>
    ));

    expect(screen.getByTestId('legend').tagName).toBe('DIV');
  });

  it('should set aria-labelledby on the fieldset automatically', () => {
    render(() => (
      <Fieldset.Root>
        <Fieldset.Legend data-testid="legend">Legend</Fieldset.Legend>
      </Fieldset.Root>
    ));

    flush();
    expect(screen.getByRole('group')).toHaveAttribute(
      'aria-labelledby',
      screen.getByTestId('legend').id,
    );
  });

  it('should set aria-labelledby on the fieldset with custom id', () => {
    render(() => (
      <Fieldset.Root>
        <Fieldset.Legend id="legend-id" />
      </Fieldset.Root>
    ));

    flush();
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'legend-id');
  });

  it('reflects the disabled state', () => {
    render(() => (
      <Fieldset.Root disabled>
        <Fieldset.Legend data-testid="legend">Legend</Fieldset.Legend>
      </Fieldset.Root>
    ));

    expect(screen.getByTestId('legend')).toHaveAttribute('data-disabled');
  });

  it('updates and clears the legend association', () => {
    const [legendId, setLegendId] = createSignal('legend-a');
    const [showLegend, setShowLegend] = createSignal(true);

    render(() => (
      <Fieldset.Root>
        <Show when={showLegend()}>
          <Fieldset.Legend id={legendId()}>Legend</Fieldset.Legend>
        </Show>
      </Fieldset.Root>
    ));

    flush();
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'legend-a');

    setLegendId('legend-b');
    flush();
    expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'legend-b');

    setShowLegend(false);
    flush();
    expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
  });

  it('applies [data-disabled] when the fieldset is disabled', () => {
    render(() => (
      <Fieldset.Root disabled>
        <Fieldset.Legend data-testid="legend">Legend</Fieldset.Legend>
      </Fieldset.Root>
    ));

    expect(screen.getByTestId('legend')).toHaveAttribute('data-disabled', '');
  });

  it('throws a descriptive error when rendered outside <Fieldset.Root>', async () => {
    expect(await captureRenderError(() => <Fieldset.Legend />)).toThrow(
      'Base UI: FieldsetRootContext is missing. Fieldset parts must be placed within <Fieldset.Root>.',
    );
  });

  describeConformance(
    (props) => <Fieldset.Legend {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Fieldset.Root>{node()}</Fieldset.Root>);
      },
    }),
  );

  describe('prop: render', () => {
    it('labels the fieldset with the id of the render element', async () => {
      await renderUpstream(() => (
        <Fieldset.Root>
          <Fieldset.Legend render="div" id="custom">
            Legend
          </Fieldset.Legend>
        </Fieldset.Root>
      ));

      expect(screen.getByText('Legend')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('group')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/fieldset/legend/FieldsetLegend.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Fieldset.Root>
          <Fieldset.Legend render="div" id={undefined}>
            Legend
          </Fieldset.Legend>
        </Fieldset.Root>
      ));

      expect(screen.getByText('Legend')).not.toHaveAttribute('id');
      expect(screen.getByRole('group')).not.toHaveAttribute('aria-labelledby');
    });
  });

  const { render: hydrateFixture } = createRenderer();

  it('does not set `aria-labelledby` during SSR when legend is absent', () => {
    createHydrationContainer('HydratedFieldset-false');
    expect(screen.getByTestId('fieldset')).not.toHaveAttribute('aria-labelledby');
  });

  it('sets `aria-labelledby` after hydration without a custom legend id', async () => {
    const container = createHydrationContainer('HydratedFieldset-true');
    const fieldset = screen.getByTestId('fieldset');
    const legend = screen.getByTestId('legend');
    expect(legend.id).not.toBe('');
    expect(fieldset).not.toHaveAttribute('aria-labelledby');
    await hydrateFixture(() => <HydratedFieldset legend />, { container, hydrate: true });
    expect(screen.getByTestId('legend')).toBe(legend);
    expect(fieldset).toHaveAttribute('aria-labelledby', legend.id);
  });
});
