import { createMemo, Loading, createSignal, flush, Show } from 'solid-js';
import { act, captureRenderError, createRenderer, isJSDOM, describeConformance } from '#test-utils';
import { expect, vi, describe, it } from 'vitest';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { Tabs } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Tabs.Panel />', () => {
  const { render: renderUpstream } = createRenderer();
  it('throws a descriptive error when rendered outside <Tabs.Root>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(await captureRenderError(() => <Tabs.Panel value="1" keepMounted />)).toThrow(
        'Base UI: TabsRootContext is missing. Tabs parts must be placed within <Tabs.Root>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('panels sharing a value', () => {
    it('keeps the surviving registration when a shadowed panel unmounts', async () => {
      const [shadowedMounted, setShadowedMounted] = createSignal(true);

      render(() => (
        <Tabs.Root value="a">
          <Tabs.List>
            <Tabs.Tab value="a">A</Tabs.Tab>
            <Tabs.Tab value="b">B</Tabs.Tab>
          </Tabs.List>
          <Show when={shadowedMounted()}>
            <Tabs.Panel value="b" keepMounted data-testid="shadowed" />
          </Show>
          <Tabs.Panel value="b" keepMounted data-testid="owner" />
        </Tabs.Root>
      ));
      await settle();

      const tabB = screen.getAllByRole('tab')[1];
      const owner = screen.getByTestId('owner');

      // The last panel to register owns the value.
      expect(tabB).toHaveAttribute('aria-controls', owner.id);

      setShadowedMounted(false);
      await settle();

      expect(screen.queryByTestId('shadowed')).toBe(null);
      expect(tabB).toHaveAttribute('aria-controls', owner.id);
    });
  });

  it('sets the panel index data attribute', async () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one" />
        </Tabs.List>
        <Tabs.Panel value="one" data-testid="panel" />
      </Tabs.Root>
    ));
    await settle();

    expect(screen.getByTestId('panel')).toHaveAttribute('data-index', '0');
  });

  describe('prop: keepMounted', () => {
    it('does not render an inactive panel when keepMounted is false', async () => {
      render(() => (
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="one" data-testid="panel-one">
            Panel one
          </Tabs.Panel>
          <Tabs.Panel value="two" data-testid="panel-two">
            Panel two
          </Tabs.Panel>
        </Tabs.Root>
      ));
      await settle();

      expect(screen.getByTestId('panel-one')).not.toBe(null);
      expect(screen.queryByTestId('panel-two')).toBe(null);

      await userEvent.click(screen.getByRole('tab', { name: 'Two' }));
      await settle();

      await waitFor(() => {
        expect(screen.queryByTestId('panel-two')).not.toBe(null);
      });
      await waitFor(() => {
        expect(screen.queryByTestId('panel-one')).toBe(null);
      });
    });

    it('keeps an inactive panel mounted and hidden when keepMounted is true', async () => {
      render(() => (
        <Tabs.Root defaultValue="one">
          <Tabs.List>
            <Tabs.Tab value="one">One</Tabs.Tab>
            <Tabs.Tab value="two">Two</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="one" keepMounted data-testid="panel-one">
            Panel one
          </Tabs.Panel>
          <Tabs.Panel value="two" keepMounted data-testid="panel-two">
            Panel two
          </Tabs.Panel>
        </Tabs.Root>
      ));
      await settle();

      const panelOne = screen.getByTestId('panel-one');
      const panelTwo = screen.getByTestId('panel-two');

      expect(panelOne).not.toHaveAttribute('hidden');
      expect(panelOne).toHaveAttribute('tabindex', '0');
      expect(panelTwo).toHaveAttribute('hidden');
      expect(panelTwo).toHaveAttribute('data-hidden');
      expect(panelTwo).toHaveAttribute('inert');
      expect(panelTwo).toHaveAttribute('tabindex', '-1');

      await userEvent.click(screen.getByRole('tab', { name: 'Two' }));
      await settle();

      await waitFor(() => {
        expect(panelOne).toHaveAttribute('hidden');
      });
      expect(panelTwo).not.toHaveAttribute('hidden');
      expect(panelTwo).not.toHaveAttribute('inert');
      expect(panelTwo).toHaveAttribute('tabindex', '0');
    });
  });

  it('has role=tabpanel and is labelled by its tab', async () => {
    render(() => (
      <Tabs.Root defaultValue="one">
        <Tabs.List>
          <Tabs.Tab value="one">One</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="one" data-testid="panel">
          Panel one
        </Tabs.Panel>
      </Tabs.Root>
    ));
    await settle();

    const panel = screen.getByTestId('panel');
    expect(panel).toHaveAttribute('role', 'tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', screen.getByRole('tab').id);
  });

  describeConformance(
    (props) => <Tabs.Panel value="1" keepMounted {...props} />,
    () => ({
      render: (node) => render(() => <Tabs.Root>{node()}</Tabs.Root>),
      refInstanceof: window.HTMLDivElement,
    }),
  );

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('animations', () => {
      it('triggers enter animation via data-starting-style when mounting', async () => {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

        let transitionFinished = false;
        const notifyTransitionFinished = () => {
          transitionFinished = true;
        };

        const style = `
        .animation-test-panel {
          transition: opacity 1ms;
        }

        .animation-test-panel[data-starting-style],
        .animation-test-panel[data-ending-style] {
          opacity: 0;
        }
      `;

        const { user } = await renderUpstream(() => (
          <div>
            {}
            <style innerHTML={style} />
            <Tabs.Root defaultValue="one">
              <Tabs.List>
                <Tabs.Tab value="one">One</Tabs.Tab>
                <Tabs.Tab value="two">Two</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel value="one">Panel one</Tabs.Panel>
              <Tabs.Panel
                className="animation-test-panel"
                data-testid="panel-two"
                onTransitionEnd={notifyTransitionFinished}
                value="two"
              >
                Panel two
              </Tabs.Panel>
            </Tabs.Root>
          </div>
        ));

        expect(screen.queryByTestId('panel-two')).toBeNull();

        await user.click(screen.getByRole('tab', { name: 'Two' }));

        await waitFor(() => {
          expect(transitionFinished).toBe(true);
        });

        expect(screen.getByTestId('panel-two')).not.toBeNull();
      });

      it('applies data-ending-style before unmount', async () => {
        globalThis.BASE_UI_ANIMATIONS_DISABLED = false;

        const style = `
        @keyframes test-anim {
          to {
            opacity: 0;
          }
        }

        .animation-test-panel[data-ending-style] {
          animation: test-anim 100ms;
        }
      `;

        const { user } = await renderUpstream(() => (
          <div>
            {}
            <style innerHTML={style} />
            <Tabs.Root defaultValue="one">
              <Tabs.List>
                <Tabs.Tab value="one">One</Tabs.Tab>
                <Tabs.Tab value="two">Two</Tabs.Tab>
              </Tabs.List>
              <Tabs.Panel className="animation-test-panel" data-testid="panel-one" value="one">
                Panel one
              </Tabs.Panel>
              <Tabs.Panel value="two">Panel two</Tabs.Panel>
            </Tabs.Root>
          </div>
        ));

        expect(screen.getByTestId('panel-one')).not.toBeNull();

        await user.click(screen.getByRole('tab', { name: 'Two' }));

        await waitFor(() => {
          expect(screen.queryByTestId('panel-one')).toHaveAttribute('data-ending-style');
        });

        await waitFor(() => {
          expect(screen.queryByTestId('panel-one')).toBeNull();
        });
      });
    });
  });

  describe('Suspense integration', () => {
    it('renders a panel that suspends when opened with the boundary outside the root', async () => {
      function createSuspensePromise() {
        let resolvePromise: ((value: string) => void) | null = null;
        const promise = new Promise<string>((resolve) => {
          resolvePromise = resolve;
        });

        return {
          promise,
          resolve(value: string) {
            if (!resolvePromise) {
              throw new Error('Suspense promise resolver not initialized.');
            }
            resolvePromise(value);
          },
        };
      }

      const suspender = createSuspensePromise();

      const loadPanel = vi.fn(() => suspender.promise);
      function SuspendingChild() {
        const value = createMemo(loadPanel);
        return <div>{value()}</div>;
      }

      const handleValueChange = vi.fn();

      await renderUpstream(() => (
        <Loading fallback={<div>Loading…</div>}>
          <Tabs.Root defaultValue="a" onValueChange={handleValueChange}>
            <Tabs.List>
              <Tabs.Tab value="a">Tab A</Tabs.Tab>
              <Tabs.Tab value="b">Tab B</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="a">Panel A</Tabs.Panel>
            <Tabs.Panel value="b">
              <SuspendingChild />
            </Tabs.Panel>
          </Tabs.Root>
        </Loading>
      ));

      const tabB = screen.getByRole('tab', { name: 'Tab B' });
      await act(async () => {
        tabB.click();
      });

      // Solid keeps the previous content visible after a Loading boundary has revealed.
      await waitFor(() => expect(loadPanel).toHaveBeenCalled());
      expect(screen.queryByText('Panel B')).toBeNull();

      await act(async () => {
        suspender.resolve('Panel B');
        await Promise.resolve();
      });

      await screen.findByText('Panel B');
      expect(handleValueChange.mock.calls).toHaveLength(1);
      expect(handleValueChange.mock.calls[0][0]).toBe('b');
      expect(handleValueChange.mock.calls[0][1].reason).toBe('none');
    });
  });
});
