import { lazy, Loading, flush } from 'solid-js';
import type { Component } from 'solid-js';
import {
  createRenderer,
  captureRenderError,
  describeConformance,
  portalConformanceTests,
} from '#test-utils';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { render, screen } from '@solidjs/testing-library';

import { Dialog } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Dialog.Portal />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when a portaled part is rendered without <Dialog.Portal>', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await captureRenderError(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Popup />
        </Dialog.Root>
      )),
    ).toThrow(/<Dialog.Portal> is missing/);
    spy.mockRestore();
  });

  it('keeps children mounted when keepMounted is true', async () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Portal keepMounted>
          <Dialog.Popup data-testid="popup" />
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    expect(screen.getByTestId('popup')).toBeInTheDocument();
  });

  it('unmounts children when closed by default', async () => {
    render(() => (
      <Dialog.Root>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup" />
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    expect(screen.queryByTestId('popup')).toBeNull();
  });

  describeConformance(
    (props) => <Dialog.Portal {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Dialog.Root open>{node()}</Dialog.Root>);
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  describe('Suspense integration', () => {
    // Issue #3695
    it('should not throw "Maximum update depth exceeded" when Suspense boundary is outside Portal', async () => {
      function createLazyComponent() {
        let resolvePromise: ((value: { default: Component }) => void) | null = null;
        const promise = new Promise<{ default: Component }>((resolve) => {
          resolvePromise = resolve;
        });

        return {
          LazyComponent: lazy(() => promise),
          resolve(value: { default: Component }) {
            if (!resolvePromise) {
              throw new Error('Lazy message resolver not initialized.');
            }
            resolvePromise(value);
          },
        };
      }

      const { LazyComponent, resolve } = createLazyComponent();

      await renderUpstream(() => (
        <Loading fallback="Loading…">
          <Dialog.Root open>
            <Dialog.Portal>
              <Dialog.Popup>
                <LazyComponent />
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </Loading>
      ));

      expect(await screen.findByText('Loading…')).not.toBe(null);
      resolve({ default: () => <p>Greetings</p> });
      expect(await screen.findByText('Greetings')).not.toBe(null);
    });
  });

  portalConformanceTests({
    createComponent: (children, open) => (
      <Dialog.Root open={open}>
        <Dialog.Portal>{children()}</Dialog.Portal>
      </Dialog.Root>
    ),
  });
});
