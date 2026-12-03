import { createRenderer, mockRuntimeLocale, describeConformance } from '#test-utils';
import { render, screen } from '@solidjs/testing-library';
import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { HydratedMeter } from '../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { Meter } from '..';

describe('<Meter.Value />', () => {
  describe('prop: children', () => {
    it('renders the value when children is not provided', () => {
      render(() => (
        <Meter.Root value={30}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ));

      const value = screen.getByTestId('value');
      expect(value.textContent).toBe((0.3).toLocaleString(undefined, { style: 'percent' }));
    });

    it('renders a formatted value when a format is provided', () => {
      const format: Intl.NumberFormatOptions = {
        style: 'currency',
        currency: 'USD',
      };
      function formatValue(v: number) {
        return new Intl.NumberFormat(undefined, format).format(v);
      }

      render(() => (
        <Meter.Root value={30} format={format}>
          <Meter.Value data-testid="value" />
        </Meter.Root>
      ));

      const value = screen.getByTestId('value');
      expect(value.textContent).toBe(formatValue(30));
    });

    it('accepts a render function', () => {
      const renderSpy = vi.fn();
      const format: Intl.NumberFormatOptions = {
        style: 'currency',
        currency: 'USD',
      };
      function formatValue(v: number) {
        return new Intl.NumberFormat(undefined, format).format(v);
      }
      render(() => (
        <Meter.Root value={30} format={format}>
          <Meter.Value data-testid="value">{renderSpy}</Meter.Value>
        </Meter.Root>
      ));
      expect(renderSpy.mock.lastCall?.[0]).toEqual(formatValue(30));
      expect(renderSpy.mock.lastCall?.[1]).toEqual(30);
    });

    it('passes updated arguments to the render function when value changes', () => {
      const renderSpy = vi.fn();
      const [value, setValue] = createSignal(30);

      render(() => (
        <Meter.Root value={value()}>
          <Meter.Value>{renderSpy}</Meter.Value>
        </Meter.Root>
      ));

      expect(renderSpy.mock.lastCall?.[0]).toEqual(
        (0.3).toLocaleString(undefined, { style: 'percent' }),
      );
      expect(renderSpy.mock.lastCall?.[1]).toEqual(30);

      setValue(60);
      flush();

      expect(renderSpy.mock.lastCall?.[0]).toEqual(
        (0.6).toLocaleString(undefined, { style: 'percent' }),
      );
      expect(renderSpy.mock.lastCall?.[1]).toEqual(60);
    });
  });

  describeConformance(
    (props) => <Meter.Value {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Meter.Root value={30}>{node()}</Meter.Root>);
      },
      refInstanceof: window.HTMLSpanElement,
    }),
  );

  const { render: hydrateFixture } = createRenderer();

  describe('server-side rendering', () => {
    it.each([
      { name: 'directly inside Root', suspense: false },
      { name: 'inside a Suspense boundary', suspense: true },
    ])('hydrates $name without a mismatch, then uses the runtime locale', async ({ suspense }) => {
      mockRuntimeLocale('de-DE');
      const format = { maximumFractionDigits: 1 };
      const container = createHydrationContainer(`HydratedMeter-${suspense}`);
      const value = screen.getByTestId('value');
      expect(value.textContent).toBe((1234.5).toLocaleString('en-US', format));
      await hydrateFixture(() => <HydratedMeter suspense={suspense} />, {
        container,
        hydrate: true,
      });
      expect(screen.getByTestId('value')).toBe(value);
      expect(value.textContent).toBe((1234.5).toLocaleString('de-DE', format));
    });
  });
});
