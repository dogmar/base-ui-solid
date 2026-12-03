import { describe } from 'vitest';
import { NavigationMenu } from '@base-ui/solid/navigation-menu';
import { createRenderer, describeConformance } from '#test-utils';

describe('<NavigationMenu.Popup />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <NavigationMenu.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLElement,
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
