import { describe, expect, it } from 'vitest';
import { Errored, flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Popover } from '..';

describe('<Popover.Portal />', () => {
  it('unmounts cleanly after a portalled child throws under an error boundary', async () => {
    // A part outside its required context throws while the portal renders it. The portal must
    // not have inserted anything, so unmounting removes nothing it doesn't own.
    const { unmount } = render(() => (
      <Errored fallback={(error) => <p data-testid="error">{(error() as Error).message}</p>}>
        <Popover.Root open>
          <Popover.Portal>
            <Popover.Popup />
          </Popover.Portal>
        </Popover.Root>
      </Errored>
    ));
    flush();
    await Promise.resolve();

    expect(screen.getByTestId('error')).toHaveTextContent('Base UI:');
    expect(() => unmount()).not.toThrow();
  });
});
