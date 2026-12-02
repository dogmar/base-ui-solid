import { createRenderer, flushMicrotasks, act, describeConformance, isJSDOM } from '#test-utils';

import { waitFor, fireEvent, render, screen } from '@solidjs/testing-library';

import userEvent from '@testing-library/user-event';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createSignal, flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import { NavigationMenu } from '..';

import { DirectionProvider } from '../../direction-provider';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

async function tick(ms: number) {
  vi.advanceTimersByTime(ms);
  await settle();
}

describe('<NavigationMenu.Trigger />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('applies the data-disabled style hook only when disabled', async () => {
    function App(): JSX.Element {
      const [disabled, setDisabled] = createSignal(true);
      return (
        <div>
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item>
                <NavigationMenu.Trigger disabled={disabled()} data-testid="trigger">
                  Overview
                </NavigationMenu.Trigger>
              </NavigationMenu.Item>
            </NavigationMenu.List>
          </NavigationMenu.Root>
          <button type="button" onClick={() => setDisabled(false)}>
            enable
          </button>
        </div>
      );
    }

    render(() => <App />);
    await settle();
    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('data-disabled', '');

    fireEvent.click(screen.getByText('enable'));
    await settle();
    expect(trigger).not.toHaveAttribute('data-disabled');
  });

  it('opens a vertical menu with the mirrored arrow key in RTL mode', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <NavigationMenu.Root orientation="vertical">
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger data-testid="trigger">Overview</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#">Quick Start</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      </DirectionProvider>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    trigger.focus();
    await settle();

    fireEvent.keyDown(trigger, { key: 'ArrowLeft' });
    await tick(100);

    expect(screen.getByRole('link', { name: 'Quick Start' })).not.toBe(null);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  it('does not open a vertical menu with the non-mirrored arrow key in RTL mode', async () => {
    render(() => (
      <DirectionProvider direction="rtl">
        <NavigationMenu.Root orientation="vertical">
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Trigger data-testid="trigger">Overview</NavigationMenu.Trigger>
              <NavigationMenu.Content>
                <NavigationMenu.Link href="#">Quick Start</NavigationMenu.Link>
              </NavigationMenu.Content>
            </NavigationMenu.Item>
          </NavigationMenu.List>
          <NavigationMenu.Portal>
            <NavigationMenu.Positioner>
              <NavigationMenu.Popup>
                <NavigationMenu.Viewport />
              </NavigationMenu.Popup>
            </NavigationMenu.Positioner>
          </NavigationMenu.Portal>
        </NavigationMenu.Root>
      </DirectionProvider>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    trigger.focus();
    await settle();

    fireEvent.keyDown(trigger, { key: 'ArrowRight' });
    await tick(100);

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('link', { name: 'Quick Start' })).toBe(null);
  });

  describeConformance(
    (props) => <NavigationMenu.Trigger {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
      render(node) {
        return render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.List>
              <NavigationMenu.Item>{node()}</NavigationMenu.Item>
            </NavigationMenu.List>
          </NavigationMenu.Root>
        ));
      },
    }),
  );

  it.skipIf(isJSDOM).each([
    ['ArrowDown', '{ArrowDown}'],
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('keeps focus on the trigger when opened with %s', async (_keyName, key) => {
    vi.useRealTimers();
    await renderUpstream(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#quick-start">Quick Start</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner>
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ));

    const trigger = screen.getByRole('button', { name: 'Overview' });
    trigger.focus();

    await userEvent.keyboard(key);

    await waitFor(() => {
      expect(screen.getByRole('link', { name: 'Quick Start' })).toBeVisible();
    });
    await act(async () => new Promise(requestAnimationFrame));

    expect(trigger).toHaveFocus();
  });

  it.skipIf(isJSDOM)('handles focus and positioner height', async () => {
    vi.useRealTimers();
    const { user } = await renderUpstream(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Overview</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">Quick Start</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>Handbook</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">Styling Base UI components</NavigationMenu.Link>
            </NavigationMenu.Content>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">Second Link</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner data-testid="positioner">
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ));

    const overviewButton = screen.getByRole('button', { name: 'Overview' });
    await act(async () => {
      overviewButton.focus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    await waitFor(() => {
      expect(
        Math.abs(
          parseInt(getComputedStyle(positioner).getPropertyValue('--positioner-height'), 10) - 18,
        ),
      ).toBeLessThanOrEqual(1);
    });

    const overviewLink = screen.getByRole('link', { name: 'Quick Start' });
    await waitFor(() => {
      expect(overviewButton).toHaveFocus();
    });

    await user.tab();

    await waitFor(() => {
      expect(overviewLink).toHaveFocus();
    });

    await user.tab({ shift: true });

    await waitFor(() => {
      expect(overviewButton).toHaveFocus();
    });

    await user.keyboard('{ArrowRight}');
    const handbookButton = screen.getByRole('button', { name: 'Handbook' });
    await waitFor(() => {
      expect(handbookButton).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();

    await waitFor(() => {
      expect(
        Math.abs(
          parseInt(getComputedStyle(positioner).getPropertyValue('--positioner-height'), 10) - 36,
        ),
      ).toBeLessThanOrEqual(1);
    });

    const handbookLink = screen.getByRole('link', { name: 'Styling Base UI components' });
    await waitFor(() => {
      expect(handbookButton).toHaveFocus();
    });

    await user.tab();

    await waitFor(() => {
      expect(handbookLink).toHaveFocus();
    });

    await user.tab({ shift: true });
    await waitFor(() => {
      expect(handbookButton).toHaveFocus();
    });

    await user.keyboard('{ArrowLeft}');
    await waitFor(() => {
      expect(overviewButton).toHaveFocus();
    });

    await user.keyboard('{ArrowDown}');
    await flushMicrotasks();
    await waitFor(() => {
      expect(
        Math.abs(
          parseInt(getComputedStyle(positioner).getPropertyValue('--positioner-height'), 10) - 18,
        ),
      ).toBeLessThanOrEqual(1);
    });
    await waitFor(() => {
      expect(overviewButton).toHaveFocus();
    });
  });

  it.skipIf(isJSDOM)('handles positioner width correctly', async () => {
    vi.useRealTimers();
    await renderUpstream(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>noContent</NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger>withContent</NavigationMenu.Trigger>
            <NavigationMenu.Content>
              <NavigationMenu.Link href="#">Styling Base UI components</NavigationMenu.Link>
            </NavigationMenu.Content>
          </NavigationMenu.Item>
        </NavigationMenu.List>
        <NavigationMenu.Portal>
          <NavigationMenu.Positioner data-testid="positioner">
            <NavigationMenu.Popup>
              <NavigationMenu.Viewport />
            </NavigationMenu.Popup>
          </NavigationMenu.Positioner>
        </NavigationMenu.Portal>
      </NavigationMenu.Root>
    ));

    const noContentButton = screen.getByRole('button', { name: 'noContent' });
    const withContentButton = screen.getByRole('button', { name: 'withContent' });

    await userEvent.pointer([
      { target: withContentButton },
      { target: noContentButton, releasePrevious: true },
      { target: withContentButton, releasePrevious: true },
    ]);

    await waitFor(() => {
      const handbookLink = screen.getByRole('link', { name: 'Styling Base UI components' });

      expect(handbookLink).toBeVisible();
    });

    const positioner = await screen.findByTestId('positioner');

    await waitFor(() => {
      expect(
        Math.abs(
          parseInt(getComputedStyle(positioner).getPropertyValue('--positioner-width'), 10) - 183,
        ),
      ).toBeLessThanOrEqual(1);
    });
  });
});
