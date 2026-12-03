import { renderToString } from '@solidjs/web';
import type { JSX } from '@solidjs/web';

/**
 * Server-renders `render` and returns the HTML along with everything Solid logged through
 * `console.warn`/`console.error` during the render (its dev diagnostics, such as `[SERVER_WRITE]`).
 */
export function renderCollectingDiagnostics(render: () => JSX.Element) {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  try {
    const html = renderToString(render);
    const diagnostics = [...warn.mock.calls, ...error.mock.calls].map((args) =>
      args.map(String).join(' '),
    );
    return { html, diagnostics };
  } finally {
    warn.mockRestore();
    error.mockRestore();
  }
}
