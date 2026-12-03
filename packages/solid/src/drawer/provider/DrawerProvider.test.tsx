import { renderWithProps, createRenderer, isJSDOM } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';

import { flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import { fireEvent, render, screen } from '@solidjs/testing-library';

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

describe('<Drawer.Provider />', () => {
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

  const { render: renderUpstream } = createRenderer();

  it('stays active until every open drawer is closed or removed', async () => {
    const { setProps } = await renderWithProps(renderUpstream, MultipleDrawers, {
      firstOpen: false,
      secondOpen: false,
      showSecond: true,
    });
    const background = screen.getByTestId('background');

    expect(background).toHaveAttribute('data-inactive', '');

    await setProps({ firstOpen: true, secondOpen: false, showSecond: true });
    expect(background).toHaveAttribute('data-active', '');

    await setProps({ firstOpen: false, secondOpen: true, showSecond: true });
    expect(background).toHaveAttribute('data-active', '');

    await setProps({ firstOpen: false, secondOpen: true, showSecond: false });
    expect(background).toHaveAttribute('data-inactive', '');
  });

  it('ignores redundant registry updates without disturbing active state', async () => {
    const { user } = await renderUpstream(() => (
      <Drawer.Provider>
        <Drawer.IndentBackground data-testid="background" />
        <ProviderControls />
      </Drawer.Provider>
    ));
    const background = screen.getByTestId('background');

    await user.click(screen.getByRole('button', { name: 'Register open' }));
    expect(background).toHaveAttribute('data-active', '');

    await user.click(screen.getByRole('button', { name: 'Register open' }));
    await user.click(screen.getByRole('button', { name: 'Remove missing' }));
    expect(background).toHaveAttribute('data-active', '');

    await user.click(screen.getByRole('button', { name: 'Register closed' }));
    expect(background).toHaveAttribute('data-inactive', '');

    await user.click(screen.getByRole('button', { name: 'Remove registered' }));
    await user.click(screen.getByRole('button', { name: 'Remove registered' }));
    expect(background).toHaveAttribute('data-inactive', '');
  });

  it('synchronizes and restores visual state on Drawer.Indent', async () => {
    const { user, setProps } = await renderWithProps(renderUpstream, VisualStateCase, {
      showIndent: true,
    });
    const indent = screen.getByTestId('indent');

    await user.click(screen.getByRole('button', { name: 'Set visual state' }));
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0.5');
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('120px');

    await user.click(screen.getByRole('button', { name: 'Clear progress' }));
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('120px');

    await user.click(screen.getByRole('button', { name: 'Clear height' }));
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('');

    await user.click(screen.getByRole('button', { name: 'Set invalid visual state' }));
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('');

    await user.click(screen.getByRole('button', { name: 'Set visual state' }));
    await setProps({ showIndent: false });
    expect(indent.style.getPropertyValue('--drawer-swipe-progress')).toBe('0');
    expect(indent.style.getPropertyValue('--drawer-height')).toBe('');
  });

  it('allows indent parts to render without a provider', async () => {
    await renderUpstream(() => (
      <>
        <Drawer.Indent data-testid="indent" />
        <Drawer.IndentBackground data-testid="background" />
      </>
    ));

    expect(screen.getByTestId('indent')).toHaveAttribute('data-inactive', '');
    expect(screen.getByTestId('background')).toHaveAttribute('data-inactive', '');
  });
});

const manualDrawer = {};

const missingDrawer = {};

function ProviderControls() {
  const context = useDrawerProviderContext();

  if (!context) {
    return null;
  }

  return (
    <>
      <button onClick={() => context.setDrawerOpen(manualDrawer, true)}>Register open</button>
      <button onClick={() => context.setDrawerOpen(manualDrawer, false)}>Register closed</button>
      <button onClick={() => context.removeDrawer(manualDrawer)}>Remove registered</button>
      <button onClick={() => context.removeDrawer(missingDrawer)}>Remove missing</button>
      <button
        onClick={() => context.visualStateStore.set({ swipeProgress: 0.5, frontmostHeight: 120 })}
      >
        Set visual state
      </button>
      <button onClick={() => context.visualStateStore.set({ swipeProgress: 0 })}>
        Clear progress
      </button>
      <button onClick={() => context.visualStateStore.set({ frontmostHeight: 0 })}>
        Clear height
      </button>
      <button
        onClick={() =>
          context.visualStateStore.set({ swipeProgress: Number.NaN, frontmostHeight: Infinity })
        }
      >
        Set invalid visual state
      </button>
    </>
  );
}

function MultipleDrawers(props: { firstOpen: boolean; secondOpen: boolean; showSecond: boolean }) {
  return (
    <Drawer.Provider>
      <Drawer.IndentBackground data-testid="background" />
      <Drawer.Root open={props.firstOpen}>First drawer</Drawer.Root>
      {props.showSecond && <Drawer.Root open={props.secondOpen}>Second drawer</Drawer.Root>}
    </Drawer.Provider>
  );
}

function VisualStateCase(props: { showIndent: boolean }) {
  return (
    <Drawer.Provider>
      {props.showIndent && <Drawer.Indent data-testid="indent" />}
      <ProviderControls />
    </Drawer.Provider>
  );
}
