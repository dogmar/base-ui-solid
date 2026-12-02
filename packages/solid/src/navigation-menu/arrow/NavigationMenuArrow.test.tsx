import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from '@solidjs/testing-library';
import { describeConformance, isJSDOM } from '#test-utils';
import { NavigationMenu } from '..';

describe.skipIf(!isJSDOM)('<NavigationMenu.Arrow />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when rendered outside <NavigationMenu.Positioner>', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() =>
        render(() => (
          <NavigationMenu.Root>
            <NavigationMenu.Arrow />
          </NavigationMenu.Root>
        )),
      ).toThrow(
        'Base UI: NavigationMenuPositionerContext is missing. NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describeConformance(
    (props) => <NavigationMenu.Arrow {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <NavigationMenu.Root value="test">
            <NavigationMenu.Portal>
              <NavigationMenu.Positioner>{node()}</NavigationMenu.Positioner>
            </NavigationMenu.Portal>
          </NavigationMenu.Root>
        ));
      },
    }),
  );
});
