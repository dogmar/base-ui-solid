import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Drawer } from '..';
import { useDrawerProviderContext } from './DrawerProviderContext';

// Test files don't load Node types.
interface NodeProcess {
  getBuiltinModule(id: 'node:v8'): { setFlagsFromString: (flags: string) => void };
  getBuiltinModule(id: 'node:vm'): { runInNewContext: (code: string) => () => void };
}

async function collectGarbage() {
  const nodeProcess = process as unknown as NodeProcess;
  nodeProcess.getBuiltinModule('node:v8').setFlagsFromString('--expose-gc');
  const gc = nodeProcess.getBuiltinModule('node:vm').runInNewContext('gc');

  for (let i = 0; i < 3; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((resolve) => {
      setTimeout(resolve);
    });
    gc();
  }
}

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Drawer.Provider />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('stays active until every open drawer is closed', async () => {
    render(() => (
      <Drawer.Provider>
        <Drawer.Indent data-testid="indent">App</Drawer.Indent>
        <Drawer.Root disablePointerDismissal>
          <Drawer.Trigger data-testid="trigger-1">Open 1</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close data-testid="close-1">Close 1</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
        <Drawer.Root disablePointerDismissal>
          <Drawer.Trigger data-testid="trigger-2">Open 2</Drawer.Trigger>
          <Drawer.Portal>
            <Drawer.Viewport>
              <Drawer.Popup>
                <Drawer.Close data-testid="close-2">Close 2</Drawer.Close>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </Drawer.Provider>
    ));
    await settle();

    const indent = screen.getByTestId('indent');
    expect(indent).toHaveAttribute('data-inactive');

    fireEvent.click(screen.getByTestId('trigger-1'));
    await settle();
    fireEvent.click(screen.getByTestId('trigger-2'));
    await settle();

    expect(indent).toHaveAttribute('data-active');

    fireEvent.click(screen.getByTestId('close-1'));
    await settle();

    expect(indent).toHaveAttribute('data-active');

    fireEvent.click(screen.getByTestId('close-2'));
    await settle();

    expect(indent).toHaveAttribute('data-inactive');
  });

  // Forcing GC needs V8 access through Node, so this only runs in jsdom.
  it.skipIf(!isJSDOM)('releases closed drawers once they are removed', async () => {
    const drawerRefs: WeakRef<object>[] = [];

    function RegisterClosedDrawers(): JSX.Element {
      const context = useDrawerProviderContext()!;
      return (
        <button
          type="button"
          onClick={() => {
            for (let i = 0; i < 10; i += 1) {
              const drawer = {};
              drawerRefs.push(new WeakRef(drawer));
              context.setDrawerOpen(drawer, false);
              context.removeDrawer(drawer);
            }
          }}
        >
          Register closed drawers
        </button>
      );
    }

    render(() => (
      <Drawer.Provider>
        <RegisterClosedDrawers />
      </Drawer.Provider>
    ));
    await settle();

    fireEvent.click(screen.getByRole('button', { name: 'Register closed drawers' }));
    await settle();
    expect(drawerRefs).toHaveLength(10);

    await collectGarbage();

    expect(drawerRefs.filter((ref) => ref.deref() !== undefined)).toHaveLength(0);
  });
});
