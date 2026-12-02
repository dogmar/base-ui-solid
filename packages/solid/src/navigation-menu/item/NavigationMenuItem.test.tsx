import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { describeConformance, isJSDOM } from '#test-utils';
import { NavigationMenu } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<NavigationMenu.Item />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a li element', async () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item data-testid="item">
            <NavigationMenu.Trigger>Item</NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    ));
    await settle();

    expect(screen.getByTestId('item').tagName).toBe('LI');
  });

  it('generates a fallback value when none is provided', async () => {
    render(() => (
      <NavigationMenu.Root>
        <NavigationMenu.List>
          <NavigationMenu.Item>
            <NavigationMenu.Trigger data-testid="trigger">Item</NavigationMenu.Trigger>
          </NavigationMenu.Item>
        </NavigationMenu.List>
      </NavigationMenu.Root>
    ));
    await settle();

    // The trigger can be activated even without an explicit item value.
    expect(screen.getByTestId('trigger')).toHaveAttribute('aria-expanded', 'false');
  });

  describeConformance(
    (props) => <NavigationMenu.Item {...props} />,
    () => ({
      refInstanceof: window.HTMLLIElement,
      render(node) {
        return render(() => <NavigationMenu.Root>{node()}</NavigationMenu.Root>);
      },
    }),
  );
});
