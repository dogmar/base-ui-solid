import { describe, it, expect, vi } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { isJSDOM } from '#test-utils';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function Test(props: { submenuTriggerProps?: Menu.SubmenuTrigger.Props }) {
  return (
    <Menu.Root>
      <Menu.Trigger>Open menu</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="parent-menu">
            <Menu.SubmenuRoot>
              <Menu.SubmenuTrigger data-testid="submenu-trigger" {...props.submenuTriggerProps}>
                More
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner>
                  <Menu.Popup data-testid="submenu">
                    <Menu.Item>Alpha</Menu.Item>
                    <Menu.Item>Beta</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

/**
 * Presses an element the way Chrome performs a screen reader activation (TalkBack, VoiceOver,
 * NVDA): a zero-pressure 1x1 mouse press with no buttons, followed by a `detail: 0` click.
 */
function pressWithScreenReader(element: Element) {
  const pointerInit = { pointerType: 'mouse', width: 1, height: 1, pressure: 0 };
  fireEvent.pointerDown(element, { ...pointerInit, detail: 0, buttons: 0 });
  fireEvent.mouseDown(element, { detail: 0 });
  fireEvent.pointerUp(element, pointerInit);
  fireEvent.mouseUp(element, { detail: 0 });
  fireEvent.click(element, { detail: 0 });
}

function fireScreenReaderMouseDown(element: Element) {
  fireEvent.pointerDown(element, {
    pointerType: 'mouse',
    width: 1,
    height: 1,
    pressure: 0,
    detail: 0,
    buttons: 0,
  });
  fireEvent.mouseDown(element, { detail: 0 });
}

async function waitForFrames(count = 2) {
  for (let i = 0; i < count; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => resolve());
    });
    // eslint-disable-next-line no-await-in-loop
    await flushMicrotasks();
  }
}

// `isVirtualPointerEvent` returns `false` under jsdom, so the virtual press cannot be detected
// there. The two filtering-dependent upstream tests (filterable submenu opened by a screen reader
// press) are left out: like this whole suite they only run in a real browser.
describe.skipIf(isJSDOM)('<Menu.SubmenuTrigger /> with a screen reader press', () => {
  it('toggles the submenu on repeated screen reader activation with the default `openOnHover`', async () => {
    const user = userEvent.setup();
    render(() => <Test />);
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await flushMicrotasks();
    const submenuTrigger = await screen.findByTestId('submenu-trigger');

    pressWithScreenReader(submenuTrigger);
    await flushMicrotasks();

    // Let opening focus settle before activating again.
    await screen.findByTestId('submenu');
    await waitForFrames();

    pressWithScreenReader(submenuTrigger);
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu')).toBe(null);
    });
    expect(screen.getByTestId('parent-menu')).not.toBe(null);
    await waitForFrames();

    pressWithScreenReader(submenuTrigger);
    await flushMicrotasks();

    expect(await screen.findByTestId('submenu')).not.toBe(null);
    await waitForFrames();
    expect(screen.getByTestId('parent-menu')).not.toBe(null);
  });

  it('does not close the submenu on the trailing click of a screen reader press with `openOnHover={false}`', async () => {
    const user = userEvent.setup();
    render(() => <Test submenuTriggerProps={{ openOnHover: false }} />);
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await flushMicrotasks();
    const submenuTrigger = await screen.findByTestId('submenu-trigger');

    fireScreenReaderMouseDown(submenuTrigger);
    await flushMicrotasks();

    await screen.findByTestId('submenu');

    // The trailing click must not toggle the freshly opened submenu closed.
    fireEvent.click(submenuTrigger, { detail: 0 });
    await waitForFrames();

    expect(screen.queryByTestId('submenu')).not.toBe(null);
  });

  it('opens on a screen reader press without waiting a frame', async () => {
    const user = userEvent.setup();
    render(() => <Test />);
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await flushMicrotasks();
    const submenuTrigger = await screen.findByTestId('submenu-trigger');

    fireScreenReaderMouseDown(submenuTrigger);
    await flushMicrotasks();

    // The reader re-syncs focus to its cursor right after the press, so the open cannot wait.
    expect(screen.queryByTestId('submenu')).not.toBe(null);
  });

  it('reports the trigger, not a pressed descendant, as the opener', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    render(() => (
      <Menu.Root>
        <Menu.Trigger>Open menu</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot onOpenChange={onOpenChange}>
                <Menu.SubmenuTrigger data-testid="submenu-trigger">
                  More <span data-testid="icon">▸</span>
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>Alpha</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await flushMicrotasks();
    const submenuTrigger = await screen.findByTestId('submenu-trigger');

    pressWithScreenReader(screen.getByTestId('icon'));
    await flushMicrotasks();

    await screen.findByTestId('submenu');
    expect(onOpenChange).toHaveBeenCalledWith(
      true,
      expect.objectContaining({ trigger: submenuTrigger }),
    );
  });

  it('ignores an ordinary mouse press with the default `openOnHover`', async () => {
    const user = userEvent.setup();
    render(() => <Test />);
    await flushMicrotasks();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await flushMicrotasks();
    const submenuTrigger = await screen.findByTestId('submenu-trigger');

    // A real mouse press has a pressed button even when it reports no pressure.
    fireEvent.pointerDown(submenuTrigger, {
      pointerType: 'mouse',
      width: 1,
      height: 1,
      pressure: 0,
      detail: 0,
      buttons: 1,
    });
    fireEvent.mouseDown(submenuTrigger);
    fireEvent.click(submenuTrigger, { detail: 1 });

    await waitForFrames();

    expect(screen.queryByTestId('submenu')).toBe(null);
  });
  it('opens a filterable submenu from a filterable parent and focuses its input', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Share</Menu.Item>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
                      <Menu.Portal>
                        <Menu.Positioner>
                          <Menu.Popup data-testid="submenu">
                            <Menu.Input aria-label="Filter more" />
                            <Menu.List>
                              <Menu.Item>Alpha</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    await waitFor(() => {
      expect(screen.getByRole('searchbox', { name: 'Filter actions' })).toHaveFocus();
    });
    const submenuTrigger = screen.getByTestId('submenu-trigger');

    pressWithScreenReader(submenuTrigger);

    expect(await screen.findByTestId('submenu')).not.toBe(null);
    await waitFor(() => {
      expect(screen.getByRole('searchbox', { name: 'Filter more' })).toHaveFocus();
    });
  });

  it('keeps focus in a kept-mounted filterable submenu opened by a screen reader press', async () => {
    render(() => (
      <Menu.FilterProvider>
        <Menu.Root defaultOpen>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal keepMounted>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter actions" />
                <Menu.List>
                  <Menu.Item>Share</Menu.Item>
                  <Menu.FilterProvider>
                    <Menu.SubmenuRoot>
                      <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
                      <Menu.Portal keepMounted>
                        <Menu.Positioner>
                          <Menu.Popup data-testid="submenu">
                            <Menu.Input aria-label="Filter more" />
                            <Menu.List>
                              <Menu.Item>Alpha</Menu.Item>
                            </Menu.List>
                          </Menu.Popup>
                        </Menu.Positioner>
                      </Menu.Portal>
                    </Menu.SubmenuRoot>
                  </Menu.FilterProvider>
                </Menu.List>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    await waitFor(() => {
      expect(screen.getByRole('searchbox', { name: 'Filter actions' })).toHaveFocus();
    });

    pressWithScreenReader(screen.getByTestId('submenu-trigger'));

    await waitFor(() => {
      expect(screen.getByRole('searchbox', { name: 'Filter more' })).toHaveFocus();
    });
    // The stale return-focus cleanup must not pull focus back to the parent input.
    await waitForFrames();
    expect(screen.getByRole('searchbox', { name: 'Filter more' })).toHaveFocus();
  });
});
