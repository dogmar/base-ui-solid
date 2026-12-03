import type { JSX } from '@solidjs/web';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@solidjs/testing-library';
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
  });
}
