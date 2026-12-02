import { describe } from 'vitest';
import { Combobox } from '@base-ui/solid/combobox';
import { createRenderer, describeConformance } from '#test-utils';

describe('<Combobox.Icon />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <Combobox.Icon {...props} />,
    () => ({
      refInstanceof: window.HTMLSpanElement,
      render(node) {
        return render(() => <Combobox.Root open>{node()}</Combobox.Root>);
      },
    }),
  );
});
