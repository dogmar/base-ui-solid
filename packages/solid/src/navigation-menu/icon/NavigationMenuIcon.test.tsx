import { captureRenderError, describeConformance, isJSDOM } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { NavigationMenu } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<NavigationMenu.Icon />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when rendered outside <NavigationMenu.Item>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <NavigationMenu.Root>
            <NavigationMenu.Icon />
          </NavigationMenu.Root>
        )),
      ).toThrow('Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.');
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('marks the icon of the active item with data-popup-open', async () => {
    render(() => (
      <NavigationMenu.Root defaultValue="item-1">
        <NavigationMenu.List>
          <NavigationMenu.Item value="item-1">
            <NavigationMenu.Trigger>
              Item 1
              <NavigationMenu.Icon data-testid="icon-1" />
            </NavigationMenu.Trigger>
          </NavigationMenu.Item>
          <NavigationMenu.Item value="item-2">
            <NavigationMenu.Trigger>
              Item 2
              <NavigationMenu.Icon data-testid="icon-2" />
            </NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    ));
    await settle();

    expect(screen.getByTestId('icon-1')).toHaveAttribute('data-popup-open');
    expect(screen.getByTestId('icon-2')).not.toHaveAttribute('data-popup-open');
    expect(screen.getByTestId('icon-1')).toHaveAttribute('aria-hidden', 'true');
  });

  describeConformance(
    (props) => <NavigationMenu.Icon {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.Item>{node()}</NavigationMenu.Item>
          </NavigationMenu.Root>
        ));
      },
    }),
  );
});
