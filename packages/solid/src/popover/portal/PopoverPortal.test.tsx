import { describe } from 'vitest';
import * as React from 'react';
import { Popover } from '@base-ui/solid/popover';
import { createRenderer, describeConformance, portalConformanceTests } from '#test-utils';

describe('<Popover.Portal />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <Popover.Portal {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Popover.Root open>{node()}</Popover.Root>);
      },
    }),
  );

  portalConformanceTests({
    createComponent: (children, open) => (
      <Popover.Root open={open}>
        <Popover.Portal>{children()}</Popover.Portal>
      </Popover.Root>
    ),
  });
});
