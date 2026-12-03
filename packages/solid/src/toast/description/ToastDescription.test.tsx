import { describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Toast } from '..';
import type { ToastRoot } from '../root/ToastRoot';

const toast: ToastRoot.ToastObject = {
  id: 'test',
  title: 'Toast title',
};

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

// Shared Title/Description behavior lives in `../utils/useToastLabelPart.test.tsx`.
describe('<Toast.Description />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a <p> element and forwards the ref', async () => {
    let ref: HTMLElement | null = null;
    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Description
              data-testid="description"
              ref={(element: HTMLElement | null) => {
                ref = element;
              }}
            >
              description
            </Toast.Description>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ));
    await settle();

    const description = screen.getByTestId('description');
    expect(description.tagName).toBe('P');
    expect(ref).toBe(description);
  });
});

describeConformance(
  (props) => <Toast.Description {...props}>description</Toast.Description>,
  () => ({
    refInstanceof: window.HTMLParagraphElement,

    render(node) {
      return render(() => (
        <Toast.Provider>
          <Toast.Viewport>
            <Toast.Root toast={{ id: 'conformance', title: 'Toast' }}>{node()}</Toast.Root>
          </Toast.Viewport>
        </Toast.Provider>
      ));
    },
  }),
);
