import { createRenderer, mockRuntimeLocale, describeConformance } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import { HydratedSlider } from '../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { Slider } from '../index';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Slider.Value />', () => {
  it('renders a single value', async () => {
    render(() => (
      <Slider.Root defaultValue={40}>
        <Slider.Value data-testid="output" />
      </Slider.Root>
    ));
    await settle();

    const sliderValue = screen.getByTestId('output');

    expect(sliderValue).toHaveTextContent('40');
  });

  it('renders a range', async () => {
    render(() => (
      <Slider.Root defaultValue={[40, 65]}>
        <Slider.Value data-testid="output" />
      </Slider.Root>
    ));
    await settle();

    const sliderValue = screen.getByTestId('output');

    expect(sliderValue).toHaveTextContent('40 – 65');
  });

  it('associates the output with every thumb input', async () => {
    render(() => (
      <Slider.Root defaultValue={[40, 65]}>
        <Slider.Value data-testid="output" />
        <Slider.Control>
          <Slider.Thumb index={0} />
          <Slider.Thumb index={1} />
        </Slider.Control>
      </Slider.Root>
    ));
    await settle();

    const thumbIds = screen.getAllByRole('slider').map((thumb) => thumb.id);

    expect(thumbIds).not.toContain('');
    expect(new Set(thumbIds).size).toBe(thumbIds.length);
    await waitFor(() => {
      expect(screen.getByTestId('output')).toHaveAttribute('for', thumbIds.join(' '));
    });
  });

  it('renders all thumb values', async () => {
    render(() => (
      <Slider.Root defaultValue={[40, 60, 80, 95]}>
        <Slider.Value data-testid="output" />
      </Slider.Root>
    ));
    await settle();

    const sliderValue = screen.getByTestId('output');

    expect(sliderValue).toHaveTextContent('40 – 60 – 80 – 95');
  });

  it('recomputes the formatted output when the format option changes', async () => {
    function formatValue(v: number, format?: Intl.NumberFormatOptions) {
      return new Intl.NumberFormat(undefined, format).format(v);
    }

    const [format, setFormat] = createSignal<Intl.NumberFormatOptions | undefined>(undefined);

    render(() => (
      <Slider.Root defaultValue={40} format={format()}>
        <Slider.Value data-testid="output" />
      </Slider.Root>
    ));
    await settle();

    expect(screen.getByTestId('output').textContent).toBe(formatValue(40));

    setFormat({ style: 'currency', currency: 'USD' });
    await settle();

    expect(screen.getByTestId('output').textContent).toBe(
      formatValue(40, { style: 'currency', currency: 'USD' }),
    );
  });

  describe('prop: children', () => {
    it('accepts a render function', async () => {
      const format: Intl.NumberFormatOptions = {
        style: 'currency',
        currency: 'USD',
      };
      function formatValue(v: number) {
        return new Intl.NumberFormat(undefined, format).format(v);
      }
      const renderSpy = vi.fn();
      render(() => (
        <Slider.Root defaultValue={[40, 60]} format={format}>
          <Slider.Value data-testid="output">{renderSpy}</Slider.Value>
        </Slider.Root>
      ));
      await settle();

      expect(renderSpy.mock.lastCall?.[0]).toEqual([formatValue(40), formatValue(60)]);
      expect(renderSpy.mock.lastCall?.[1]).toEqual([40, 60]);
    });
  });

  describeConformance(
    (props) => <Slider.Value {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Slider.Root>{node()}</Slider.Root>);
      },
      refInstanceof: window.HTMLOutputElement,
    }),
  );

  const { render: hydrateFixture } = createRenderer();

  describe('server-side rendering', () => {
    async function expectHydratesWithRuntimeLocale(suspense: boolean) {
      mockRuntimeLocale('de-DE');
      const format = { maximumFractionDigits: 1 };
      const container = createHydrationContainer(`HydratedSlider-${suspense}`);
      const value = screen.getByTestId('value');
      expect(value.textContent).toBe((1000).toLocaleString('en-US', format));
      await hydrateFixture(() => <HydratedSlider suspense={suspense} />, {
        container,
        hydrate: true,
      });
      expect(screen.getByTestId('value')).toBe(value);
      expect(value.textContent).toBe((1000).toLocaleString('de-DE', format));
    }
    it('hydrates directly inside Root without a mismatch, then uses the runtime locale', () =>
      expectHydratesWithRuntimeLocale(false));
    it('hydrates inside a Suspense boundary without a mismatch, then uses the runtime locale', () =>
      expectHydratesWithRuntimeLocale(true));
  });
});
