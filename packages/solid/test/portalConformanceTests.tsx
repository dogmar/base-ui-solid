import type { JSX } from '@solidjs/web';
import { describe, expect, it, vi } from 'vitest';
import { captureRenderError } from './captureRenderError';

export interface PortalTestConfig {
  /**
   * Renders an open popup root whose portal contains `children` directly.
   */
  createComponent: (children: () => JSX.Element) => JSX.Element;
}

/**
 * Behavior shared by the popup portal parts.
 */
export function portalConformanceTests(config: PortalTestConfig) {
  describe('Portal conformance', () => {
    it('reports an error thrown while its content mounts to the enclosing error boundary', async () => {
      const error = new Error('portal content failed to mount');
      function ThrowingContent(): JSX.Element {
        throw error;
      }
      const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      try {
        const rethrow = await captureRenderError(() =>
          config.createComponent(() => <ThrowingContent />),
        );
        expect(rethrow).toThrow(error);
      } finally {
        errorSpy.mockRestore();
      }
    });
  });
}
