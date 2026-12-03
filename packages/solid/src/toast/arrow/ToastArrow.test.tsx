import { For } from 'solid-js';
import { screen, waitFor, render } from '@solidjs/testing-library';
import { createRenderer, isJSDOM, captureRenderError, describeConformance } from '#test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRef } from '../../solid-utils/refs';
import { Toast } from '..';

describe('<Toast.Arrow />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when rendered outside <Toast.Positioner>', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(
        await captureRenderError(() => (
          <Toast.Provider>
            <Toast.Arrow />
          </Toast.Provider>
        )),
      ).toThrow(
        'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  describeConformance(
    (props) => <Toast.Arrow {...props} />,
    () => ({
      refInstanceof: window.Element,
      render(node) {
        return render(() => (
          <Toast.Provider>
            <Toast.Positioner toast={{ id: 'test', title: 'Toast title' }}>
              {node()}
            </Toast.Positioner>
          </Toast.Provider>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  it.skipIf(isJSDOM)('mirrors the resolved side of its positioner', async () => {
    function App() {
      const anchorRef = createRef<HTMLButtonElement | null>(null);
      const manager = Toast.useToastManager();
      return (
        <>
          <button
            type="button"
            ref={(el) => {
              anchorRef.current = el;
            }}
            style={{
              position: 'absolute',
              top: '200px',
              left: '100px',
              width: '80px',
              height: '20px',
            }}
            onClick={() =>
              manager.add({
                title: 'title',
                positionerProps: { anchor: anchorRef.current, side: 'bottom' },
              })
            }
          >
            anchor
          </button>
          <Toast.Viewport>
            <For each={manager.toasts} keyed={(item) => item.id}>
              {(toastItem) => (
                <Toast.Positioner toast={toastItem()}>
                  <Toast.Root toast={toastItem()}>
                    <Toast.Arrow data-testid="arrow" />
                    <Toast.Title />
                  </Toast.Root>
                </Toast.Positioner>
              )}
            </For>
          </Toast.Viewport>
        </>
      );
    }

    const { user } = await renderUpstream(() => (
      <Toast.Provider>
        <App />
      </Toast.Provider>
    ));

    await user.click(screen.getByRole('button', { name: 'anchor' }));

    const arrow = screen.getByTestId('arrow');
    await waitFor(() => expect(arrow).toHaveAttribute('data-side', 'bottom'));
    expect(arrow).toHaveAttribute('aria-hidden', 'true');
  });
});
