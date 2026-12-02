import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { describeConformance, isJSDOM } from '#test-utils';
import { NavigationMenu } from '..';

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

function LinkMenu(props: { closeOnClick?: boolean | undefined }): JSX.Element {
  return (
    <NavigationMenu.Root>
      <NavigationMenu.List>
        <NavigationMenu.Item value="item-1">
          <NavigationMenu.Trigger data-testid="trigger-1">Item 1</NavigationMenu.Trigger>
          <NavigationMenu.Content data-testid="popup-1">
            <NavigationMenu.Link href="#link-1" closeOnClick={props.closeOnClick}>
              Link 1
            </NavigationMenu.Link>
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
  );
}

describe.skipIf(!isJSDOM)('<NavigationMenu.Link />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('prop: closeOnClick', () => {
    it('closes the menu when clicking a link when true', async () => {
      render(() => <LinkMenu closeOnClick />);
      await settle();

      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await tick(100);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      const link = screen.getByRole('link', { name: 'Link 1' });
      fireEvent.click(link);
      await tick(100);

      expect(screen.queryByTestId('popup-1')).toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });

    it('does not close the menu when clicking a link when false', async () => {
      render(() => <LinkMenu closeOnClick={false} />);
      await settle();

      const trigger = screen.getByTestId('trigger-1');

      fireEvent.click(trigger);
      await tick(100);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');

      const link = screen.getByRole('link', { name: 'Link 1' });
      fireEvent.click(link);
      await tick(100);

      expect(screen.queryByTestId('popup-1')).not.toBe(null);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
    });
  });

  describe('prop: active', () => {
    it('when `true`, renders with aria-current="page"', async () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#" active>
                active
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      ));
      await settle();
      expect(screen.getByRole('link', { name: 'active' })).toHaveAttribute('aria-current', 'page');
      expect(screen.getByRole('link', { name: 'active' })).toHaveAttribute('data-active');
    });

    it('when `false`, does not render with aria-current="page"', async () => {
      render(() => (
        <NavigationMenu.Root>
          <NavigationMenu.List>
            <NavigationMenu.Item>
              <NavigationMenu.Link href="#" active={false}>
                inactive
              </NavigationMenu.Link>
            </NavigationMenu.Item>
          </NavigationMenu.List>
        </NavigationMenu.Root>
      ));
      await settle();
      expect(screen.getByRole('link', { name: 'inactive' })).not.toHaveAttribute('aria-current');
    });
  });

  it('keeps the menu open when a link loses focus without a related target', async () => {
    render(() => <LinkMenu />);
    await settle();

    const trigger = screen.getByTestId('trigger-1');
    fireEvent.click(trigger);
    await tick(100);

    const link = screen.getByRole('link', { name: 'Link 1' });
    fireEvent.focus(link);
    fireEvent.blur(link, { relatedTarget: null });
    await tick(100);

    expect(screen.getByRole('link', { name: 'Link 1' })).not.toBe(null);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
  });

  describeConformance(
    (props) => <NavigationMenu.Link {...props} />,
    () => ({
      refInstanceof: window.HTMLAnchorElement,
      render(node) {
        return render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.List>{node()}</NavigationMenu.List>
          </NavigationMenu.Root>
        ));
      },
    }),
  );
});
