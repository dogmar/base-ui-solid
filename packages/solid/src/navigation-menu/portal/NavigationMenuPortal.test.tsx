import { describe } from 'vitest';
import * as React from 'react';
import { NavigationMenu } from '@base-ui/solid/navigation-menu';
import { createRenderer, describeConformance } from '#test-utils';

describe('<NavigationMenu.Portal />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <NavigationMenu.Portal {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <NavigationMenu.Root value="item">{node()}</NavigationMenu.Root>);
      },
    }),
  );
});
