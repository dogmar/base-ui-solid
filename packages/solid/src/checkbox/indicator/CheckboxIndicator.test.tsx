import { onTestFinished, vi, afterEach, describe, beforeEach, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { createRenderer, isJSDOM, captureRenderError, describeConformance } from '#test-utils';
import { fireEvent, waitFor, render, screen } from '@solidjs/testing-library';
import { Checkbox } from '../index';
import { CheckboxRootContext } from '../root/CheckboxRootContext';
import { createRef } from '../../solid-utils/refs';

const testContext: CheckboxRootContext = {
  checked: true,
  disabled: false,
  readOnly: false,
  required: false,
  indeterminate: false,
  dirty: false,
  touched: false,
  valid: null,
  filled: false,
  focused: false,
};

describe('<Checkbox.Indicator />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a span', () => {
    render(() => (
      <CheckboxRootContext value={testContext}>
        <Checkbox.Indicator data-testid="indicator" />
      </CheckboxRootContext>
    ));

    expect(screen.getByTestId('indicator').tagName).toBe('SPAN');
  });

  it('forwards the ref', () => {
    const ref = createRef<HTMLElement>();
    render(() => (
      <CheckboxRootContext value={testContext}>
        <Checkbox.Indicator data-testid="indicator" ref={ref} />
      </CheckboxRootContext>
    ));

    expect(ref.current).toBe(screen.getByTestId('indicator'));
    expect(ref.current).toBeInstanceOf(HTMLSpanElement);
  });

  it('throws a descriptive error when rendered outside <Checkbox.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Checkbox.Indicator />)).toThrow(
        'Base UI: CheckboxRootContext is missing. Checkbox parts must be placed within <Checkbox.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('should not render indicator by default', () => {
    render(() => (
      <Checkbox.Root>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ));
    const indicator = screen.queryByTestId('indicator');
    expect(indicator).toBe(null);
  });

  it('should render indicator when checked', () => {
    render(() => (
      <Checkbox.Root checked>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ));
    const indicator = screen.getByTestId('indicator');
    expect(indicator).not.toBe(null);
  });

  it('should render indicator when indeterminate', () => {
    render(() => (
      <Checkbox.Root indeterminate>
        <Checkbox.Indicator data-testid="indicator" />
      </Checkbox.Root>
    ));
    const indicator = screen.getByTestId('indicator');
    expect(indicator).not.toBe(null);
  });

  it('should spread extra props', () => {
    render(() => (
      <Checkbox.Root defaultChecked>
        <Checkbox.Indicator data-testid="indicator" data-extra-prop="Lorem ipsum" />
      </Checkbox.Root>
    ));
    const indicator = screen.getByTestId('indicator');
    expect(indicator).toHaveAttribute('data-extra-prop', 'Lorem ipsum');
  });

  describe('prop: keepMounted', () => {
    it('should keep indicator mounted when unchecked', () => {
      render(() => (
        <Checkbox.Root>
          <Checkbox.Indicator data-testid="indicator" keepMounted />
        </Checkbox.Root>
      ));
      const indicator = screen.getByTestId('indicator');
      expect(indicator).not.toBe(null);
      expect(indicator).toHaveAttribute('data-unchecked', '');
    });

    it('should keep indicator mounted when checked', () => {
      render(() => (
        <Checkbox.Root checked>
          <Checkbox.Indicator data-testid="indicator" keepMounted />
        </Checkbox.Root>
      ));
      const indicator = screen.getByTestId('indicator');
      expect(indicator).not.toBe(null);
      expect(indicator).toHaveAttribute('data-checked', '');
    });

    it('should keep indicator mounted when indeterminate', () => {
      render(() => (
        <Checkbox.Root indeterminate>
          <Checkbox.Indicator data-testid="indicator" keepMounted />
        </Checkbox.Root>
      ));
      const indicator = screen.getByTestId('indicator');
      expect(indicator).not.toBe(null);
      expect(indicator).toHaveAttribute('data-indeterminate', '');
    });
  });

  describeConformance(
    (props) => <Checkbox.Indicator {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(() => (
          <CheckboxRootContext value={testContext}>{node()}</CheckboxRootContext>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  it('should remove the indicator when there is no exit animation defined', async ({ skip }) => {
    if (isJSDOM) {
      skip();
    }

    function Test() {
      const [checked, setChecked] = createSignal(true);
      return (
        <div>
          <button onClick={() => setChecked(false)}>Close</button>
          <Checkbox.Root checked={checked()}>
            <Checkbox.Indicator data-testid="indicator" />
          </Checkbox.Root>
        </div>
      );
    }

    const { user } = await renderUpstream(() => <Test />);

    expect(screen.getByTestId('indicator')).not.toBe(null);

    const closeButton = screen.getByText('Close');

    await user.click(closeButton);

    await waitFor(() => {
      expect(screen.queryByTestId('indicator')).toBe(null);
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

      const [checked, setChecked] = createSignal(true);

      return (
        <div>
          <style>{style}</style>
          <button onClick={() => setChecked(false)}>Close</button>
          <Checkbox.Root checked={checked()}>
            <Checkbox.Indicator
              className="animation-test-indicator"
              data-testid="indicator"
              onAnimationEnd={notifyAnimationFinished}
              keepMounted
            />
          </Checkbox.Root>
        </div>
      );
    }

    const { user } = await renderUpstream(() => <Test />);
    expect(screen.getByTestId('indicator')).not.toBe(null);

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
      const getAnimations = vi.fn((): Animation[] => []);

      function notifyTransitionFinished() {
        transitionFinished = true;
      }

      function handleIndicatorRef(element: HTMLSpanElement | null) {
        if (element) {
          element.getAnimations = getAnimations;
        }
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
        const [checked, setChecked] = createSignal(false);

        function handleCheck() {
          setChecked(true);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleCheck}>Check</button>
            <Checkbox.Root checked={checked()}>
              <Checkbox.Indicator
                className="animation-test-indicator"
                data-testid="indicator"
                onTransitionEnd={notifyTransitionFinished}
                ref={handleIndicatorRef}
              />
            </Checkbox.Root>
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);
      expect(screen.queryByTestId('indicator')).toBe(null);

      await user.click(screen.getByText('Check'));

      await waitFor(() => {
        expect(transitionFinished).toBe(true);
      });

      expect(screen.getByTestId('indicator')).not.toBe(null);
      expect(getAnimations).not.toHaveBeenCalled();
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
        const [checked, setChecked] = createSignal(true);

        function handleUncheck() {
          setChecked(false);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleUncheck}>Uncheck</button>
            <Checkbox.Root checked={checked()}>
              <Checkbox.Indicator className="animation-test-indicator" data-testid="indicator" />
            </Checkbox.Root>
          </div>
        );
      }

      await renderUpstream(() => <Test />);
      expect(screen.getByTestId('indicator')).not.toBe(null);

      // `user.click` can yield a frame, which is long enough for the 1ms animation to finish.
      fireEvent.click(screen.getByText('Uncheck'));

      expect(screen.getByTestId('indicator')).toHaveAttribute('data-ending-style');

      await waitFor(() => {
        expect(screen.queryByTestId('indicator')).toBe(null);
      });
    });

    it('removes all indicators in a single commit when multiple checkboxes are unchecked', async () => {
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

      const indicatorCounts: number[] = [];

      function Test() {
        const [checked, setChecked] = createSignal(true);

        function handleUncheck() {
          setChecked(false);
        }

        return (
          <div>
            <style>{style}</style>
            <button onClick={handleUncheck}>Uncheck</button>
            {Array.from({ length: 10 }, (_, index) => (
              <Checkbox.Root checked={checked()}>
                <Checkbox.Indicator
                  className="animation-test-indicator"
                  data-testid={`indicator-${index}`}
                />
              </Checkbox.Root>
            ))}
          </div>
        );
      }

      const { user } = await renderUpstream(() => <Test />);

      // MutationObserver samples the DOM after each batch of removals.
      const observer = new MutationObserver(() => {
        indicatorCounts.push(document.querySelectorAll('[data-testid^="indicator-"]').length);
      });
      observer.observe(screen.getByText('Uncheck').parentElement!, {
        childList: true,
        subtree: true,
      });
      onTestFinished(() => observer.disconnect());
      expect(document.querySelectorAll('[data-testid^="indicator-"]')).toHaveLength(10);

      await user.click(screen.getByText('Uncheck'));

      await waitFor(() => {
        expect(screen.queryByTestId('indicator-0')).toBe(null);
      });
      expect(screen.queryByTestId('indicator-9')).toBe(null);

      const countsAfterUncheck = indicatorCounts;
      expect(countsAfterUncheck).toContain(0);
      expect(countsAfterUncheck.every((count) => count === 0 || count === 10)).toBe(true);
    });
  });
});
