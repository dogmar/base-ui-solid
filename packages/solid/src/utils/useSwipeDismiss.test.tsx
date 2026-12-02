import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { firePointer, isJSDOM } from '#test-utils';
import { createRef } from '../solid-utils/refs';
import { getDisplacement, useSwipeDismiss } from './useSwipeDismiss';
import type { UseSwipeDismissOptions } from './useSwipeDismiss';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
}

interface SwipeBoxProps {
  options?: Partial<UseSwipeDismissOptions> | undefined;
  height?: number | undefined;
  width?: number | undefined;
  children?: JSX.Element;
}

function SwipeBox(props: SwipeBoxProps): JSX.Element {
  const ref = createRef<HTMLDivElement>();
  const swipe = useSwipeDismiss({
    enabled: true,
    directions: ['down'],
    elementRef: ref,
    movementCssVars: { x: '--x', y: '--y' },
    ...props.options,
  });
  const pointerProps = swipe.getPointerProps();

  return (
    <div
      data-testid="el"
      ref={(el) => {
        ref.current = el;
        if (el && props.height !== undefined) {
          Object.defineProperty(el, 'offsetHeight', { value: props.height, configurable: true });
        }
        if (el && props.width !== undefined) {
          Object.defineProperty(el, 'offsetWidth', { value: props.width, configurable: true });
        }
      }}
      style={swipe.getDragStyles()}
      data-swiping={swipe.swiping() ? '' : undefined}
      {...pointerProps}
    >
      {props.children}
    </div>
  );
}

function pressAt(el: Element, x: number, y: number) {
  fireEvent.pointerDown(el, {
    button: 0,
    buttons: 1,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

function moveTo(el: Element, x: number, y: number) {
  fireEvent.pointerMove(el, {
    buttons: 1,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

function releaseAt(el: Element, x: number, y: number) {
  fireEvent.pointerUp(el, {
    button: 0,
    buttons: 0,
    pointerId: 1,
    clientX: x,
    clientY: y,
    pointerType: 'mouse',
    bubbles: true,
  });
}

function pressAtTime(el: Element, y: number, timeStamp: number, pointerId = 1) {
  firePointer.down(el, {
    button: 0,
    buttons: 1,
    pointerId,
    clientX: 0,
    clientY: y,
    bubbles: true,
    pointerType: 'mouse',
    movementX: 0,
    movementY: 0,
    timeStamp,
  });
}

function moveAtTime(el: Element, y: number, movementY: number, timeStamp: number) {
  firePointer.move(el, {
    pointerId: 1,
    buttons: 1,
    clientX: 0,
    clientY: y,
    bubbles: true,
    movementX: 0,
    movementY,
    timeStamp,
  });
}

function moveRightAtTime(el: Element, x: number, movementX: number, timeStamp: number) {
  firePointer.move(el, {
    pointerId: 1,
    buttons: 1,
    clientX: x,
    clientY: 0,
    bubbles: true,
    movementX,
    movementY: 0,
    timeStamp,
  });
}

function releaseAtTime(el: Element, y: number, timeStamp: number, pointerId = 1) {
  firePointer.up(el, {
    pointerId,
    clientX: 0,
    clientY: y,
    bubbles: true,
    timeStamp,
  });
}

describe.skipIf(!isJSDOM)('useSwipeDismiss', () => {
  describe('getDisplacement', () => {
    it('maps deltas onto the given direction', () => {
      expect(getDisplacement('down', 0, 50)).toBe(50);
      expect(getDisplacement('up', 0, 50)).toBe(-50);
      expect(getDisplacement('left', 50, 0)).toBe(-50);
      expect(getDisplacement('right', 50, 0)).toBe(50);
    });
  });

  it('dismisses when a swipe passes the threshold', async () => {
    const onDismiss = vi.fn();
    const onSwipeStart = vi.fn();
    render(() => <SwipeBox options={{ onDismiss, onSwipeStart }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    expect(onSwipeStart).toHaveBeenCalledTimes(1);

    moveTo(el, 0, 1);
    moveTo(el, 0, 100);
    releaseAt(el, 0, 100);
    await settle();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onDismiss.mock.calls[0][1]).toEqual({ direction: 'down' });
  });

  it('does not dismiss when the swipe stays below the threshold', async () => {
    const onDismiss = vi.fn();
    render(() => <SwipeBox options={{ onDismiss }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 20);
    releaseAt(el, 0, 20);
    await settle();

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not dismiss for movement against the allowed direction', async () => {
    const onDismiss = vi.fn();
    render(() => <SwipeBox options={{ onDismiss }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 200);
    moveTo(el, 0, 199);
    moveTo(el, 0, 50);
    releaseAt(el, 0, 50);
    await settle();

    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('reports swiping state changes', async () => {
    const onSwipingChange = vi.fn();
    render(() => <SwipeBox options={{ onSwipingChange }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    expect(onSwipingChange).toHaveBeenLastCalledWith(true);

    moveTo(el, 0, 1);
    moveTo(el, 0, 100);
    releaseAt(el, 0, 100);
    await settle();

    expect(onSwipingChange).toHaveBeenLastCalledWith(false);
  });

  it('reports swipe progress relative to the element size', async () => {
    const onProgress = vi.fn();
    render(() => <SwipeBox options={{ onProgress }} height={200} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 101);
    await settle();

    const lastCall = onProgress.mock.calls[onProgress.mock.calls.length - 1];
    expect(lastCall[0]).toBeCloseTo(0.5);
    expect(lastCall[1]).toEqual(expect.objectContaining({ deltaY: 100, direction: 'down' }));
  });

  it('applies the movement CSS variables to the element during the swipe', async () => {
    render(() => <SwipeBox />);
    await settle();

    const el = screen.getByTestId('el') as HTMLElement;
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 60);

    expect(el.style.getPropertyValue('--y')).toBe('59px');
    expect(el.style.transition).toBe('none');
  });

  it('ignores non-primary button presses', async () => {
    const onSwipeStart = vi.fn();
    render(() => <SwipeBox options={{ onSwipeStart }} />);
    await settle();

    const el = screen.getByTestId('el');
    fireEvent.pointerDown(el, {
      button: 2,
      buttons: 2,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      pointerType: 'mouse',
      bubbles: true,
    });

    expect(onSwipeStart).not.toHaveBeenCalled();
  });

  it('does nothing while disabled', async () => {
    const onSwipeStart = vi.fn();
    const onDismiss = vi.fn();
    render(() => <SwipeBox options={{ enabled: false, onSwipeStart, onDismiss }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 100);
    releaseAt(el, 0, 100);
    await settle();

    expect(onSwipeStart).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('does not start swiping on interactive elements for pointer input', async () => {
    const onSwipeStart = vi.fn();
    render(() => (
      <SwipeBox options={{ onSwipeStart }}>
        <button type="button" data-testid="inner-button">
          Button
        </button>
      </SwipeBox>
    ));
    await settle();

    const button = screen.getByTestId('inner-button');
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => button;
    try {
      pressAt(button, 0, 0);
      expect(onSwipeStart).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('does not start swiping within a scrollable element when ignoreScrollableAncestors is true', async () => {
    const onSwipeStart = vi.fn();

    render(() => (
      <SwipeBox options={{ ignoreScrollableAncestors: true, onSwipeStart }}>
        <div data-testid="scroll" style={{ 'overflow-y': 'auto', height: '100px' }}>
          <div style={{ height: '200px' }} />
        </div>
      </SwipeBox>
    ));
    await settle();

    const scroll = screen.getByTestId('scroll') as HTMLDivElement;
    Object.defineProperty(scroll, 'scrollHeight', { value: 200, configurable: true });
    Object.defineProperty(scroll, 'clientHeight', { value: 100, configurable: true });

    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = () => scroll;
    try {
      pressAt(scroll, 0, 100);
      expect(onSwipeStart).not.toHaveBeenCalled();
    } finally {
      document.elementFromPoint = originalElementFromPoint;
    }
  });

  it('lets onRelease override the dismissal decision', async () => {
    const onDismiss = vi.fn();
    const onRelease = vi.fn((_details: unknown) => false as const);
    render(() => <SwipeBox options={{ onDismiss, onRelease }} />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 200);
    releaseAt(el, 0, 200);
    await settle();

    expect(onRelease).toHaveBeenCalledTimes(1);
    expect(onRelease.mock.calls[0][0]).toEqual(
      expect.objectContaining({ direction: 'down', deltaY: 199 }),
    );
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('resets state via reset()', async () => {
    const onSwipingChange = vi.fn();
    let resetSwipe: (() => void) | undefined;

    function ResettableSwipeBox(): JSX.Element {
      const ref = createRef<HTMLDivElement>();
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onSwipingChange,
      });
      resetSwipe = swipe.reset;
      const pointerProps = swipe.getPointerProps();
      return (
        <div
          data-testid="el"
          ref={(el) => {
            ref.current = el;
          }}
          {...pointerProps}
        />
      );
    }

    render(() => <ResettableSwipeBox />);
    await settle();

    const el = screen.getByTestId('el');
    pressAt(el, 0, 0);
    moveTo(el, 0, 1);
    moveTo(el, 0, 30);
    expect(onSwipingChange).toHaveBeenLastCalledWith(true);

    resetSwipe!();
    await settle();

    expect(onSwipingChange).toHaveBeenLastCalledWith(false);
    expect((el as HTMLElement).style.getPropertyValue('--y')).toBe('0px');
  });

  it('provides swipe velocity on release', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ directions: ['right'], onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      firePointer.down(el, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        bubbles: true,
        pointerType: 'mouse',
        movementX: 0,
        movementY: 0,
        timeStamp: 1000,
      });
      await settle();

      moveRightAtTime(el, 0, 0, 1100);
      await settle();
      moveRightAtTime(el, 50, 50, 1200);
      await settle();

      firePointer.up(el, {
        pointerId: 1,
        clientX: 50,
        clientY: 0,
        bubbles: true,
        timeStamp: 1300,
      });
      await settle();

      // 50px over the 200ms between the first move (the drag origin) and the release.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.velocityX).toBeCloseTo(0.25, 2);
      expect(details?.velocityY).toBeCloseTo(0, 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('provides release velocity from the latest swipe movement', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ directions: ['right'], onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      firePointer.down(el, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        bubbles: true,
        pointerType: 'mouse',
        movementX: 0,
        movementY: 0,
        timeStamp: 1000,
      });
      await settle();

      moveRightAtTime(el, 0, 0, 1100);
      await settle();
      moveRightAtTime(el, 50, 50, 1200);
      await settle();
      moveRightAtTime(el, 70, 20, 1216);
      await settle();

      firePointer.up(el, {
        pointerId: 1,
        clientX: 70,
        clientY: 0,
        bubbles: true,
        timeStamp: 1224,
      });
      await settle();

      // 20px over the 16ms of the latest movement.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.releaseVelocityX).toBeCloseTo(1.25, 2);
      expect(details?.releaseVelocityY).toBeCloseTo(0, 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('clamps short swipe durations when computing velocity', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ directions: ['right'], onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      firePointer.down(el, {
        button: 0,
        buttons: 1,
        pointerId: 1,
        clientX: 0,
        clientY: 0,
        bubbles: true,
        pointerType: 'mouse',
        movementX: 0,
        movementY: 0,
        timeStamp: 1000,
      });
      await settle();

      moveRightAtTime(el, 0, 0, 1005);
      await settle();
      moveRightAtTime(el, 30, 30, 1010);
      await settle();

      firePointer.up(el, {
        pointerId: 1,
        clientX: 30,
        clientY: 0,
        bubbles: true,
        timeStamp: 1015,
      });
      await settle();

      // The 10ms gesture (first move to release) is clamped to 50ms: 30px / 50ms.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.velocityX).toBeCloseTo(0.6, 2);
      expect(details?.velocityY).toBeCloseTo(0, 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    { trailingTime: 1040, releaseTime: 1048, expectedVelocity: 2.5 },
    { trailingTime: 1040, releaseTime: 1113, expectedVelocity: 0 },
    { trailingTime: 1113, releaseTime: 1121, expectedVelocity: 0 },
  ])(
    'handles a stationary move at $trailingTime and release at $releaseTime',
    async ({ trailingTime, releaseTime, expectedVelocity }) => {
      const onRelease = vi.fn();

      vi.useFakeTimers();
      try {
        render(() => <SwipeBox options={{ onRelease }} />);
        await settle();
        const el = screen.getByTestId('el');

        pressAtTime(el, 0, 1000);
        await settle();

        moveAtTime(el, 20, 20, 1008);
        await settle();
        moveAtTime(el, 40, 20, 1016);
        await settle();
        moveAtTime(el, 60, 20, 1024);
        await settle();
        moveAtTime(el, 80, 20, 1032);
        await settle();

        // Chrome on Android emits an effectively stationary sample right before `pointerup`.
        moveAtTime(el, 80.5, 0.5, trailingTime);
        await settle();

        releaseAtTime(el, 80.5, releaseTime);
        await settle();

        // Keep the last moving sample (20px / 8ms), unless it is older than 80ms.
        const details = onRelease.mock.calls[0]?.[0];
        expect(details?.releaseVelocityY).toBeCloseTo(expectedVelocity, 4);
        expect(details?.releaseVelocityX).toBeCloseTo(0, 2);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it.each([
    {
      name: '60 Hz input',
      moves: [
        [1016, 14.4],
        [1032, 28.8],
        [1048, 43.2],
        [1064, 57.6],
      ],
      release: [1080, 57.6],
      expected: 0.9,
    },
    {
      name: '120 Hz input',
      moves: [
        [1008, 7.2],
        [1016, 14.4],
        [1024, 21.6],
        [1032, 28.8],
      ],
      release: [1040, 28.8],
      expected: 0.9,
    },
    {
      name: 'a slower final step',
      moves: [
        [1008, 10],
        [1016, 20],
        [1024, 30],
        [1032, 31],
      ],
      release: [1040, 31],
      expected: 0.125,
    },
    {
      name: 'a flick after a pause',
      moves: [
        [1008, 10],
        [1016, 20],
        [1216, 30],
        [1224, 40],
      ],
      release: [1232, 40],
      expected: 1.25,
    },
    {
      // 8px over 2ms is floored to 4ms.
      name: 'near-simultaneous samples',
      moves: [
        [1008, 10],
        [1010, 18],
      ],
      release: [1018, 18],
      expected: 2,
    },
  ])(
    'measures release velocity from the latest movement ($name)',
    async ({ moves, release, expected }) => {
      const onRelease = vi.fn();

      vi.useFakeTimers();
      try {
        render(() => <SwipeBox options={{ onRelease }} />);
        await settle();
        const el = screen.getByTestId('el');

        pressAtTime(el, 0, 1000);
        await settle();

        let lastY = 0;
        for (const [timeStamp, clientY] of moves) {
          moveAtTime(el, clientY, clientY - lastY, timeStamp);
          lastY = clientY;
          // eslint-disable-next-line no-await-in-loop
          await settle();
        }

        releaseAtTime(el, release[1], release[0]);
        await settle();

        const details = onRelease.mock.calls[0]?.[0];
        expect(details?.releaseVelocityY).toBeCloseTo(expected, 4);
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it('keeps release velocity when moves arrive sparsely', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      pressAtTime(el, 0, 1000);
      await settle();

      moveAtTime(el, 20, 20, 1060);
      await settle();
      moveAtTime(el, 200, 180, 1120);
      await settle();
      moveAtTime(el, 200.5, 0.5, 1128);
      await settle();

      releaseAtTime(el, 200.5, 1136);
      await settle();

      // Keep the last moving sample: 180px over 60ms.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.releaseVelocityY).toBeCloseTo(3, 4);
    } finally {
      vi.useRealTimers();
    }
  });

  it('measures release velocity from the first move rather than the press', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      pressAtTime(el, 0, 1000);
      await settle();

      // The first move arrives 200ms after the press and re-anchors the drag origin.
      moveAtTime(el, 5, 5, 1200);
      await settle();
      moveAtTime(el, 15, 10, 1208);
      await settle();

      releaseAtTime(el, 15, 1216);
      await settle();

      // 10px over 8ms. Measuring from the press would report 0.05.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.releaseVelocityY).toBeCloseTo(1.25, 4);
    } finally {
      vi.useRealTimers();
    }
  });

  it('decays release velocity while the pointer stays pinned', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      pressAtTime(el, 0, 1000);
      await settle();

      moveAtTime(el, 0, 0, 1000);
      await settle();
      moveAtTime(el, 20, 20, 1016);
      await settle();

      // An off-screen mouse keeps emitting moves at the pinned coordinates.
      for (const timeStamp of [1032, 1048, 1064]) {
        moveAtTime(el, 20, 0, timeStamp);
        // eslint-disable-next-line no-await-in-loop
        await settle();
      }

      releaseAtTime(el, 20, 1072);
      await settle();

      // Repeated stationary samples clear the velocity from the last movement.
      const details = onRelease.mock.calls[0]?.[0];
      expect(details?.releaseVelocityY).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not report a previous gesture velocity for a release without movement', async () => {
    const onRelease = vi.fn();

    vi.useFakeTimers();
    try {
      render(() => <SwipeBox options={{ onRelease }} />);
      await settle();
      const el = screen.getByTestId('el');

      pressAtTime(el, 0, 1000);
      await settle();

      moveAtTime(el, 40, 40, 1008);
      await settle();
      moveAtTime(el, 120, 80, 1016);
      await settle();

      releaseAtTime(el, 120, 1024);
      await settle();

      expect(onRelease.mock.calls[0]?.[0]?.releaseVelocityY).toBeGreaterThan(1);

      pressAtTime(el, 0, 5000, 2);
      await settle();

      releaseAtTime(el, 0, 5016, 2);
      await settle();

      const secondRelease = onRelease.mock.calls[1]?.[0];
      expect(secondRelease?.releaseVelocityY).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
