import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Tooltip } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Tooltip.Viewport />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders its children in the current container', async () => {
    render(() => (
      <Tooltip.Root open>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport data-testid="viewport">
                <span data-testid="content">Content</span>
              </Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const content = screen.getByTestId('content');
    expect(viewport).toContainElement(content);
    expect(content.parentElement).toHaveAttribute('data-current');
    expect(viewport.querySelector('[data-previous]')).toBe(null);
  });

  it('shows the content of the trigger that opened it after switching triggers', async () => {
    const handle = Tooltip.createHandle<string>();

    render(() => (
      <div>
        <Tooltip.Trigger handle={handle} delay={0} payload="First">
          First
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} delay={0} payload="Second">
          Second
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(arg: { payload: string | undefined }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>
                  <Tooltip.Viewport data-testid="viewport">
                    <span data-testid="content">{arg.payload}</span>
                  </Tooltip.Viewport>
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </div>
    ));
    await settle();

    screen.getByRole('button', { name: 'First' }).focus();
    await waitFor(() => {
      expect(screen.getByTestId('viewport').textContent).toBe('First');
    });

    screen.getByRole('button', { name: 'Second' }).focus();
    await waitFor(() => {
      expect(screen.getByTestId('viewport').querySelector('[data-current]')?.textContent).toBe(
        'Second',
      );
    });
  });
});
