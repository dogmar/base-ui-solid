import { createRenderer, mockRuntimeLocale, describeConformance } from '#test-utils';
import { render, screen } from '@solidjs/testing-library';
import { describe, it, expect } from 'vitest';
import { HydratedProgress } from '../../../test/hydration/fixtures';
import { createHydrationContainer } from '../../../test/hydration/createContainer';
import { Progress } from '..';

describe('<Progress.Value />', () => {
  describe('prop: children', () => {
    it('renders the value when children is not provided', () => {
      render(() => (
        <Progress.Root value={30}>
          <Progress.Value data-testid="value" />
        </Progress.Root>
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
        <Progress.Root value={30} format={format}>
          <Progress.Value data-testid="value" />
        </Progress.Root>
      ));

      const value = screen.getByTestId('value');
      expect(value.textContent).toBe(formatValue(30));
    });

    describe('it accepts a render function', () => {
      it('numerical value', () => {
        const renderSpy = vi.fn();
        const format: Intl.NumberFormatOptions = {
          style: 'currency',
          currency: 'USD',
        };
        function formatValue(v: number) {
          return new Intl.NumberFormat(undefined, format).format(v);
        }
        render(() => (
          <Progress.Root value={30} format={format}>
            <Progress.Value data-testid="value">{renderSpy}</Progress.Value>
          </Progress.Root>
        ));
        expect(renderSpy.mock.lastCall?.[0]).toEqual(formatValue(30));
        expect(renderSpy.mock.lastCall?.[1]).toEqual(30);
      });

      it.each([null, Number.NaN])('indeterminate value %s', (value) => {
        const renderSpy = vi.fn();
        const format: Intl.NumberFormatOptions = {
          style: 'currency',
          currency: 'USD',
        };
        render(() => (
          <Progress.Root value={value} format={format}>
            <Progress.Value data-testid="value">{renderSpy}</Progress.Value>
          </Progress.Root>
        ));
        expect(renderSpy.mock.lastCall?.[0]).toEqual('indeterminate');
        expect(renderSpy.mock.lastCall?.[1]).toEqual(value);
      });
    });
  });

  describeConformance(
    (props) => <Progress.Value {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Progress.Root value={40}>{node()}</Progress.Root>);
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
      const container = createHydrationContainer(`HydratedProgress-${suspense}`);
      const value = screen.getByTestId('value');
      expect(value.textContent).toBe((1234.5).toLocaleString('en-US', format));
      await hydrateFixture(() => <HydratedProgress suspense={suspense} />, {
        container,
        hydrate: true,
      });
      expect(screen.getByTestId('value')).toBe(value);
      expect(value.textContent).toBe((1234.5).toLocaleString('de-DE', format));
    });
  });
});
