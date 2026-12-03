import { waitFor, render, screen } from '@solidjs/testing-library';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import type { TextDirection } from '@base-ui/solid/direction-provider';
import { createRenderer, isJSDOM, describeConformance } from '#test-utils';
import { expect, describe, it } from 'vitest';
import { flush } from 'solid-js';
import { Slider } from '../index';

// The React suite covers keyboard/indicator parity for edge-aligned sliders
// in Chromium-only tests (`it.skipIf(isJSDOM)`), since jsdom cannot measure
// layout. Center-aligned indicator styles are computed purely from values, so
// those are asserted here instead.

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Slider.Indicator />', () => {
  it('sizes the indicator from the value for single-value sliders', async () => {
    render(() => (
      <Slider.Root defaultValue={30}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator data-testid="indicator" />
            <Slider.Thumb />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ));
    await settle();

    const indicator = screen.getByTestId('indicator');
    expect(indicator.style.width).toBe('30%');
    expect(parseFloat(indicator.style.insetInlineStart)).toBe(0);
    expect(indicator.style.position).toBe('relative');
  });

  it('positions the indicator between both values for range sliders', async () => {
    render(() => (
      <Slider.Root defaultValue={[30, 70]}>
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator data-testid="indicator" />
            <Slider.Thumb index={0} />
            <Slider.Thumb index={1} />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ));
    await settle();

    const indicator = screen.getByTestId('indicator');
    expect(indicator.style.insetInlineStart).toBe('30%');
    expect(indicator.style.width).toBe('40%');
  });

  it('uses bottom/height for vertical sliders', async () => {
    render(() => (
      <Slider.Root defaultValue={30} orientation="vertical">
        <Slider.Control>
          <Slider.Track>
            <Slider.Indicator data-testid="indicator" />
            <Slider.Thumb />
          </Slider.Track>
        </Slider.Control>
      </Slider.Root>
    ));
    await settle();

    const indicator = screen.getByTestId('indicator');
    expect(indicator.style.height).toBe('30%');
    expect(indicator.style.position).toBe('absolute');
    expect(indicator.style.width).toBe('inherit');
  });

  describeConformance(
    (props) => <Slider.Indicator {...props} />,
    () => ({
      render: (node) => {
        return render(() => <Slider.Root>{node()}</Slider.Root>);
      },
      refInstanceof: window.HTMLDivElement,
    }),
  );

  const { render: renderUpstream } = createRenderer();

  const parityCases = ['horizontal-ltr', 'horizontal-rtl', 'vertical-ltr'].flatMap((axis) =>
    ['center', 'edge'].flatMap((alignment) =>
      ['single', 'range'].map((valueShape) => ({ axis, alignment, valueShape })),
    ),
  );

  it.skipIf(isJSDOM).each(parityCases)(
    'preserves keyboard and indicator parity for $axis $alignment $valueShape sliders',
    async ({ axis, alignment, valueShape }) => {
      const vertical = axis === 'vertical-ltr';
      const direction: TextDirection = axis === 'horizontal-rtl' ? 'rtl' : 'ltr';
      const range = valueShape === 'range';
      const edge = alignment === 'edge';
      const { user } = await renderUpstream(() => (
        <div dir={direction}>
          <DirectionProvider direction={direction}>
            <Slider.Root
              defaultValue={range ? [30, 70] : 30}
              orientation={vertical ? 'vertical' : 'horizontal'}
              thumbAlignment={edge ? 'edge' : 'center'}
              style={vertical ? { height: '100px' } : { width: '100px' }}
            >
              <Slider.Control
                style={vertical ? { height: '100%' } : { width: '100%' }}
                data-testid="control"
              >
                <Slider.Track style={vertical ? { height: '100%' } : { width: '100%' }}>
                  <Slider.Indicator data-testid="indicator" />
                  <Slider.Thumb style={{ width: '10px', height: '10px' }} />
                  {range && <Slider.Thumb style={{ width: '10px', height: '10px' }} />}
                </Slider.Track>
              </Slider.Control>
            </Slider.Root>
          </DirectionProvider>
        </div>
      ));

      const indicator = screen.getByTestId('indicator');
      const startSide = vertical ? 'bottom' : 'insetInlineStart';
      const sizeSide = vertical ? 'height' : 'width';
      const start = edge ? '32%' : '30%';
      const size = edge ? '36%' : '40%';
      let expectedStartSide = range ? start : '0px';
      let expectedSizeSide = range ? size : start;
      if (edge) {
        expectedStartSide = range ? 'var(--start-position)' : '0px';
        expectedSizeSide = range ? 'var(--relative-size)' : 'var(--start-position)';
      }

      await waitFor(() => {
        expect(indicator.style.visibility).toBe('');
      });
      expect(indicator.style[startSide]).toBe(expectedStartSide);
      expect(indicator.style[sizeSide]).toBe(expectedSizeSide);
      // Only edge-aligned (inset) indicators expose the positioning custom properties.
      expect(indicator.style.getPropertyValue('--start-position')).toBe(edge ? start : '');
      expect(indicator.style.getPropertyValue('--relative-size')).toBe(edge && range ? size : '');

      const input = screen.getAllByRole('slider')[0];
      let incrementKey = 'ArrowRight';
      if (vertical) {
        incrementKey = 'ArrowUp';
      } else if (direction === 'rtl') {
        incrementKey = 'ArrowLeft';
      }
      await user.keyboard('[Tab]');
      await user.keyboard(`[${incrementKey}][PageUp][PageDown][End]`);
      expect(input).toHaveAttribute('aria-valuenow', range ? '70' : '100');
      await user.keyboard('[Home]');
      expect(input).toHaveAttribute('aria-valuenow', '0');
    },
  );
});
