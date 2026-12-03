import { describe } from 'vitest';
import * as React from 'react';
import { PreviewCard } from '@base-ui/solid/preview-card';
import { createRenderer, describeConformance, portalConformanceTests } from '#test-utils';

describe('<PreviewCard.Portal />', () => {
  const { render } = createRenderer();

  describeConformance(
    (props) => <PreviewCard.Portal keepMounted {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => <PreviewCard.Root open>{node()}</PreviewCard.Root>);
      },
    }),
  );

  portalConformanceTests({
    createComponent: (children, open) => (
      <PreviewCard.Root open={open}>
        <PreviewCard.Portal>{children()}</PreviewCard.Portal>
      </PreviewCard.Root>
    ),
  });
});
