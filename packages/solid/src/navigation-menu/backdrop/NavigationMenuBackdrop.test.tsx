import { describe } from 'vitest';
import { NavigationMenu } from '@base-ui/solid/navigation-menu';
import { createRenderer, describeConformance } from '#test-utils';

describe('<NavigationMenu.Backdrop />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <NavigationMenu.Backdrop {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <NavigationMenu.Root>{node()}</NavigationMenu.Root>);
      },
    }),
  );
});
