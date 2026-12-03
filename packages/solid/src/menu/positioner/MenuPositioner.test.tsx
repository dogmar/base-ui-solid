import { createEffect, createSignal, flush } from 'solid-js';
import { ContextMenu } from '@base-ui/solid/context-menu';
import { Menubar } from '@base-ui/solid/menubar';
import { Popover } from '@base-ui/solid/popover';
import {
  resetBrowserPointer,
  captureRenderError,
  positionerConformanceTests,
  createRenderer,
  isJSDOM,
  describeConformance,
} from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { DROPDOWN_COLLISION_AVOIDANCE, POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import { useMenuRootContext } from '../root/MenuRootContext';
import { usePopoverRootContext } from '../../popover/root/PopoverRootContext';
import { getMenuTreeEvents } from '../utils/menuTreeEvents';
import type { MenuNodeOpenChangeDetails } from '../utils/menuTreeEvents';
import type { RefObject } from '../../solid-utils/refs';
import { Menu } from '..';
import { REASONS } from '../../internals/reasons';
import { createRef } from '../../solid-utils/refs';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

const useAnchorPositioningSpy = vi.hoisted(() => vi.fn());

vi.mock('../../internals/useAnchorPositioning', async () => {
  const actual = await vi.importActual<typeof import('../../internals/useAnchorPositioning')>(
    '../../internals/useAnchorPositioning',
  );

  return {
    ...actual,
    useAnchorPositioning: ((...args: Parameters<typeof actual.useAnchorPositioning>) => {
      useAnchorPositioningSpy(...args);
      return actual.useAnchorPositioning(...args);
    }) satisfies typeof actual.useAnchorPositioning,
  };
});

describe('<Menu.Positioner />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a presentation element with side and align data attributes', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner data-testid="positioner" side="bottom" align="start">
            <Menu.Popup>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('role', 'presentation');
    expect(positioner).toHaveAttribute('data-open');
    expect(positioner).toHaveAttribute('data-side', 'bottom');
    expect(positioner).toHaveAttribute('data-align', 'start');
  });

  it('uses inline-end side for submenus by default', async () => {
    render(() => (
      <Menu.Root defaultOpen>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen>
                <Menu.SubmenuTrigger data-testid="submenu-trigger">More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner data-testid="submenu-positioner">
                    <Menu.Popup>
                      <Menu.Item>2.1</Menu.Item>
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

    const submenuPositioner = screen.getByTestId('submenu-positioner');
    expect(submenuPositioner).toHaveAttribute('data-side', 'inline-end');
    expect(submenuPositioner).toHaveAttribute('data-align', 'start');
  });

  it('closes an open submenu with a sibling reason when its controlled parent closes', async () => {
    const onSubmenuOpenChange = vi.fn();
    const [open, setOpen] = createSignal(true);

    render(() => (
      <Menu.Root open={open()}>
        <Menu.Trigger>Open</Menu.Trigger>
        <Menu.Portal keepMounted>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot defaultOpen onOpenChange={onSubmenuOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu-popup" />
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();
    expect(screen.queryByTestId('submenu-popup')).not.toBe(null);

    setOpen(false);
    await flushMicrotasks();

    await waitFor(() => {
      expect(onSubmenuOpenChange.mock.lastCall?.[0]).toBe(false);
    });
    expect(onSubmenuOpenChange.mock.lastCall?.[1].reason).toBe('sibling-open');
  });

  it('closes an open submenu with imperativeAction when the parent closes through actionsRef', async () => {
    const actionsRef = createRef<Menu.Root.Actions>();
    const onSubmenuOpenChange = vi.fn();
    const user = userEvent.setup();
    render(() => (
      <Menu.Root actionsRef={actionsRef}>
        <Menu.Trigger>Menu</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.SubmenuRoot onOpenChange={onSubmenuOpenChange}>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu-popup">
                      <Menu.Item>Item</Menu.Item>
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

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await flushMicrotasks();
    await user.click(await screen.findByRole('menuitem', { name: 'More' }));
    await flushMicrotasks();
    await screen.findByTestId('submenu-popup');
    onSubmenuOpenChange.mockClear();

    actionsRef.current!.close();
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBe(null);
    });
    expect(onSubmenuOpenChange).toHaveBeenCalledTimes(1);
    expect(onSubmenuOpenChange.mock.calls[0][0]).toBe(false);
    expect(onSubmenuOpenChange.mock.calls[0][1].reason).toBe(REASONS.imperativeAction);
  });

  describeConformance(
    (props) => <Menu.Positioner {...props} />,
    () => ({
      render: (node) => {
        return render(() => (
          <Menu.Root open>
            <Menu.Portal>{node()}</Menu.Portal>
          </Menu.Root>
        ));
      },
      refInstanceof: window.HTMLDivElement,
    }),
  );

  it('throws when rendered outside Menu.Portal', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Menu.Root open>
            <Menu.Positioner />
          </Menu.Root>
        )),
      ).toThrow('Base UI: <Menu.Portal> is missing.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('prop: anchor', () => {
      it('should be placed at the specified position', async () => {
        const boundingRect = {
          x: 200,
          y: 100,
          top: 100,
          left: 200,
          bottom: 100,
          right: 200,
          height: 0,
          width: 0,
          toJSON: () => {},
        };

        const virtualElement = { getBoundingClientRect: () => boundingRect };

        await renderUpstream(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner
                side="bottom"
                align="start"
                anchor={virtualElement}
                arrowPadding={0}
                data-testid="positioner"
              >
                <Menu.Popup>
                  <Menu.Item>1</Menu.Item>
                  <Menu.Item>2</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const positioner = screen.getByTestId('positioner');
        expect(positioner.style.getPropertyValue('transform')).toBe(`translate(200px, 100px)`);
      });

      it('should accept a non-memoized function as an anchor', async () => {
        function TestComponent() {
          return (
            <div style={{ margin: '50px' }}>
              <Menu.Root open>
                <Menu.Portal>
                  <Menu.Positioner
                    side="bottom"
                    align="start"
                    anchor={() => null}
                    arrowPadding={0}
                    data-testid="positioner"
                  >
                    <Menu.Popup>
                      <Menu.Item>1</Menu.Item>
                      <Menu.Item>2</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            </div>
          );
        }

        await renderUpstream(() => <TestComponent />);

        expect(screen.getByTestId('positioner')).toBeInTheDocument();
        expect(screen.getAllByRole('menuitem')).toHaveLength(2);
      });
    });

    describe('prop: keepMounted', () => {
      it('when keepMounted=true, should keep the content mounted when closed', async () => {
        const { userEvent: user } = await import('vitest/browser');

        await renderUpstream(() => (
          <Menu.Root modal={false}>
            <Menu.Trigger>Toggle</Menu.Trigger>
            <Menu.Portal keepMounted>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>1</Menu.Item>
                  <Menu.Item>2</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const trigger = screen.getByRole('button', { name: 'Toggle' });

        expect(screen.queryByRole('menu', { hidden: true })).not.toBe(null);
        expect(screen.queryByRole('menu', { hidden: true })).toBeInaccessible();

        await user.click(trigger, { delay: 20 });
        await waitFor(() => {
          expect(screen.queryByRole('menu', { hidden: false })).not.toBe(null);
        });
        expect(screen.queryByRole('menu', { hidden: false })).not.toBeInaccessible();

        await user.click(trigger, { delay: 20 });
        await waitFor(() => {
          expect(screen.queryByRole('menu', { hidden: true })).not.toBe(null);
        });
        await waitFor(() => {
          expect(screen.queryByRole('menu', { hidden: true })).toBeInaccessible();
        });
      });

      it('when keepMounted=false, should unmount the content when closed', async () => {
        const { userEvent: user } = await import('vitest/browser');

        await renderUpstream(() => (
          <Menu.Root modal={false}>
            <Menu.Trigger>Toggle</Menu.Trigger>
            <Menu.Portal keepMounted={false}>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>1</Menu.Item>
                  <Menu.Item>2</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const trigger = screen.getByRole('button', { name: 'Toggle' });

        expect(screen.queryByRole('menu', { hidden: true })).toBe(null);

        await user.click(trigger, { delay: 20 });
        await flushMicrotasks();
        await waitFor(() => {
          expect(screen.queryByRole('menu', { hidden: false })).not.toBe(null);
        });
        expect(screen.queryByRole('menu', { hidden: false })).not.toBeInaccessible();

        await user.click(trigger, { delay: 20 });
        await waitFor(() => {
          expect(screen.queryByRole('menu', { hidden: true })).toBe(null);
        });
      });
    });
  });

  beforeEach(resetBrowserPointer);

  beforeEach(() => {
    useAnchorPositioningSpy.mockClear();
  });

  it('enables lazy flipping for a filter menu', async () => {
    await renderUpstream(() => (
      <Menu.FilterProvider>
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Input aria-label="Filter" />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </Menu.FilterProvider>
    ));

    // `'placement'` and not `true`: the filter menu locks the alignment as well as the side, so a
    // popup that flipped once does not jitter back while typing resizes it. Combobox stays on
    // `true` (side only), which is what it shipped with.
    expect(useAnchorPositioningSpy.mock.lastCall?.[0].lazyFlip).toBe('placement');
  });

  describe('collision avoidance', () => {
    function SubmenuApp(props: {
      collisionAvoidance?: Menu.Positioner.Props['collisionAvoidance'];
    }) {
      return (
        <Menu.Root open>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot open>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner data-testid="submenu-positioner" {...props}>
                      <Menu.Popup />
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      );
    }

    function lastCallFor(positioner: HTMLElement) {
      const calls = useAnchorPositioningSpy.mock.calls.filter(
        ([params]) => params.interactionStore.select('positionerElement') === positioner,
      );
      return calls[calls.length - 1]?.[0];
    }

    it('uses the dropdown default for a context menu', async () => {
      await renderUpstream(() => (
        <ContextMenu.Root>
          <ContextMenu.Trigger>Area</ContextMenu.Trigger>
          <ContextMenu.Portal keepMounted>
            <ContextMenu.Positioner data-testid="positioner">
              <ContextMenu.Popup />
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ));

      expect(lastCallFor(screen.getByTestId('positioner'))?.collisionAvoidance).toEqual(
        DROPDOWN_COLLISION_AVOIDANCE,
      );
    });

    it('uses the dropdown default for a menubar menu', async () => {
      await renderUpstream(() => (
        <Menubar>
          <Menu.Root open>
            <Menu.Trigger>File</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner data-testid="positioner">
                <Menu.Popup />
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ));

      expect(lastCallFor(screen.getByTestId('positioner'))?.collisionAvoidance).toEqual(
        DROPDOWN_COLLISION_AVOIDANCE,
      );
    });

    it('uses the popup default for a submenu', async () => {
      await renderUpstream(() => <SubmenuApp />);

      expect(lastCallFor(screen.getByTestId('submenu-positioner'))?.collisionAvoidance).toEqual(
        POPUP_COLLISION_AVOIDANCE,
      );
    });

    it('uses the collisionAvoidance prop over the default', async () => {
      const collisionAvoidance = { side: 'none', align: 'none' } as const;
      await renderUpstream(() => <SubmenuApp collisionAvoidance={collisionAvoidance} />);

      expect(lastCallFor(screen.getByTestId('submenu-positioner'))?.collisionAvoidance).toBe(
        collisionAvoidance,
      );
    });
  });

  it('leaves lazy flipping off for a plain menu', async () => {
    await renderUpstream(() => (
      <Menu.Root open>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup />
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    expect(useAnchorPositioningSpy.mock.lastCall?.[0].lazyFlip).toBe(false);
  });

  describe('layout viewport', () => {
    it('uses the layout viewport for a root context menu', async () => {
      await renderUpstream(() => (
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner>
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ));

      expect(useAnchorPositioningSpy.mock.lastCall?.[0].shift).toEqual({
        crossAxis: true,
        rootBoundary: 'layoutViewport',
      });
    });

    it('disables cross-axis shifting when side collision avoidance is flip', async () => {
      await renderUpstream(() => (
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner collisionAvoidance={{ side: 'flip' }}>
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ));

      expect(useAnchorPositioningSpy.mock.lastCall?.[0].shift).toEqual({
        crossAxis: false,
        rootBoundary: 'layoutViewport',
      });
    });

    it('preserves explicit context-menu placement and offsets', async () => {
      await renderUpstream(() => (
        <ContextMenu.Root open>
          <ContextMenu.Portal>
            <ContextMenu.Positioner side="right" align="center" sideOffset={11} alignOffset={13}>
              <ContextMenu.Popup>Popup</ContextMenu.Popup>
            </ContextMenu.Positioner>
          </ContextMenu.Portal>
        </ContextMenu.Root>
      ));

      expect(useAnchorPositioningSpy.mock.lastCall?.[0]).toMatchObject({
        side: 'right',
        align: 'center',
        sideOffset: 11,
        alignOffset: 13,
      });
    });

    it('uses the visual viewport for a context menu submenu', async () => {
      await renderUpstream(() => (
        <ContextMenu.Root open>
          <ContextMenu.SubmenuRoot defaultOpen>
            <ContextMenu.Portal>
              <ContextMenu.Positioner>
                <ContextMenu.Popup>Popup</ContextMenu.Popup>
              </ContextMenu.Positioner>
            </ContextMenu.Portal>
          </ContextMenu.SubmenuRoot>
        </ContextMenu.Root>
      ));

      expect(useAnchorPositioningSpy).toHaveBeenCalled();
      expect(useAnchorPositioningSpy.mock.lastCall?.[0].shift).toBe(undefined);
    });
  });

  describe.skipIf(isJSDOM)('prop: anchor', () => {
    it('should be placed near the specified element when a ref is passed', async () => {
      function TestComponent() {
        const anchor = createRef<HTMLDivElement | null>(null);

        return (
          <div style={{ margin: '50px' }}>
            <Menu.Root open>
              <Menu.Portal>
                <Menu.Positioner
                  side="bottom"
                  align="start"
                  anchor={anchor}
                  arrowPadding={0}
                  data-testid="positioner"
                >
                  <Menu.Popup>
                    <Menu.Item>1</Menu.Item>
                    <Menu.Item>2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <div
              data-testid="anchor"
              style={{ 'margin-top': '100px' }}
              ref={(node) => {
                anchor.current = node;
              }}
            />
          </div>
        );
      }

      await renderUpstream(() => <TestComponent />);

      const positioner = screen.getByTestId('positioner');
      const anchor = screen.getByTestId('anchor');

      const anchorPosition = anchor.getBoundingClientRect();

      await waitFor(() =>
        expect(positioner.style.getPropertyValue('transform')).toBe(
          `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
        ),
      );
    });

    it('should be placed near the specified element when an element is passed', async () => {
      function TestComponent() {
        const [anchor, setAnchor] = createSignal<HTMLDivElement | null>(null);
        const handleRef = (element: HTMLDivElement) => {
          setAnchor(element);
        };

        return (
          <div style={{ margin: '50px' }}>
            <Menu.Root open>
              <Menu.Portal>
                <Menu.Positioner
                  side="bottom"
                  align="start"
                  anchor={anchor()}
                  arrowPadding={0}
                  data-testid="positioner"
                >
                  <Menu.Popup>
                    <Menu.Item>1</Menu.Item>
                    <Menu.Item>2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <div data-testid="anchor" style={{ 'margin-top': '100px' }} ref={handleRef} />
          </div>
        );
      }

      await renderUpstream(() => <TestComponent />);

      const positioner = screen.getByTestId('positioner');
      const anchor = screen.getByTestId('anchor');

      const anchorPosition = anchor.getBoundingClientRect();

      await waitFor(() =>
        expect(positioner.style.getPropertyValue('transform')).toBe(
          `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
        ),
      );
    });

    it('should be placed near the specified element when a function returning an element is passed', async () => {
      function TestComponent() {
        const [anchor, setAnchor] = createSignal<HTMLDivElement | null>(null);
        const handleRef = (element: HTMLDivElement) => {
          setAnchor(element);
        };

        const getAnchor = anchor;

        return (
          <div style={{ margin: '50px' }}>
            <Menu.Root open>
              <Menu.Portal>
                <Menu.Positioner
                  side="bottom"
                  align="start"
                  anchor={getAnchor}
                  arrowPadding={0}
                  data-testid="positioner"
                >
                  <Menu.Popup>
                    <Menu.Item>1</Menu.Item>
                    <Menu.Item>2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <div data-testid="anchor" style={{ 'margin-top': '100px' }} ref={handleRef} />
          </div>
        );
      }

      await renderUpstream(() => <TestComponent />);

      const positioner = screen.getByTestId('positioner');
      const anchor = screen.getByTestId('anchor');

      const anchorPosition = anchor.getBoundingClientRect();

      await waitFor(() =>
        expect(positioner.style.getPropertyValue('transform')).toBe(
          `translate(${anchorPosition.left}px, ${anchorPosition.bottom}px)`,
        ),
      );
    });

    it('should react to the anchor changing from a ref to undefined and back', async () => {
      function TestComponent() {
        const anchorRef = createRef<HTMLDivElement | null>(null);
        const [currentAnchor, setCurrentAnchor] = createSignal<
          RefObject<HTMLDivElement | null> | undefined
        >(anchorRef);

        return (
          <div style={{ margin: '50px' }}>
            <button type="button" onClick={() => setCurrentAnchor(undefined)}>
              undefined
            </button>
            <button type="button" onClick={() => setCurrentAnchor(anchorRef)}>
              ref
            </button>
            <Menu.Root open>
              <Menu.Trigger>trigger</Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner
                  side="bottom"
                  align="start"
                  anchor={currentAnchor()}
                  arrowPadding={0}
                  data-testid="positioner"
                >
                  <Menu.Popup>
                    <Menu.Item>1</Menu.Item>
                    <Menu.Item>2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
            <div
              data-testid="anchor"
              style={{ 'margin-top': '100px', width: '10px', height: '10px' }}
              ref={(element) => {
                anchorRef.current = element;
              }}
            />
          </div>
        );
      }

      await renderUpstream(() => <TestComponent />);

      const positioner = screen.getByTestId('positioner');
      const anchorElement = screen.getByTestId('anchor');

      const setUndefinedButton = screen.getByRole('button', { name: 'undefined' });
      const setRefButton = screen.getByRole('button', { name: 'ref' });
      const trigger = screen.getByRole('button', { name: 'trigger' });

      let anchorRect = anchorElement.getBoundingClientRect();
      await flushMicrotasks();
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorRect.left}px, ${anchorRect.bottom}px)`,
      );

      await userEvent.click(setUndefinedButton);
      await flushMicrotasks();

      const triggerRect = trigger.getBoundingClientRect();
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${Math.floor(triggerRect.left)}px, ${triggerRect.bottom}px)`,
      );

      await userEvent.click(setRefButton);
      await flushMicrotasks();

      anchorRect = anchorElement.getBoundingClientRect();
      expect(positioner.style.getPropertyValue('transform')).toBe(
        `translate(${anchorRect.left}px, ${anchorRect.bottom}px)`,
      );
    });
  });

  const triggerStyle = { width: '72px', height: '36px' };

  const popupStyle = { width: '52px', height: '24px' };

  describe.skipIf(isJSDOM)('Menubar parent', () => {
    it('uses bottom as the default side when the menubar is horizontal', async () => {
      let side = 'none';

      await renderUpstream(() => (
        <Menubar>
          <Menu.Root open>
            <Menu.Trigger style={triggerStyle} render="div" nativeButton={false}>
              File
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner
                sideOffset={(data) => {
                  side = data.side;
                  return 0;
                }}
              >
                <Menu.Popup style={popupStyle}>Open</Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ));

      expect(side).toBe('bottom');
    });

    it('uses inline-end as the default side when the menubar is vertical', async () => {
      let side = 'none';

      await renderUpstream(() => (
        <Menubar orientation="vertical">
          <Menu.Root open>
            <Menu.Trigger style={triggerStyle} render="div" nativeButton={false}>
              File
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner
                sideOffset={(data) => {
                  side = data.side;
                  return 0;
                }}
              >
                <Menu.Popup style={popupStyle}>Open</Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        </Menubar>
      ));

      expect(side).toBe('inline-end');
    });
  });

  // StrictMode would run the emitting effect twice, so these tests render without it and count
  // every emission.
  describe('nodeOpenChange across popup families', () => {
    function MenuOpenChangeLog(props: { log: string[] }) {
      const { store } = useMenuRootContext();
      const tree = store.useState('popupTree');

      createEffect(tree, (currentTree) => {
        function handleMenuOpenChange(details: MenuNodeOpenChangeDetails) {
          const positionerMounted = document.querySelector('[data-testid="menu-positioner"]');
          const entry = `open=${details.open} parent=${details.parentNodeId ?? 'none'} positioner=${positionerMounted != null}`;
          props.log.push(entry);
        }

        const menuEvents = getMenuTreeEvents(currentTree);
        menuEvents.on('nodeOpenChange', handleMenuOpenChange);
        return () => {
          menuEvents.off('nodeOpenChange', handleMenuOpenChange);
        };
      });

      return null;
    }

    it('fires while the positioner is mounted for a menu nested in a popover', async () => {
      const log: string[] = [];
      let popoverNodeId: string | undefined;
      function CapturePopoverNodeId() {
        popoverNodeId = usePopoverRootContext().select('popupNodeId');
        return null;
      }
      const { user } = await renderUpstream(() => (
        <Popover.Root>
          <CapturePopoverNodeId />
          <Popover.Trigger>Popover</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Menu.Root>
                  <MenuOpenChangeLog log={log} />
                  <Menu.Trigger>Menu</Menu.Trigger>
                  <Menu.Portal>
                    <Menu.Positioner data-testid="menu-positioner">
                      <Menu.Popup>
                        <Menu.Item>Item</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      await user.click(screen.getByRole('button', { name: 'Popover' }));
      log.push('popover opened');
      await user.click(await screen.findByRole('button', { name: 'Menu' }));
      await screen.findByRole('menuitem', { name: 'Item' });
      log.push('menu opened');
      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('menu-positioner')).toBe(null);
      });
      log.push('menu closed');

      expect(popoverNodeId).toEqual(expect.any(String));
      expect(log).toEqual([
        'popover opened',
        `open=true parent=${popoverNodeId} positioner=true`,
        'menu opened',
        `open=false parent=${popoverNodeId} positioner=true`,
        'menu closed',
      ]);
    });

    it('fires while the positioner is mounted for a menu with a popover nested in it', async () => {
      const log: string[] = [];
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <MenuOpenChangeLog log={log} />
          <Menu.Trigger>Menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner data-testid="menu-positioner">
              <Menu.Popup>
                <Popover.Root>
                  <Popover.Trigger>Popover</Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Positioner>
                      <Popover.Popup data-testid="popover-popup">
                        <button type="button">Inside</button>
                      </Popover.Popup>
                    </Popover.Positioner>
                  </Popover.Portal>
                </Popover.Root>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      await user.click(screen.getByRole('button', { name: 'Menu' }));
      await screen.findByTestId('menu-positioner');
      log.push('menu opened');
      await user.click(screen.getByRole('button', { name: 'Popover' }));
      await screen.findByTestId('popover-popup');
      log.push('popover opened');
      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('popover-popup')).toBe(null);
      });
      log.push(`popover closed, menu open=${screen.queryByTestId('menu-positioner') != null}`);
      await user.keyboard('{Escape}');
      await waitFor(() => {
        expect(screen.queryByTestId('menu-positioner')).toBe(null);
      });
      log.push('menu closed');

      // Escape on the nested popover closes only the popover, and the menu emits nothing for it.
      expect(log).toEqual([
        'open=true parent=none positioner=true',
        'menu opened',
        'popover opened',
        'popover closed, menu open=true',
        'open=false parent=none positioner=true',
        'menu closed',
      ]);
    });
  });
});

positionerConformanceTests({
  render: createRenderer().render,
  viewport: true,
  createComponent: (props) => (
    <Menu.Root {...props.root}>
      <Menu.Trigger {...props.trigger}>Trigger</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner {...props.positioner}>
          <Menu.Popup {...props.popup}>
            {props.viewport ? <Menu.Viewport>Popup</Menu.Viewport> : 'Popup'}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  ),
});
