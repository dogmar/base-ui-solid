import { Show, flush } from 'solid-js';
import {
  viewportConformanceTests,
  createRenderer,
  act,
  describeConformance,
  isJSDOM,
} from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@solidjs/testing-library';
import { Tooltip } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Tooltip.Viewport />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders its children in the current container', async () => {
    render(() => (
      <Tooltip.Root open>
        <Tooltip.Trigger>Trigger</Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport data-testid="viewport">
                <span data-testid="content">Content</span>
              </Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));
    await settle();

    const viewport = screen.getByTestId('viewport');
    const content = screen.getByTestId('content');
    expect(viewport).toContainElement(content);
    expect(content.parentElement).toHaveAttribute('data-current');
    expect(viewport.querySelector('[data-previous]')).toBe(null);
  });

  it('shows the content of the trigger that opened it after switching triggers', async () => {
    const handle = Tooltip.createHandle<string>();

    render(() => (
      <div>
        <Tooltip.Trigger handle={handle} delay={0} payload="First">
          First
        </Tooltip.Trigger>
        <Tooltip.Trigger handle={handle} delay={0} payload="Second">
          Second
        </Tooltip.Trigger>
        <Tooltip.Root handle={handle}>
          {(arg: { payload: string | undefined }) => (
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>
                  <Tooltip.Viewport data-testid="viewport">
                    <span data-testid="content">{arg.payload}</span>
                  </Tooltip.Viewport>
                </Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          )}
        </Tooltip.Root>
      </div>
    ));
    await settle();

    screen.getByRole('button', { name: 'First' }).focus();
    await waitFor(() => {
      expect(screen.getByTestId('viewport').textContent).toBe('First');
    });

    screen.getByRole('button', { name: 'Second' }).focus();
    await waitFor(() => {
      expect(screen.getByTestId('viewport').querySelector('[data-current]')?.textContent).toBe(
        'Second',
      );
    });
  });

  describeConformance(
    (props) => <Tooltip.Viewport {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Tooltip.Root open>
            <Tooltip.Trigger>Trigger</Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Positioner>
                <Tooltip.Popup>{node()}</Tooltip.Popup>
              </Tooltip.Positioner>
            </Tooltip.Portal>
          </Tooltip.Root>
        ));
      },
    }),
  );

  it.skipIf(isJSDOM)('anchors the positioner from the far edge while it transitions', async () => {
    await renderUpstream(() => (
      <Tooltip.Root>
        <style>{`[data-testid="positioner"] { transition: transform 100ms; }`}</style>
        {/* Leave room on the left so the popup does not flip. */}
        <Tooltip.Trigger
          delay={0}
          closeDelay={0}
          style={{ position: 'fixed', top: '200px', left: '300px' }}
        >
          Trigger
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner side="left" data-testid="positioner">
            <Tooltip.Popup>
              <Tooltip.Viewport>Content</Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));

    const trigger = screen.getByRole('button', { name: 'Trigger' });

    await act(async () => trigger.focus());

    const positioner = await screen.findByTestId('positioner');

    await waitFor(() => {
      expect(positioner).toHaveAttribute('data-side', 'left');
    });

    // A transitioning popup on the left side is positioned from the right edge so a size change
    // keeps its far edge in place.
    await waitFor(() => {
      expect(positioner.style.right).not.toBe('');
    });
    expect(positioner.style.left).toBe('');
  });

  it.skipIf(isJSDOM)('should mirror the instant animation type of the tooltip', async () => {
    await renderUpstream(() => (
      <Tooltip.Root>
        <Tooltip.Trigger delay={0} closeDelay={0}>
          Trigger
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Positioner>
            <Tooltip.Popup>
              <Tooltip.Viewport data-testid="viewport">Content</Tooltip.Viewport>
            </Tooltip.Popup>
          </Tooltip.Positioner>
        </Tooltip.Portal>
      </Tooltip.Root>
    ));

    const trigger = screen.getByRole('button', { name: 'Trigger' });

    await act(async () => trigger.focus());

    await waitFor(() => {
      expect(screen.getByTestId('viewport')).toHaveAttribute('data-instant', 'focus');
    });
  });
});

viewportConformanceTests({
  render: createRenderer().render,
  openOn: 'focus',
  createComponent: (props) => (
    <Tooltip.Root {...props.root}>
      {(state) => (
        <>
          {props.triggers.map((trigger, index) => (
            <Show when={trigger.key ?? String(index)} keyed>
              {(_key) => <Tooltip.Trigger {...trigger} delay={0} />}
            </Show>
          ))}
          <Tooltip.Portal {...props.portal}>
            <Tooltip.Positioner {...props.positioner}>
              <Tooltip.Popup {...props.popup}>
                <Tooltip.Viewport {...props.viewport}>
                  {props.renderContent(state.payload)}
                </Tooltip.Viewport>
              </Tooltip.Popup>
            </Tooltip.Positioner>
          </Tooltip.Portal>
        </>
      )}
    </Tooltip.Root>
  ),
});
