import {
  renderWithProps,
  captureRenderError,
  isJSDOM,
  createRenderer,
  act,
  describeConformance,
} from '#test-utils';
import { DirectionProvider } from '@base-ui/solid/direction-provider';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import type { MenuStore } from '../store/MenuStore';
import { useMenuRootContext } from '../root/MenuRootContext';
import { platform } from '../../base-utils/platform';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await flushMicrotasks();
}

function NestedMenu(props: {
  submenuTriggerProps?: Menu.SubmenuTrigger.Props | undefined;
  submenuRootProps?: Partial<Menu.SubmenuRoot.Props> | undefined;
}): JSX.Element {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner data-testid="root-positioner">
          <Menu.Popup data-testid="root-popup">
            <Menu.Item data-testid="item-1">1</Menu.Item>
            <Menu.SubmenuRoot {...(props.submenuRootProps ?? {})}>
              <Menu.SubmenuTrigger
                data-testid="submenu-trigger"
                {...(props.submenuTriggerProps ?? {})}
              >
                More
              </Menu.SubmenuTrigger>
              <Menu.Portal>
                <Menu.Positioner data-testid="submenu-positioner">
                  <Menu.Popup data-testid="submenu-popup">
                    <Menu.Item data-testid="subitem-1">2.1</Menu.Item>
                    <Menu.Item data-testid="subitem-2">2.2</Menu.Item>
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.SubmenuRoot>
            <Menu.Item data-testid="item-3">3</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.SubmenuTrigger />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders a menuitem with aria-haspopup inside the parent menu', async () => {
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    expect(submenuTrigger).toHaveAttribute('role', 'menuitem');
    expect(submenuTrigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(submenuTrigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens the submenu with the right arrow key and focuses its first item', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    const submenuTrigger = screen.getByTestId('submenu-trigger');
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();

    expect(screen.getByTestId('submenu-popup')).not.toBeNull();
    await waitFor(() =>
      expect(submenuTrigger.getAttribute('aria-expanded')).toBe(
        platform.screenReader.voiceOver ? null : 'true',
      ),
    );
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });
  });

  it('closes the submenu with the left arrow key and returns focus to its trigger', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowLeft}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    // The parent menu stays open.
    expect(screen.getByTestId('root-popup')).not.toBeNull();
    await waitFor(() => {
      expect(submenuTrigger).toHaveFocus();
    });
  });

  it('keeps the submenu closed when pressing the main-axis arrow key on its trigger', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).toBeNull();
    await waitFor(() => {
      expect(screen.getByTestId('item-3')).toHaveFocus();
    });
  });

  it('opens the submenu on hover after the delay once the pointer has moved', async () => {
    vi.useFakeTimers();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const popup = screen.getByTestId('root-popup');
    const submenuTrigger = screen.getByTestId('submenu-trigger');

    // Enable mouse-driven hover opens (the root listens for mousemove).
    fireEvent.mouseMove(popup);
    await flushMicrotasks();

    fireEvent.pointerEnter(submenuTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(submenuTrigger);
    fireEvent.mouseMove(submenuTrigger);
    await flushMicrotasks();

    expect(screen.queryByTestId('submenu-popup')).toBeNull();

    await tick(100);

    expect(screen.getByTestId('submenu-popup')).not.toBeNull();
  });

  it('does not open the submenu on hover when openOnHover is false', async () => {
    vi.useFakeTimers();
    render(() => <NestedMenu submenuTriggerProps={{ openOnHover: false }} />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const popup = screen.getByTestId('root-popup');
    const submenuTrigger = screen.getByTestId('submenu-trigger');

    fireEvent.mouseMove(popup);
    await flushMicrotasks();

    fireEvent.pointerEnter(submenuTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(submenuTrigger);
    fireEvent.mouseMove(submenuTrigger);
    await tick(200);

    expect(screen.queryByTestId('submenu-popup')).toBeNull();
  });

  it('opens the submenu on click when openOnHover is false', async () => {
    render(() => <NestedMenu submenuTriggerProps={{ openOnHover: false }} />);
    const trigger = screen.getByTestId('trigger');

    fireEvent.click(trigger);
    await flushMicrotasks();

    const submenuTrigger = screen.getByTestId('submenu-trigger');
    fireEvent.click(submenuTrigger);
    await flushMicrotasks();

    expect(screen.getByTestId('submenu-popup')).not.toBeNull();
  });

  it('closes the whole tree when Escape is pressed in a submenu by default', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{Escape}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    // By default, Escape closes only the submenu, not the parent menu.
    expect(screen.getByTestId('root-popup')).not.toBeNull();
  });

  it('closes the parent menu as well when closeParentOnEsc is true', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu submenuRootProps={{ closeParentOnEsc: true }} />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{Escape}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    await waitFor(() => {
      expect(screen.queryByTestId('root-popup')).toBeNull();
    });
  });

  it('closes the submenu when hovering a different item in the parent menu', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();

    expect(screen.getByTestId('submenu-popup')).not.toBeNull();

    const item1 = screen.getByTestId('item-1');
    fireEvent.mouseMove(item1);
    await flushMicrotasks();

    await waitFor(() => {
      expect(screen.queryByTestId('submenu-popup')).toBeNull();
    });
    expect(screen.getByTestId('root-popup')).not.toBeNull();
  });

  it('item navigation works inside the submenu', async () => {
    const user = userEvent.setup();
    render(() => <NestedMenu />);
    const trigger = screen.getByTestId('trigger');

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
    await user.keyboard('{ArrowRight}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-1')).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(screen.getByTestId('subitem-2')).toHaveFocus();
    });
  });

  describeConformance(
    (props) => <Menu.SubmenuTrigger {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      button: true,
      render(node) {
        return render(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.SubmenuRoot>{node()}</Menu.SubmenuRoot>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));
      },
    }),
  );

  it('keeps a submenu open on direct trigger focus but closes it on guard return', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root>
        <Menu.Trigger>Actions</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="parent-menu">
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup data-testid="submenu">
                      <Menu.Item>Alpha</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
              <Menu.Item>Play Next</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    await user.keyboard('[Tab][Enter]');
    const trigger = screen.getByRole('menuitem', { name: 'More' });
    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });
    await user.keyboard('[ArrowRight]');
    const item = screen.getByRole('menuitem', { name: 'Alpha' });
    await waitFor(() => {
      expect(item).toHaveFocus();
    });

    await act(async () => {
      trigger.focus();
    });
    await flushMicrotasks();
    expect(screen.getByTestId('submenu')).not.toBe(null);

    await act(async () => {
      item.focus();
    });

    const submenu = screen.getByTestId('submenu');
    const guard = submenu.parentElement?.querySelector<HTMLElement>(
      '[data-base-ui-focus-guard][data-type="inside"]',
    );
    expect(guard).toBeTruthy();

    await act(async () => {
      guard?.focus();
    });
    await waitFor(() => {
      expect(trigger).toHaveFocus();
    });

    await waitFor(() => {
      expect(screen.queryByTestId('submenu')).toBe(null);
    });
    expect(screen.getByTestId('parent-menu')).not.toBe(null);

    await user.keyboard('[ArrowDown]');
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Play Next' })).toHaveFocus();
    });
  });

  it.skipIf(isJSDOM)(
    'closes a submenu when its focus guard is in a shadow-root portal',
    async () => {
      const host = document.createElement('div');
      document.body.append(host);
      const shadowRoot = host.attachShadow({ mode: 'open' });

      try {
        const { user } = await renderUpstream(() => (
          <Menu.Root>
            <Menu.Trigger>Actions</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="parent-menu">
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
                    <Menu.Portal container={shadowRoot}>
                      <Menu.Positioner>
                        <Menu.Popup data-testid="submenu">
                          <Menu.Item>Alpha</Menu.Item>
                        </Menu.Popup>
                      </Menu.Positioner>
                    </Menu.Portal>
                  </Menu.SubmenuRoot>
                  <Menu.Item>Play Next</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        await user.keyboard('[Tab][Enter]');
        const trigger = screen.getByRole('menuitem', { name: 'More' });
        await waitFor(() => {
          expect(trigger).toHaveFocus();
        });
        await user.keyboard('[ArrowRight]');
        await waitFor(() => {
          expect(shadowRoot.activeElement?.textContent).toBe('Alpha');
        });

        const submenu = shadowRoot.querySelector<HTMLElement>('[data-testid="submenu"]');
        const guard = submenu?.parentElement?.querySelector<HTMLElement>(
          '[data-base-ui-focus-guard][data-type="inside"]',
        );
        expect(guard).toBeTruthy();

        const item = shadowRoot.querySelector<HTMLElement>('[role="menuitem"]');
        await act(async () => {
          trigger.focus();
        });
        await flushMicrotasks();
        expect(shadowRoot.querySelector('[data-testid="submenu"]')).not.toBe(null);

        await act(async () => {
          item?.focus();
        });
        await act(async () => {
          guard?.focus();
        });
        await waitFor(() => {
          expect(trigger).toHaveFocus();
        });
        await waitFor(() => {
          expect(shadowRoot.querySelector('[data-testid="submenu"]')).toBe(null);
        });
        expect(screen.getByTestId('parent-menu')).not.toBe(null);

        await user.keyboard('[ArrowDown]');
        await waitFor(() => {
          expect(screen.getByRole('menuitem', { name: 'Play Next' })).toHaveFocus();
        });
      } finally {
        host.remove();
      }
    },
  );

  it('throws when rendered outside Menu.SubmenuRoot', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Menu.SubmenuTrigger />)).toThrow(
        'Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('throws when Menu.SubmenuRoot is rendered outside a menu', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(
        await captureRenderError(() => (
          <Menu.SubmenuRoot>
            <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
          </Menu.SubmenuRoot>
        )),
      ).toThrow('Base UI: MenuRootContext is missing.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('uses the label prop for text navigation', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root open>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup>
              <Menu.Item>Alpha</Menu.Item>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger data-testid="submenu-trigger" label="Reports">
                  More
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner>
                    <Menu.Popup>
                      <Menu.Item>Monthly</Menu.Item>
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));

    fireEvent.focus(screen.getByText('Alpha'));
    await user.keyboard('r');

    await waitFor(() => {
      expect(screen.getByTestId('submenu-trigger')).toHaveFocus();
    });
  });

  describe('prop: disabled', () => {
    it('should render with disabled attributes when disabled prop is set', async () => {
      await renderUpstream(() => (
        <Menu.Root open>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger disabled>Open submenu</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="submenu-popup">
                        <Menu.Item>2.1</Menu.Item>
                        <Menu.Item>2.2</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Open submenu' });

      expect(submenuTrigger).toHaveAttribute('data-disabled');
      expect(submenuTrigger).toHaveAttribute('aria-disabled', 'true');
    });

    it('does not open on hover when disabled', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root open>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger disabled delay={0}>
                    Open submenu
                  </Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="submenu-popup">
                        <Menu.Item>2.1</Menu.Item>
                        <Menu.Item>2.2</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const submenuTrigger = screen.getByRole('menuitem', { name: 'Open submenu' });

      await user.hover(submenuTrigger);

      expect(screen.queryByTestId('submenu-popup')).toBe(null);
    });

    it('should warn when a disabled element is detected via render function', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {});
      await renderUpstream(() => (
        <Menu.Root open>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger
                    nativeButton
                    render={(props) => <button {...props} type="button" disabled />}
                  >
                    Open submenu
                  </Menu.SubmenuTrigger>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      expect(
        warnSpy.mock.calls.filter(([message]) => String(message).startsWith('Base UI:')),
      ).toHaveLength(1);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Base UI: A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
        ),
      );
      expect(warnSpy.mock.lastCall?.[0]).not.toContain('undefined');
    });

    it('should warn when a disabled element is detected via render prop with JSX element', async () => {
      const warnSpy = vi
        .spyOn(console, 'warn')
        .mockName('console.warn')
        .mockImplementation(() => {});
      await renderUpstream(() => (
        <Menu.Root open>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger
                    nativeButton
                    render={(props) => <button {...props} type="button" disabled />}
                  >
                    Open submenu
                  </Menu.SubmenuTrigger>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      expect(
        warnSpy.mock.calls.filter(([message]) => String(message).startsWith('Base UI:')),
      ).toHaveLength(1);
      expect(warnSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          'Base UI: A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
        ),
      );
      expect(warnSpy.mock.lastCall?.[0]).not.toContain('undefined');
    });

    // Solid does not expose React.captureOwnerStack.
    it.todo('warns without an owner stack when React cannot provide one');

    it.skipIf(!isJSDOM)('does not inspect rendered disabled elements in production', async () => {
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const originalNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      try {
        await renderUpstream(() => (
          <Menu.Root open>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.SubmenuRoot>
                    <Menu.SubmenuTrigger
                      nativeButton
                      render={(props) => <button {...props} type="button" disabled />}
                    >
                      Open submenu
                    </Menu.SubmenuTrigger>
                  </Menu.SubmenuRoot>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        expect(warnSpy).not.toHaveBeenCalledWith(
          expect.stringContaining('Base UI: A disabled element'),
        );
      } finally {
        process.env.NODE_ENV = originalNodeEnv;
      }
    });
  });

  async function waitForAnimationFrame() {
    await act(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => resolve());
        }),
    );
  }

  it.skipIf(isJSDOM).each(['Enter', 'Space'])(
    'keeps a hover-opened submenu open when pressing %s',
    async (key) => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger>Actions</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup data-testid="parent-menu">
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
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

      await user.click(screen.getByRole('button', { name: 'Actions' }));
      const trigger = await screen.findByRole('menuitem', { name: 'More' });
      await user.hover(trigger);
      await screen.findByTestId('submenu');
      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });

      await user.keyboard(`[${key}]`);
      await waitForAnimationFrame();

      expect(screen.getByTestId('submenu')).not.toBe(null);
      expect(screen.getByTestId('parent-menu')).not.toBe(null);
    },
  );

  it.skipIf(isJSDOM)('closes a touch-opened submenu on a second tap', async () => {
    const { user } = await renderUpstream(() => (
      <Menu.Root defaultOpen>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup data-testid="parent-menu">
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger>More</Menu.SubmenuTrigger>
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

    const trigger = screen.getByRole('menuitem', { name: 'More' });
    await user.pointer({ target: trigger, keys: '[TouchA]' });
    await screen.findByTestId('submenu');
    await waitForAnimationFrame();

    await user.pointer({ target: trigger, keys: '[TouchA]' });

    await waitFor(() => {
      expect(screen.queryByTestId('submenu')).toBe(null);
    });
    expect(screen.getByTestId('parent-menu')).not.toBe(null);
  });

  it('follows a submenu trigger id change', async () => {
    const storeRef: { current: MenuStore<unknown> | null } = { current: null };

    function StoreProbe() {
      storeRef.current = useMenuRootContext().store;
      return null;
    }

    function App(props: { id: string }) {
      return (
        <Menu.Root open>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.SubmenuRoot>
                  <StoreProbe />
                  <Menu.SubmenuTrigger id={props.id}>More</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>Monthly</Menu.Item>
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

    const { setProps } = await renderWithProps(renderUpstream, App, { id: 'first' });

    const submenuTrigger = screen.getByText('More');
    expect(storeRef.current!.context.triggerElements.getById('first')).toBe(submenuTrigger);

    await setProps({ id: 'second' });

    expect(storeRef.current!.context.triggerElements.getById('first')).toBeUndefined();
    expect(storeRef.current!.context.triggerElements.getById('second')).toBe(submenuTrigger);
    expect(storeRef.current!.context.triggerElements.size).toBe(1);
  });

  function TestComponent(props: { direction: TextDirection }) {
    return (
      <DirectionProvider direction={props.direction ?? 'ltr'}>
        <Menu.Root open>
          <Menu.Trigger>Open menu</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
                <Menu.SubmenuRoot>
                  <Menu.SubmenuTrigger>2</Menu.SubmenuTrigger>
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup>
                        <Menu.Item>2.1</Menu.Item>
                        <Menu.Item>2.2</Menu.Item>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.SubmenuRoot>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </DirectionProvider>
    );
  }

  it.each([
    { direction: 'ltr', openKey: 'ArrowRight' },
    { direction: 'rtl', openKey: 'ArrowLeft' },
  ] as const)(
    'opens the submenu with $openKey and highlights a single item in $direction direction',
    async ({ direction, openKey }) => {
      await renderUpstream(() => <TestComponent direction={direction} />);
      const submenuTrigger = screen.getByText('2');

      fireEvent.focus(submenuTrigger);
      fireEvent.keyDown(submenuTrigger, { key: openKey });

      const submenuItems = await screen.findAllByRole('menuitem');
      const submenuItem1 = submenuItems.find((item) => item.textContent === '2.1');

      await waitFor(() => {
        expect(submenuItem1).toHaveFocus();
      });

      // Only the first submenu item is highlighted; no other submenu or parent menu item is.
      const highlightedItems = screen
        .getAllByRole('menuitem')
        .filter((item) => item.hasAttribute('data-highlighted'));
      expect(highlightedItems).toEqual([submenuItem1]);
    },
  );

  it('sets tabIndex to 0 on the submenu trigger after opening the submenu with a keydown event', async () => {
    await renderUpstream(() => <TestComponent direction="ltr" />);
    const submenuTrigger = screen.getByText('2');

    fireEvent.focus(submenuTrigger);
    fireEvent.keyDown(submenuTrigger, { key: 'ArrowRight' });

    await waitFor(() => {
      expect(submenuTrigger).toHaveAttribute('tabIndex', '0');
    });
  });
});

type TextDirection = 'ltr' | 'rtl';
