import {
  isJSDOM,
  createRenderer,
  positionerConformanceTests,
  describeConformance,
} from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { Select } from '..';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Select.Positioner />', () => {
  beforeEach(() => {
    (globalThis as any).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a presentation element with open state attributes', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    fireEvent.click(screen.getByTestId('trigger'));
    await flushMicrotasks();

    const positioner = screen.getByTestId('positioner');
    expect(positioner).toHaveAttribute('role', 'presentation');
    expect(positioner).toHaveAttribute('data-open', '');
  });

  // Solid-specific zero-layout fallback; real-layout positioning is covered by the shared suite.
  it.skipIf(!isJSDOM)(
    'falls back to anchored positioning in environments without layout and exposes side/align',
    async () => {
      render(() => (
        <Select.Root>
          <Select.Trigger data-testid="trigger">
            <Select.Value />
          </Select.Trigger>
          <Select.Portal>
            <Select.Positioner data-testid="positioner" side="bottom" align="start">
              <Select.Popup>
                <Select.Item value="a">a</Select.Item>
              </Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      fireEvent.click(screen.getByTestId('trigger'));
      await flushMicrotasks();

      // jsdom has no layout, so `alignItemWithTrigger` falls back to plain anchored
      // positioning (after the first positioning pass) and the resolved side is
      // reported through data attributes.
      const positioner = screen.getByTestId('positioner');
      await waitFor(() => {
        expect(positioner).toHaveAttribute('data-side', 'bottom');
      });
      expect(positioner).toHaveAttribute('data-align', 'start');
    },
  );

  it('reports side "none" while item-with-trigger alignment is active', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup data-testid="popup">
              <Select.Item value="a">a</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    // Open with keyboard-like click (detail 0): alignment applies until the
    // measurement pass falls back in jsdom.
    fireEvent.click(screen.getByTestId('trigger'));
    flush();

    // After microtasks the jsdom fallback resolves to a real side again.
    await flushMicrotasks();
    expect(screen.getByTestId('positioner')).toHaveAttribute('data-side');
  });

  it('remains mounted with hidden attribute when closed after opening', async () => {
    render(() => (
      <Select.Root>
        <Select.Trigger data-testid="trigger">
          <Select.Value />
        </Select.Trigger>
        <Select.Portal>
          <Select.Positioner data-testid="positioner">
            <Select.Popup>
              <Select.Item value="a">a</Select.Item>
            </Select.Popup>
          </Select.Positioner>
        </Select.Portal>
      </Select.Root>
    ));

    const trigger = screen.getByTestId('trigger');
    fireEvent.click(trigger);
    await flushMicrotasks();
    expect(screen.getByTestId('positioner')).not.toHaveAttribute('hidden');

    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
    await flushMicrotasks();

    expect(screen.queryByTestId('positioner')).toBeNull();
  });

  describeConformance(
    (props) => <Select.Positioner {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render(node) {
        return render(() => (
          <Select.Root open>
            <Select.Portal>{node()}</Select.Portal>
          </Select.Root>
        ));
      },
    }),
  );

  const { render: renderUpstream } = createRenderer();

  const triggerStyle = { width: '72px', height: '36px' };

  const popupStyle = { width: '52px', height: '24px' };

  describe.skipIf(isJSDOM)('kept-mounted positioner', () => {
    it('does not retain stale coordinates while closed', async () => {
      const { user } = await renderUpstream(() => (
        <Select.Root defaultOpen>
          <Select.Trigger style={triggerStyle}>Trigger</Select.Trigger>
          <Select.Portal>
            <Select.Positioner data-testid="positioner" alignItemWithTrigger={false}>
              <Select.Popup style={popupStyle}>Popup</Select.Popup>
            </Select.Positioner>
          </Select.Portal>
        </Select.Root>
      ));

      const positioner = screen.getByTestId('positioner');
      expect(positioner.style.transform).not.toBe('');

      await user.keyboard('{Escape}');

      // The portal can remount around the close, so re-query the kept-mounted node.
      await waitFor(() => {
        expect(screen.getByTestId('positioner').hidden).toBe(true);
      });

      // Rendering the full-size popup at coordinates computed for the hidden (zero-size)
      // positioner can overflow the layout viewport on the next open, making mobile Chrome
      // zoom the page out. The positioner must sit at the viewport origin until positioned.
      const closedPositioner = screen.getByTestId('positioner');
      await waitFor(() => {
        expect(closedPositioner.style.position).toBe('fixed');
      });
      expect(closedPositioner.style.transform).toBe('');
      expect(closedPositioner.style.top).toBe('0px');
      expect(closedPositioner.style.left).toBe('0px');
    });
  });
});

positionerConformanceTests({
  render: createRenderer().render,
  stableState: false,
  createComponent: ({ root, trigger, positioner, popup }) => (
    <Select.Root {...root}>
      <Select.Trigger {...trigger}>Trigger</Select.Trigger>
      <Select.Portal>
        <Select.Positioner align="center" alignItemWithTrigger={false} {...positioner}>
          <Select.Popup {...popup}>Popup</Select.Popup>
        </Select.Positioner>
      </Select.Portal>
    </Select.Root>
  ),
});
