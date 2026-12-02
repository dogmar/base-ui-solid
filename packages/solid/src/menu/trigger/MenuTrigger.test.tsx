import { captureRenderError, isJSDOM, createRenderer, act, describeConformance } from '#test-utils';
import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Menu } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function BasicMenu(props: { triggerProps?: Menu.Trigger.Props | undefined }): JSX.Element {
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="trigger" {...(props.triggerProps ?? {})}>
        Toggle
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            <Menu.Item>1</Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

describe('<Menu.Trigger />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a native button with menu trigger attributes', async () => {
    render(() => <BasicMenu />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).not.toHaveAttribute('data-popup-open');
  });

  it('applies data-popup-open and data-pressed when open', async () => {
    render(() => <BasicMenu />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(trigger).toHaveAttribute('data-popup-open');
    expect(trigger).toHaveAttribute('data-pressed');
  });

  it('does not open the menu when disabled', async () => {
    render(() => <BasicMenu triggerProps={{ disabled: true }} />);
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('disabled');
    expect(trigger).toHaveAttribute('data-disabled');

    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('throws when rendered without a root or handle', async () => {
    expect(await captureRenderError(() => <Menu.Trigger>Toggle</Menu.Trigger>)).toThrow();
  });

  it('opens the menu via a detached trigger with a handle', async () => {
    const handle = Menu.createHandle();
    render(() => (
      <div>
        <Menu.Trigger data-testid="trigger" handle={handle}>
          Toggle
        </Menu.Trigger>
        <Menu.Root handle={handle}>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup>
                <Menu.Item>1</Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
    ));
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.getByRole('menu')).not.toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps focus on the trigger when its focus guards appear', async () => {
    render(() => (
      <Menu.Root>
        <Menu.Trigger data-testid="trigger">Toggle</Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner>
            <Menu.Popup initialFocus={false}>
              <Menu.Item>1</Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    ));
    await flushMicrotasks();

    const trigger = screen.getByTestId('trigger');
    trigger.focus();
    expect(trigger).toHaveFocus();
    expect(document.querySelector('[data-base-ui-focus-guard]')).toBe(null);

    fireEvent.click(trigger);
    await flushMicrotasks();

    expect(screen.getByRole('menu')).not.toBeNull();
    expect(trigger.previousElementSibling).toHaveAttribute('data-base-ui-focus-guard');
    expect(trigger).toHaveFocus();
  });

  describeConformance(
    (props) => <Menu.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
      render: (node) => {
        return render(() => <Menu.Root open>{node()}</Menu.Root>);
      },
    }),
  );

  it('throws without Menu.Root or a handle', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      await expect(await captureRenderError(() => <Menu.Trigger />)).toThrow(
        'Base UI: <Menu.Trigger> must be either used within a <Menu.Root> component or provided with a handle.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describe('prop: disabled', () => {
    it('should render a disabled button', async () => {
      await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger disabled />
        </Menu.Root>
      ));

      const button = screen.getByRole('button');
      expect(button).toHaveProperty('disabled', true);
    });

    it('should not open the menu when clicked', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger disabled />
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const button = screen.getByRole('button');
      await user.click(button);

      expect(screen.queryByRole('menu', { hidden: false })).toBe(null);
    });
  });

  it('removes the hover mouseup listener when unmounted before mouseup', async () => {
    const addEventListenerSpy = vi.spyOn(document, 'addEventListener');
    const removeEventListenerSpy = vi.spyOn(document, 'removeEventListener');

    try {
      const { user, unmount } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger delay={0} openOnHover>
            Open
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      addEventListenerSpy.mockClear();
      await user.hover(trigger);
      await screen.findByRole('menu', { hidden: false });

      const mouseUpListener = addEventListenerSpy.mock.calls.find(
        (call) => call[0] === 'mouseup' && typeof call[2] === 'object' && call[2]?.once,
      )?.[1];
      expect(mouseUpListener).toBeTypeOf('function');

      unmount();
      expect(removeEventListenerSpy).toHaveBeenCalledWith('mouseup', mouseUpListener);
    } finally {
      addEventListenerSpy.mockRestore();
      removeEventListenerSpy.mockRestore();
    }
  });

  it.each([
    { name: 'stays open when the mouseup lands inside the popup', insidePopup: true },
    { name: 'closes when the mouseup lands outside the popup', insidePopup: false },
  ])('a hover-opened menu in a shadow root $name', async ({ insidePopup }) => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({ mode: 'open' });

    try {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger delay={0} openOnHover>
            Open
          </Menu.Trigger>
          <Menu.Portal container={shadowRoot}>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.hover(trigger);
      await waitFor(() => {
        expect(trigger).toHaveAttribute('aria-expanded', 'true');
      });

      const popup = shadowRoot.querySelector('[role="menu"]');
      expect(popup).not.toBe(null);

      fireEvent.mouseUp(insidePopup ? popup! : document.body, { clientX: 500, clientY: 500 });
      await flushMicrotasks();

      expect(trigger).toHaveAttribute('aria-expanded', String(insidePopup));
    } finally {
      host.remove();
    }
  });

  describe('keyboard navigation', () => {
    const cases = [
      { buttonType: 'native', key: 'ArrowUp' },
      { buttonType: 'native', key: 'ArrowDown' },
      { buttonType: 'non-native', key: 'ArrowUp' },
      { buttonType: 'non-native', key: 'ArrowDown' },
      { buttonType: 'non-native', key: 'Enter' },
      { buttonType: 'non-native', key: 'Space' },
    ] as const;
    it.each(cases)(
      'opens the menu when pressing $key on a $buttonType button',
      async ({ buttonType, key }) => {
        const { user } = await renderUpstream(() => (
          <Menu.Root>
            {buttonType === 'native' ? (
              <Menu.Trigger>Open</Menu.Trigger>
            ) : (
              <Menu.Trigger render="span" nativeButton={false}>
                Open
              </Menu.Trigger>
            )}
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup>
                  <Menu.Item>1</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        ));

        const button = screen.getByRole('button', { name: 'Open' });
        expect(button.tagName).toBe(buttonType === 'native' ? 'BUTTON' : 'SPAN');
        await act(async () => {
          button.focus();
        });

        await user.keyboard(`[${key}]`);

        expect(screen.getByRole('menu', { hidden: false })).toBeInTheDocument();
      },
    );
  });

  describe('style hooks', () => {
    it('should have the data-popup-open and data-pressed attributes when open', async () => {
      await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger />
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button');

      await act(async () => {
        trigger.click();
      });

      expect(trigger).toHaveAttribute('data-popup-open');
      expect(trigger).toHaveAttribute('data-pressed');
    });
  });

  it.skipIf(isJSDOM)(
    'keeps a hover-opened menu open when mouseup lands outside the trigger DOM but within its bounds',
    async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger
            openOnHover
            delay={0}
            style={{ width: '120px', height: '40px', display: 'block' }}
          >
            Open
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.hover(trigger);
      expect(screen.queryByRole('menu')).not.toBe(null);

      const rect = trigger.getBoundingClientRect();
      fireEvent.mouseUp(document.body, {
        clientX: rect.left + rect.width / 2,
        clientY: rect.top + rect.height / 2,
      });

      expect(screen.queryByRole('menu')).not.toBe(null);
    },
  );

  describe('preventBaseUIHandler', () => {
    it('prevents opening the menu with a mouse when `preventBaseUIHandler` is called in onMouseDown', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger onMouseDown={(event) => event.preventBaseUIHandler()} />
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const button = screen.getByRole('button');
      await user.click(button);

      expect(screen.queryByRole('menu', { hidden: false })).toBe(null);
    });

    it('prevents opening the menu with keyboard when `preventBaseUIHandler` is called in onClick', async () => {
      const { user } = await renderUpstream(() => (
        <Menu.Root>
          <Menu.Trigger onClick={(event) => event.preventBaseUIHandler()} />
          <Menu.Portal>
            <Menu.Positioner>
              <Menu.Popup />
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ));

      const button = screen.getByRole('button');
      await act(async () => {
        button.focus();
      });

      await user.keyboard('[Enter]');

      expect(screen.queryByRole('menu', { hidden: false })).toBe(null);
    });
  });
});
