import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Drawer } from '..';
import { REASONS } from '../../internals/reasons';

// The CloseWatcher integration is Android-only (Chromium back gesture).
vi.mock('../../base-utils/platform', async () => {
  const actual = await vi.importActual<typeof import('../../base-utils/platform')>(
    '../../base-utils/platform',
  );

  return {
    ...actual,
    platform: {
      ...actual.platform,
      os: { ...actual.platform.os, android: true },
    },
  };
});

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Drawer.Root /> CloseWatcher', () => {
  class CloseWatcherStub extends EventTarget {
    static instances: CloseWatcherStub[] = [];

    active = true;

    constructor() {
      super();
      CloseWatcherStub.instances.push(this);
    }

    destroy() {
      this.active = false;
    }

    // Mirrors the browser: `cancel` fires first and can only be prevented while the page has
    // history-action activation; otherwise the watcher is destroyed before `close` fires.
    requestClose(cancelable: boolean) {
      if (!this.active) {
        return;
      }

      const cancelEvent = new Event('cancel', { cancelable });
      this.dispatchEvent(cancelEvent);
      if (cancelEvent.defaultPrevented) {
        return;
      }

      this.destroy();
      this.dispatchEvent(new Event('close'));
    }
  }

  const win = window as Window & { CloseWatcher?: unknown | undefined };
  const originalCloseWatcher = win.CloseWatcher;

  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    CloseWatcherStub.instances = [];
    win.CloseWatcher = CloseWatcherStub;
  });

  afterEach(() => {
    win.CloseWatcher = originalCloseWatcher;
  });

  function TestDrawer(props: Omit<Drawer.Root.Props, 'children'> & { children?: JSX.Element }) {
    return (
      <Drawer.Root {...props}>
        <Drawer.Portal>
          <Drawer.Viewport>
            <Drawer.Popup>{props.children ?? 'Drawer'}</Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    );
  }

  function currentWatcher() {
    return CloseWatcherStub.instances[CloseWatcherStub.instances.length - 1];
  }

  async function requestClose(cancelable = true) {
    currentWatcher().requestClose(cancelable);
    await settle();
  }

  it('closes when the watcher requests a close', async () => {
    const handleOpenChange = vi.fn();
    render(() => <TestDrawer defaultOpen onOpenChange={handleOpenChange} />);
    await settle();

    await requestClose();

    expect(handleOpenChange).toHaveBeenCalledExactlyOnceWith(
      false,
      expect.objectContaining({ reason: REASONS.closeWatcher }),
    );
    expect(screen.queryByRole('dialog')).toBe(null);
    expect(currentWatcher().active).toBe(false);
  });

  it('keeps the same watcher active when a cancelable close request is canceled', async () => {
    let shouldCancel = true;
    const handleOpenChange = vi.fn((_open: boolean, details: Drawer.Root.ChangeEventDetails) => {
      if (shouldCancel) {
        details.cancel();
      }
    });
    render(() => <TestDrawer defaultOpen onOpenChange={handleOpenChange} />);
    await settle();
    const watcher = currentWatcher();
    const instanceCount = CloseWatcherStub.instances.length;

    await requestClose();

    expect(handleOpenChange).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog')).not.toBe(null);
    expect(CloseWatcherStub.instances).toHaveLength(instanceCount);
    expect(watcher.active).toBe(true);

    shouldCancel = false;
    await requestClose();

    expect(handleOpenChange).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBe(null);
    expect(watcher.active).toBe(false);
  });

  it('closes on a close request that cannot be prevented even if onOpenChange cancels it', async () => {
    const handleOpenChange = vi.fn((_open: boolean, details: Drawer.Root.ChangeEventDetails) => {
      details.cancel();
    });
    render(() => <TestDrawer defaultOpen onOpenChange={handleOpenChange} />);
    await settle();

    await requestClose(false);

    expect(handleOpenChange).toHaveBeenCalledTimes(1);
    const details = handleOpenChange.mock.calls[0][1];
    expect((details.event as Event).cancelable).toBe(false);
    expect(details.isCanceled).toBe(false);
    expect(screen.queryByRole('dialog')).toBe(null);
    expect(currentWatcher().active).toBe(false);
  });

  it.each([{ controlled: false }, { controlled: true }])(
    'steps through content on back presses until one cannot be prevented (controlled: $controlled)',
    async ({ controlled }) => {
      function SteppedDrawer(): JSX.Element {
        const [open, setOpen] = createSignal(true);
        const [step, setStep] = createSignal(2);
        return (
          <TestDrawer
            defaultOpen
            open={controlled ? open() : undefined}
            onOpenChange={(nextOpen, details) => {
              if (step() > 0 && (details.event as Event).cancelable) {
                details.cancel();
                setStep(step() - 1);
                return;
              }
              setOpen(nextOpen);
            }}
          >
            step {step()}
          </TestDrawer>
        );
      }

      render(() => <SteppedDrawer />);
      await settle();
      const watcher = currentWatcher();
      const instanceCount = CloseWatcherStub.instances.length;

      await requestClose();
      expect(screen.getByRole('dialog')).toHaveTextContent('step 1');
      expect(CloseWatcherStub.instances).toHaveLength(instanceCount);
      expect(watcher.active).toBe(true);

      await requestClose(false);
      expect(screen.queryByRole('dialog')).toBe(null);
      expect(watcher.active).toBe(false);
    },
  );

  it('destroys the watcher on unmount', async () => {
    const handleOpenChange = vi.fn((_open: boolean, details: Drawer.Root.ChangeEventDetails) => {
      details.cancel();
    });
    const { unmount } = render(() => <TestDrawer defaultOpen onOpenChange={handleOpenChange} />);
    await settle();
    const watcher = currentWatcher();

    await requestClose();
    expect(watcher.active).toBe(true);

    unmount();
    expect(watcher.active).toBe(false);
  });
});
