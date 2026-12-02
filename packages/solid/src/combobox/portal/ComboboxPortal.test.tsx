import { describe } from 'vitest';
import * as React from 'react';
import { Combobox } from '@base-ui/solid/combobox';
import { createRenderer, describeConformance } from '#test-utils';

describe('<Combobox.Portal />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <Combobox.Portal {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <Combobox.Root open>{node()}</Combobox.Root>);
      },
    }),
  );
});
