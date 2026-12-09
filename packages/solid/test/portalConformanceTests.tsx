import type { JSX } from '@solidjs/web';
import { describe, expect, it, vi } from 'vitest';
import { Errored, flush, Show } from 'solid-js';
import { render as renderUnmanaged, screen } from '@solidjs/testing-library';
import { captureRenderError } from './captureRenderError';
import { createRenderer } from './createRenderer';

export interface PortalTestConfig {
  /**
   * Renders a popup root, open or closed, whose portal contains `children` directly.
   */
  createComponent: (children: () => JSX.Element, open: boolean) => JSX.Element;
}

/**
 * Behavior shared by the popup portal parts.
 */
export function portalConformanceTests(config: PortalTestConfig) {
  describe('Portal conformance', () => {
    const { render } = createRenderer();

    it.each([
      { name: 'renders its container and content while open', open: true },
      { name: 'renders nothing while closed', open: false },
    ])('$name', async ({ open }) => {
      await render(() => config.createComponent(() => <span>portal content</span>, open));

      expect(document.querySelector('[data-base-ui-portal]') !== null).toBe(open);
      expect(screen.queryByText('portal content') !== null).toBe(open);
    });

    it('reports an error thrown while its content mounts to the enclosing error boundary', async () => {
      const error = new Error('portal content failed to mount');
      function ThrowingContent(): JSX.Element {
        throw error;
      }
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        const rethrow = await captureRenderError(() =>
          config.createComponent(() => <ThrowingContent />, true),
        );
        expect(rethrow).toThrow(error);
      } finally {
        errorSpy.mockRestore();
      }
    });

    it('unmounts cleanly after content inside a Show throws while mounting', async () => {
      function ThrowingContent(): JSX.Element {
        throw new Error('portal content failed to mount');
      }
      const { unmount } = renderUnmanaged(() => (
        <Errored fallback={(error) => <p data-testid="caught">{(error() as Error).message}</p>}>
          {config.createComponent(
            () => (
              <Show when>
                <ThrowingContent />
              </Show>
            ),
            true,
          )}
        </Errored>
      ));
      flush();
      await Promise.resolve();
      expect(screen.getByTestId('caught')).toHaveTextContent('portal content failed to mount');

      // Without the portal resolving its children, `<Portal>` keeps a cleanup that removes
      // markers it never inserted and throws `NotFoundError` here (#19).
      expect(() => unmount()).not.toThrow();
    });
  });
}
