import { describe, expect, it, vi } from 'vitest';
import { Errored, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Tooltip } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Tooltip.Popup />', () => {
  it('should render the children', async () => {
    render(() => (
      <Tooltip.Root open>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    expect(screen.getByText('Content')).not.toBe(null);
  });

  it('applies data-open and popup data attributes while open', async () => {
    render(() => (
      <Tooltip.Root open>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup data-testid="popup">Content</Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    const popup = screen.getByTestId('popup');
    expect(popup).toHaveAttribute('data-open');
    expect(popup).toHaveAttribute('data-side', 'top');
    expect(popup).toHaveAttribute('data-align', 'center');
  });

  it('reports a descriptive error when rendered outside <Tooltip.Positioner>', async () => {
    // The error reaches the nearest `<Errored>` boundary, as React's would reach its error
    // boundary. Without a boundary it is thrown out of `render`, as in React.
    const { unmount } = render(() => (
      <Errored fallback={(error) => <p data-testid="error">{(error() as Error).message}</p>}>
        <Tooltip.Root open>
          <Tooltip.Portal>
            <Tooltip.Popup />
          </Tooltip.Portal>
        </Tooltip.Root>
      </Errored>
    ));
    await settle();

    expect(screen.getByTestId('error')).toHaveTextContent(
      'Base UI: TooltipPositionerContext is missing. TooltipPositioner parts must be placed within <Tooltip.Positioner>.',
    );
    // The portal inserted nothing, so its cleanup must not try to remove anything.
    expect(() => unmount()).not.toThrow();
  });
});
