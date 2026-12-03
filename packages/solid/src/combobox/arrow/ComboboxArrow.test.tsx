import { describe } from 'vitest';
import { Combobox } from '@base-ui/solid/combobox';
import { createRenderer, describeConformance } from '#test-utils';

describe('<Combobox.Arrow />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <Combobox.Arrow {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Combobox.Root defaultOpen>
            <Combobox.Portal>
              <Combobox.Positioner>{node()}</Combobox.Positioner>
            </Combobox.Portal>
          </Combobox.Root>
        ));
      },
    }),
  );
});
