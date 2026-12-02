import {
  captureRenderError,
  positionerConformanceTests,
  createRenderer,
  isJSDOM,
  describeConformance,
} from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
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
