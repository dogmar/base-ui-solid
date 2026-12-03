import { createSignal, flush } from 'solid-js';
import { afterEach, expect, describe, beforeEach, it } from 'vitest';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { createRenderer, isJSDOM, describeConformance } from '#test-utils';
import { Radio } from '../../radio';
import { RadioGroup } from '../../radio-group';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  flush();
}

describe('<Radio.Indicator />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders the indicator only while the radio is checked', async () => {
    render(() => (
      <RadioGroup defaultValue="a">
        <Radio.Root value="a" data-testid="a">
          <Radio.Indicator data-testid="indicator-a" />
        </Radio.Root>
        <Radio.Root value="b" data-testid="b">
          <Radio.Indicator data-testid="indicator-b" />
        </Radio.Root>
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator-a')).not.toBe(null);
    expect(screen.queryByTestId('indicator-b')).toBe(null);
  });

  it('keeps the indicator mounted when keepMounted is true', async () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="a">
          <Radio.Indicator keepMounted data-testid="indicator" />
        </Radio.Root>
      </RadioGroup>
    ));
    await flushMicrotasks();

    expect(screen.queryByTestId('indicator')).not.toBe(null);
    expect(screen.getByTestId('indicator')).toHaveAttribute('data-unchecked', '');
  });

  it('should apply data-checked and data-unchecked to radio root and indicator', async () => {
    render(() => (
      <RadioGroup>
        <Radio.Root value="a" data-testid="a">
          <Radio.Indicator keepMounted data-testid="indicator-a" />
        </Radio.Root>
        <Radio.Root value="b" data-testid="b">
          <Radio.Indicator keepMounted data-testid="indicator-b" />
        </Radio.Root>
      </RadioGroup>
    ));
    await flushMicrotasks();

    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    const indicatorA = screen.getByTestId('indicator-a');
    const indicatorB = screen.getByTestId('indicator-b');

    expect(a).toHaveAttribute('data-unchecked', '');
    expect(indicatorA).toHaveAttribute('data-unchecked', '');

    expect(b).toHaveAttribute('data-unchecked', '');
    expect(indicatorB).toHaveAttribute('data-unchecked', '');

    fireEvent.click(a);
    await flushMicrotasks();

    expect(a).toHaveAttribute('data-checked', '');
    expect(indicatorA).toHaveAttribute('data-checked', '');

    expect(b).toHaveAttribute('data-unchecked', '');
    expect(indicatorB).toHaveAttribute('data-unchecked', '');

    fireEvent.click(b);
    await flushMicrotasks();

    expect(a).toHaveAttribute('data-unchecked', '');
    expect(indicatorA).toHaveAttribute('data-unchecked', '');

    expect(b).toHaveAttribute('data-checked', '');
    expect(indicatorB).toHaveAttribute('data-checked', '');

    fireEvent.click(a);
    await flushMicrotasks();

    expect(a).toHaveAttribute('data-checked', '');
    expect(indicatorA).toHaveAttribute('data-checked', '');

    expect(b).toHaveAttribute('data-unchecked', '');
    expect(indicatorB).toHaveAttribute('data-unchecked', '');
  });

  it('inherits the disabled and required state attributes from the root', async () => {
    render(() => (
      <RadioGroup defaultValue="a" disabled required>
        <Radio.Root value="a">
          <Radio.Indicator data-testid="indicator" />
        </Radio.Root>
      </RadioGroup>
    ));
    await flushMicrotasks();

    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-checked', '');
    expect(indicator).toHaveAttribute('data-disabled', '');
    expect(indicator).toHaveAttribute('data-required', '');
  });

  describeConformance(
    (props) => <Radio.Indicator {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(() => <Radio.Root value="">{node()}</Radio.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  it('should remove the indicator when there is no exit animation defined', async ({ skip }) => {
    if (isJSDOM) {
      skip();
    }

    function Test() {
      const [value, setValue] = createSignal('a');
      return (
        <div>
          <button onClick={() => setValue('b')}>Close</button>
          <RadioGroup value={value()}>
            <Radio.Root value="a">
              <Radio.Indicator className="animation-test-indicator" data-testid="indicator-a" />
            </Radio.Root>
            <Radio.Root value="a">
              <Radio.Indicator className="animation-test-indicator" />
            </Radio.Root>
          </RadioGroup>
        </div>
      );
    }

    const { user } = await renderUpstream(() => <Test />);

    expect(screen.getByTestId('indicator-a')).not.toBe(null);

    const closeButton = screen.getByText('Close');

    await user.click(closeButton);

    await waitFor(() => {
      expect(screen.queryByTestId('indicator-a')).toBe(null);
    });
  });

  it('should remove the indicator when the animation finishes', async ({ skip }) => {
    if (isJSDOM) {
      skip();
    }

    globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

    let animationFinished = false;
    const notifyAnimationFinished = () => {
      animationFinished = true;
    };

    function Test() {
      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-indicator[data-ending-style] {
          animation: test-anim 1ms;
        }
      `;

      const [value, setValue] = createSignal('a');

      return (
        <div>
          <style>{style}</style>
          <button onClick={() => setValue('b')}>Close</button>
          <RadioGroup value={value()}>
            <Radio.Root value="a">
              <Radio.Indicator
                className="animation-test-indicator"
                keepMounted
                onAnimationEnd={notifyAnimationFinished}
                data-testid="indicator-a"
              />
            </Radio.Root>
            <Radio.Root value="a">
              <Radio.Indicator className="animation-test-indicator" keepMounted />
            </Radio.Root>
          </RadioGroup>
        </div>
      );
    }

    const { user } = await renderUpstream(() => <Test />);

    expect(screen.getByTestId('indicator-a')).not.toBe(null);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    await waitFor(() => {
      expect(animationFinished).toBe(true);
    });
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
        .animation-test-indicator {
          transition: opacity 1ms;
        }

        .animation-test-indicator[data-starting-style],
        .animation-test-indicator[data-ending-style] {
          opacity: 0;
        }
      `;

      function Test() {
        const [value, setValue] = createSignal('b');

        function handleSelectA() {
          setValue('a');
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleSelectA}>Select a</button>
            <RadioGroup value={value()}>
              <Radio.Root value="a">
                <Radio.Indicator
                  className="animation-test-indicator"
                  data-testid="indicator-a"
                  onTransitionEnd={notifyTransitionFinished}
                />
              </Radio.Root>
              <Radio.Root value="b">
                <Radio.Indicator className="animation-test-indicator" data-testid="indicator-b" />
              </Radio.Root>
            </RadioGroup>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);
      expect(screen.queryByTestId('indicator-a')).toBe(null);

      await user.click(screen.getByText('Select a'));

      await waitFor(() => {
        expect(transitionFinished).toBe(true);
      });

      expect(screen.getByTestId('indicator-a')).not.toBe(null);
    });

    it('applies data-ending-style before unmount', async () => {
      globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

      const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-indicator[data-ending-style] {
          animation: test-anim 1ms;
        }
      `;

      function Test() {
        const [value, setValue] = createSignal('a');

        function handleSelectB() {
          setValue('b');
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleSelectB}>Select b</button>
            <RadioGroup value={value()}>
              <Radio.Root value="a">
                <Radio.Indicator className="animation-test-indicator" data-testid="indicator-a" />
              </Radio.Root>
              <Radio.Root value="b">
                <Radio.Indicator className="animation-test-indicator" data-testid="indicator-b" />
              </Radio.Root>
            </RadioGroup>
          </div>
        );
      }

      await renderUpstream(() => <Test />);
      expect(screen.getByTestId('indicator-a')).not.toBe(null);

      fireEvent.click(screen.getByText('Select b'));

      expect(screen.getByTestId('indicator-a')).toHaveAttribute('data-ending-style');

      await waitFor(() => {
        expect(screen.queryByTestId('indicator-a')).toBe(null);
      });
    });
  });
});
