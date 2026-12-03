import { describe } from 'vitest';
import { NavigationMenu } from '@base-ui/solid/navigation-menu';
import { createRenderer, describeConformance } from '#test-utils';

describe('<NavigationMenu.Viewport />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <NavigationMenu.Viewport {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <NavigationMenu.Root>{node()}</NavigationMenu.Root>);
      },
    }),
  );
});
