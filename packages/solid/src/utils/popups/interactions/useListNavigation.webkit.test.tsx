import { createSignal } from 'solid-js';
import { vi, it, describe, expect } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { useTestInteractions } from '#test-utils';
import { createRef } from '../../../solid-utils/refs';
import { useClick } from './useClick';
import { useListNavigation } from './useListNavigation';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';

vi.mock('../../../base-utils/platform', async () => {
  const actual = await vi.importActual<typeof import('../../../base-utils/platform')>(
    '../../../base-utils/platform',
  );

  return {
    ...actual,
    platform: {
      ...actual.platform,
      engine: { ...actual.platform.engine, webkit: true },
    },
  };
});

function App() {
  const [open, setOpen] = createSignal(false);
  const listRef = createRef<Array<HTMLLIElement | null>>([]);
  const [activeIndex, setActiveIndex] = createSignal<null | number>(null);
  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });
  const { getReferenceProps, getFloatingProps, getItemProps } = useTestInteractions([
    useClick(context.rootStore),
    useListNavigation(context.rootStore, {
      listRef,
      get activeIndex() {
        return activeIndex();
      },
      onNavigate: setActiveIndex,
    }),
  ]);

  return (
    <>
      <button {...getReferenceProps({ ref: refs.setReference })} />
      {open() && (
        <div role="menu" {...getFloatingProps({ ref: refs.setFloating })}>
          <ul>
            {['one', 'two', 'three'].map((string, index) => (
              // eslint-disable-next-line jsx-a11y/role-supports-aria-props
              <li
                data-testid={`item-${index}`}
                aria-selected={activeIndex() === index ? 'true' : 'false'}

                tabindex={-1}
                {...getItemProps({
                  ref(node: HTMLLIElement) {
                    listRef.current[index] = node;
                  },
                })}
              >
                {string}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}

describe('useListNavigation (WebKit)', () => {
  it('ignores stationary mousemove events fired when the list scrolls beneath the pointer', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    // WebKit fires a `mousemove` event with zero movement deltas on the item
    // that moves under the stationary pointer during a keyboard-driven scroll.
    fireMouseMove(screen.getByTestId('item-1'));
    expect(screen.getByTestId('item-0')).toHaveFocus();
    expect(screen.getByTestId('item-1')).toHaveAttribute('aria-selected', 'false');

    // An actual pointer movement still moves the highlight.
    fireMouseMove(screen.getByTestId('item-1'), { movementX: 10, movementY: 10 });
    await waitFor(() => {
      expect(screen.getByTestId('item-1')).toHaveFocus();
    });
    expect(screen.getByTestId('item-1')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps keyboard modality when a stationary pointermove fires on the floating element', async () => {
    render(() => <App />);

    fireEvent.keyDown(screen.getByRole('button'), { key: 'ArrowDown' });
    await waitFor(() => {
      expect(screen.getByTestId('item-0')).toHaveFocus();
    });

    // The stationary sequence bubbles a `pointermove` through the floating
    // element before the item receives the `mousemove`.
    const stationaryPointer = new PointerEvent('pointermove', {
      bubbles: true,
      pointerType: 'mouse',
    });
    Object.defineProperties(stationaryPointer, {
      movementX: { value: 0 },
      movementY: { value: 0 },
    });
    fireEvent(screen.getByRole('menu'), stationaryPointer);
    fireMouseMove(screen.getByTestId('item-1'));
    expect(screen.getByTestId('item-0')).toHaveFocus();

    // Scrolling can also move the active item out from under the pointer. This
    // must not reset the keyboard highlight as though the pointer had left it.
    fireEvent.pointerLeave(screen.getByTestId('item-0'), {
      pointerType: 'mouse',
      relatedTarget: screen.getByRole('menu'),
    });
    expect(screen.getByTestId('item-0')).toHaveAttribute('aria-selected', 'true');
  });
});

function fireMouseMove(element: Element, movement = { movementX: 0, movementY: 0 }) {
  const event = new MouseEvent('mousemove', { bubbles: true });
  // jsdom does not implement movementX/Y in MouseEventInit.
  Object.defineProperties(event, {
    movementX: { value: movement.movementX },
    movementY: { value: movement.movementY },
  });
  fireEvent(element, event);
}
