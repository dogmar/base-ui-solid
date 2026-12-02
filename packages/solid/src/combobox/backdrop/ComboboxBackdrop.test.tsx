import { describe } from 'vitest';
import { Combobox } from '@base-ui/solid/combobox';
import { createRenderer, describeConformance } from '#test-utils';

describe('<Combobox.Backdrop />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <Combobox.Backdrop {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Combobox.Root defaultOpen>
            <Combobox.Portal>{node()}</Combobox.Portal>
          </Combobox.Root>
        ));
      },
    }),
  );
});
