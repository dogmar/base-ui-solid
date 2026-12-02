import { describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { Toast } from '..';

const toast = {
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
describe('<Toast.Title />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an <h2> element and forwards the ref', async () => {
    let ref: HTMLElement | null = null;
    render(() => (
      <Toast.Provider>
        <Toast.Viewport>
          <Toast.Root toast={toast}>
            <Toast.Title
              data-testid="title"
              ref={(element: HTMLElement | null) => {
                ref = element;
              }}
            >
              title
            </Toast.Title>
          </Toast.Root>
        </Toast.Viewport>
      </Toast.Provider>
    ));
    await settle();

    const title = screen.getByTestId('title');
    expect(title.tagName).toBe('H2');
    expect(ref).toBe(title);
  });
});

describeConformance(
  (props) => <Toast.Title {...props}>title</Toast.Title>,
  () => ({
    refInstanceof: window.HTMLHeadingElement,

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
