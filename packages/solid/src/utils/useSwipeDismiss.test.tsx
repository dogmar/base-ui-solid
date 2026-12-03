import {
  renderWithProps,
  flushMicrotasks,
  createRenderer,
  isJSDOM,
  firePointer,
} from '#test-utils';
import { describe, expect, it, vi } from 'vitest';

import { flush } from 'solid-js';

import type { JSX } from '@solidjs/web';

import { fireEvent, render, screen } from '@solidjs/testing-library';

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

describe('useSwipeDismiss', () => {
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

  const { render: renderUpstream } = createRenderer();

  it.skipIf(isJSDOM)('starts a touch swipe when the page scroller is `body`', async () => {
    const onSwipeStart = vi.fn();

    function SwipeBoxFixed() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onSwipeStart,
      });

      return (
        <div
          data-testid="el"
          ref={(element) => {
            ref.current = element;
          }}
          style={{ ...swipe.getDragStyles(), position: 'fixed', inset: '0px' }}
          {...swipe.getTouchProps()}
        />
      );
    }

    const { body } = document;
    const html = document.documentElement;
    const previousBodyStyle = body.style.cssText;
    const previousHtmlStyle = html.style.cssText;
    // A reset that turns `body` into a real scroll container instead of letting its overflow
    // propagate to the viewport.
    html.style.cssText = 'height: 100%; overflow-y: auto';
    body.style.cssText = 'height: 100%; overflow-y: auto';

    try {
      await renderUpstream(() => (
        <>
          <div style={{ height: '5000px' }} />
          <SwipeBoxFixed />
        </>
      ));

      // Being at the start edge is what made the upward move fail: it can only pass the
      // scroll-edge gate when the container is scrolled to the end.
      expect(body.scrollTop).toBe(0);
      expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);

      const element = screen.getByTestId('el');
      fireEvent.touchStart(element, {
        touches: [createTouch(element, { clientX: 50, clientY: 300 })],
      });
      fireEvent.touchMove(element, {
        touches: [createTouch(element, { clientX: 50, clientY: 260 })],
      });

      expect(onSwipeStart).toHaveBeenCalledTimes(1);
    } finally {
      body.style.cssText = previousBodyStyle;
      html.style.cssText = previousHtmlStyle;
    }
  });

  it.skipIf(isJSDOM)(
    'keeps gating on a scrollable descendant of the other axis when `body` scrolls the page',
    async () => {
      const onSwipeStart = vi.fn();

      function SwipeBoxCrossAxis() {
        const ref = createRef<HTMLDivElement>(null);
        const swipe = useSwipeDismiss({
          enabled: true,
          directions: ['right'],
          elementRef: ref,
          movementCssVars: { x: '--x', y: '--y' },
          onSwipeStart,
        });

        return (
          <div
            data-testid="el"
            ref={(element) => {
              ref.current = element;
            }}
            style={{ ...swipe.getDragStyles(), position: 'fixed', inset: '0px' }}
            {...swipe.getTouchProps()}
          >
            <div
              data-testid="scroll"
              style={{
                'overflow-x': 'auto',
                'overflow-y': 'hidden',
                width: '100%',
                height: '100%',
              }}
            >
              <div style={{ width: '5000px', height: '20px' }} />
            </div>
          </div>
        );
      }

      const { body } = document;
      const html = document.documentElement;
      const previousBodyStyle = body.style.cssText;
      const previousHtmlStyle = html.style.cssText;
      html.style.cssText = 'height: 100%; overflow-y: auto';
      body.style.cssText = 'height: 100%; overflow-y: auto';

      try {
        await renderUpstream(() => (
          <>
            <div style={{ height: '5000px' }} />
            <SwipeBoxCrossAxis />
          </>
        ));

        const scroll = screen.getByTestId('scroll');
        // Away from the start edge, so the horizontal scroller must refuse the rightward swipe.
        scroll.scrollLeft = 20;

        expect(body.scrollHeight).toBeGreaterThan(body.clientHeight);
        expect(scroll.scrollWidth).toBeGreaterThan(scroll.clientWidth);
        expect(scroll.scrollLeft).toBeGreaterThan(0);

        fireEvent.touchStart(scroll, {
          touches: [createTouch(scroll, { clientX: 50, clientY: 300 })],
        });
        fireEvent.touchMove(scroll, {
          touches: [createTouch(scroll, { clientX: 90, clientY: 300 })],
        });

        expect(onSwipeStart).not.toHaveBeenCalled();
      } finally {
        body.style.cssText = previousBodyStyle;
        html.style.cssText = previousHtmlStyle;
      }
    },
  );

  it('does not prevent touch scrolling during swipe interactions', async () => {
    await renderUpstream(() => <SwipeBox />);
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // First move establishes the baseline (iOS pointermove delay handling).
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // Move up (unsupported) should not block the default touch scroll behavior.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 50,
      bubbles: true,
      movementX: 0,
      movementY: -50,
    });

    await flushMicrotasks();

    const touchMoveBefore = new Event('touchmove', { bubbles: true, cancelable: true });
    element.dispatchEvent(touchMoveBefore);
    expect(touchMoveBefore.defaultPrevented).toBe(false);

    // Once a supported direction is detected, touchmove should still not be prevented.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 150,
      bubbles: true,
      movementX: 0,
      movementY: 100,
    });

    await flushMicrotasks();

    const touchMoveAfter = new Event('touchmove', { bubbles: true, cancelable: true });
    element.dispatchEvent(touchMoveAfter);
    expect(touchMoveAfter.defaultPrevented).toBe(false);
  });

  it('fires onProgress relative to the element size', async () => {
    const onProgress = vi.fn();
    await renderUpstream(() => <SwipeProgressBox onProgress={onProgress} />);
    const element = screen.getByTestId('progress');

    const widthDescriptor = Object.getOwnPropertyDescriptor(element, 'offsetWidth');
    if (!widthDescriptor || widthDescriptor.configurable) {
      Object.defineProperty(element, 'offsetWidth', { value: 200, configurable: true });
    }

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 50,
      clientY: 0,
      bubbles: true,
      movementX: 50,
      movementY: 0,
    });

    await flushMicrotasks();

    const progress = onProgress.mock.calls.at(-1)?.[0];
    expect(progress).toBeCloseTo(0.25, 2);
  });

  it('continues firing onProgress when swipe progress is clamped', async () => {
    const onProgress = vi.fn();
    await renderUpstream(() => <SwipeProgressBox onProgress={onProgress} />);
    const element = screen.getByTestId('progress');

    const widthDescriptor = Object.getOwnPropertyDescriptor(element, 'offsetWidth');
    if (!widthDescriptor || widthDescriptor.configurable) {
      Object.defineProperty(element, 'offsetWidth', { value: 200, configurable: true });
    }

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // Baseline move.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 50,
      clientY: 0,
      bubbles: true,
      movementX: 50,
      movementY: 0,
    });

    await flushMicrotasks();

    const callsAfterForward = onProgress.mock.calls.length;

    // Move past the starting point in the opposite direction; progress is clamped to 0.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: -10,
      clientY: 0,
      bubbles: true,
      movementX: -60,
      movementY: 0,
    });

    await flushMicrotasks();

    const callsAfterReverse = onProgress.mock.calls.length;
    expect(callsAfterReverse).toBeGreaterThan(callsAfterForward);

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: -20,
      clientY: 0,
      bubbles: true,
      movementX: -10,
      movementY: 0,
    });

    await flushMicrotasks();

    expect(onProgress.mock.calls.length).toBeGreaterThan(callsAfterReverse);
    expect(onProgress.mock.calls.at(-1)?.[0]).toBe(0);
  });

  it('applies exponential damping for opposite-direction movement', async () => {
    await renderUpstream(() => <SwipeBox />);
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();
    expect(element.style.transition).toBe('none');

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 50,
      bubbles: true,
      movementX: 0,
      movementY: -50,
    });

    await flushMicrotasks();

    expect(element.style.getPropertyValue('--y')).not.toBe('0px');
  });

  it('preserves inline transform and transition when resetting drag styles', async () => {
    function SwipeBoxWithInlineStyles() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
      });

      return (
        <>
          <button type="button" onClick={swipe.reset}>
            Reset
          </button>
          <div
            data-testid="styled"
            ref={(element) => {
              ref.current = element;
            }}
            style={{
              ...swipe.getDragStyles(),
              transform: 'scale(0.9)',
              transition: 'opacity 200ms ease',
            }}
            {...swipe.getPointerProps()}
          />
        </>
      );
    }

    await renderUpstream(() => <SwipeBoxWithInlineStyles />);
    const element = screen.getByTestId('styled');
    const initialTransform = element.style.transform;
    const initialTransition = element.style.transition;

    async function moveTo(clientY: number, movementY: number) {
      fireEvent.pointerMove(element, {
        pointerId: 1,
        buttons: 1,
        clientX: 0,
        clientY,
        bubbles: true,
        pointerType: 'mouse',
        movementX: 0,
        movementY,
      });

      await flushMicrotasks();
    }

    expect(initialTransform).not.toBe('');
    expect(initialTransition).not.toBe('');

    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));

    await flushMicrotasks();

    expect(element.style.transform).toBe(initialTransform);
    expect(element.style.transition).toBe(initialTransition);

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    await moveTo(0, 0);
    await moveTo(12, 12);
    await moveTo(16, 4);

    fireEvent.pointerUp(element, {
      pointerId: 1,
      clientX: 0,
      clientY: 16,
      bubbles: true,
    });

    await flushMicrotasks();

    expect(element.style.transform).toBe(initialTransform);
    expect(element.style.transition).toBe(initialTransition);
  });

  it('applies the drag transform imperatively while swiping', async () => {
    await renderUpstream(() => <SwipeBox />);
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // The first move only establishes the drag baseline.
    fireEvent.pointerMove(element, {
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 40,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 40,
    });

    await flushMicrotasks();

    expect(element.style.transition).toBe('none');
    expect(element.style.transform).toMatch(/translate3d\(0px, ?40px, ?0(?:px)?\)/);
    expect(element.style.getPropertyValue('--y')).toBe('40px');
  });

  it('keeps the drag transform on a render that lags behind the swiping state', async () => {
    let initialGetDragStyles: (() => JSX.CSSProperties) | undefined;

    function SwipeBoxCaptureStyles() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
      });

      // Read the captured style getter again after the gesture starts.
      if (!swipe.swiping()) {
        initialGetDragStyles = swipe.getDragStyles;
      }

      return (
        <div
          data-testid="el"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxCaptureStyles />);
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // The first move only establishes the drag baseline.
    fireEvent.pointerMove(element, {
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 40,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 40,
    });

    await flushMicrotasks();

    // The gesture is active: `isSwipingRef` is true and the transform was written imperatively.
    expect(element.style.transition).toBe('none');

    // The lagging render's `getDragStyles` (captured while the `isSwiping` state was false) must
    // still emit `transition: 'none'` and the current drag transform, otherwise React would drop
    // the popup to its resting transform for a frame mid-gesture.
    expect(initialGetDragStyles).toBeDefined();
    const laggingStyles = initialGetDragStyles?.() ?? {};
    expect(laggingStyles.transition).toBe('none');
    expect(laggingStyles.transform).toMatch(/translate3d\(0px, ?40px, ?0(?:px)?\)/);
  });

  it('respects custom swipeThreshold', async () => {
    const onDismiss = vi.fn();

    function SwipeBoxThreshold() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        swipeThreshold: 10,
        onDismiss,
      });

      return (
        <div
          data-testid="el"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxThreshold />);
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // Baseline move.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    // Move beyond the custom 10px threshold.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
      movementX: 0,
      movementY: 20,
    });

    await flushMicrotasks();

    fireEvent.pointerUp(element, {
      pointerId: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });

    await flushMicrotasks();

    expect(onDismiss).toHaveBeenCalled();
  });

  // Solid has no StrictMode effect replay. Run the mounted-instance variant.
  it.each([false])('snapshots swipeThreshold for the active gesture (strict: %s)', async () => {
    const onDismiss = vi.fn();

    function SwipeBoxThreshold(props: { swipeThreshold: number }) {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        get swipeThreshold() {
          return props.swipeThreshold;
        },
        onDismiss,
      });

      return (
        <div
          data-testid="el"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    const { setProps } = await renderWithProps(renderUpstream, SwipeBoxThreshold, {
      swipeThreshold: 50,
    });
    const element = screen.getByTestId('el');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
    });

    await setProps({ swipeThreshold: 10 });

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });
    fireEvent.pointerUp(element, {
      pointerId: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });

    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 2,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    fireEvent.pointerMove(element, {
      pointerId: 2,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
    });
    fireEvent.pointerMove(element, {
      pointerId: 2,
      buttons: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });
    fireEvent.pointerUp(element, {
      pointerId: 2,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('fires onSwipingChange on start and end', async () => {
    const onSwipingChange = vi.fn();

    function SwipeBoxSwipingChange() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onSwipingChange,
      });

      return (
        <div
          data-testid="swiping"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxSwipingChange />);
    const element = screen.getByTestId('swiping');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerUp(element, {
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
    });

    await flushMicrotasks();

    expect(onSwipingChange).toHaveBeenCalledTimes(2);
    expect(onSwipingChange).toHaveBeenNthCalledWith(1, true);
    expect(onSwipingChange).toHaveBeenLastCalledWith(false);
  });

  it('cancels pointer swipe when the primary mouse button is released without pointerup', async () => {
    const onDismiss = vi.fn();
    const onSwipingChange = vi.fn();

    function SwipeBoxPointerCancel() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onDismiss,
        onSwipingChange,
      });

      return (
        <div
          data-testid="pointer-cancel"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxPointerCancel />);
    const element = screen.getByTestId('pointer-cancel');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 12,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 12,
    });

    await flushMicrotasks();

    expect(onSwipingChange).toHaveBeenCalledWith(true);
    expect(element.style.getPropertyValue('--y')).not.toBe('0px');

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 0,
      clientX: 0,
      clientY: 16,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 4,
    });

    await flushMicrotasks();

    expect(onSwipingChange).toHaveBeenLastCalledWith(false);
    expect(element.style.getPropertyValue('--y')).toBe('0px');
    expect(onDismiss).not.toHaveBeenCalled();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 0,
      clientX: 0,
      clientY: 40,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 24,
    });

    await flushMicrotasks();

    expect(element.style.getPropertyValue('--y')).toBe('0px');
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('commits the swipe when the primary button is released past the threshold without pointerup', async () => {
    const onDismiss = vi.fn();
    const onCancel = vi.fn();

    function SwipeBoxFlickRelease() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onDismiss,
        onCancel,
      });

      return (
        <div
          data-testid="flick-release"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxFlickRelease />);
    const element = screen.getByTestId('flick-release');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    // First move establishes the start position; the second provides the displacement.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    // On a fast trackpad flick the click releases just before pointerup, producing a trailing
    // `buttons: 0` pointermove. It must commit the gesture (past the threshold here), not cancel it.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 0,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('uses the final buttons:0 release move to decide dismissal when it crosses the threshold', async () => {
    const onDismiss = vi.fn();
    const onCancel = vi.fn();

    function SwipeBoxReleaseMove() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onDismiss,
        onCancel,
      });

      return (
        <div
          data-testid="release-move"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxReleaseMove />);
    const element = screen.getByTestId('release-move');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    // Last pressed move stays just BELOW the 40px threshold.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 35,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    // The trailing `buttons: 0` release move is the one that carries the threshold-crossing
    // displacement; it must be applied before the release is decided.
    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 0,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
    });
    await flushMicrotasks();

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('resets swiping when touch ends over a scrollable descendant', async () => {
    const onSwipingChange = vi.fn();

    function SwipeBoxTouchScrollableEnd() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onSwipingChange,
      });

      return (
        <div
          data-testid="touch-root"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getTouchProps()}
        >
          <div data-testid="touch-scroll" style={{ 'overflow-y': 'auto', 'max-height': '40px' }}>
            <div style={{ height: '120px' }} />
          </div>
        </div>
      );
    }

    await renderUpstream(() => <SwipeBoxTouchScrollableEnd />);

    const root = screen.getByTestId('touch-root');
    const scroll = screen.getByTestId('touch-scroll');

    const scrollHeightDescriptor = Object.getOwnPropertyDescriptor(scroll, 'scrollHeight');
    if (!scrollHeightDescriptor || scrollHeightDescriptor.configurable) {
      Object.defineProperty(scroll, 'scrollHeight', { value: 120, configurable: true });
    }

    const clientHeightDescriptor = Object.getOwnPropertyDescriptor(scroll, 'clientHeight');
    if (!clientHeightDescriptor || clientHeightDescriptor.configurable) {
      Object.defineProperty(scroll, 'clientHeight', { value: 40, configurable: true });
    }

    fireEvent.touchStart(root, {
      touches: [
        createTouch(root, {
          clientX: 0,
          clientY: 0,
        }),
      ],
    });

    await flushMicrotasks();

    fireEvent.touchMove(root, {
      touches: [
        createTouch(root, {
          clientX: 0,
          clientY: 20,
        }),
      ],
    });

    await flushMicrotasks();

    fireEvent.touchEnd(scroll, {
      changedTouches: [
        createTouch(scroll, {
          clientX: 0,
          clientY: 20,
        }),
      ],
    });

    await flushMicrotasks();

    expect(onSwipingChange).toHaveBeenCalledTimes(2);
    expect(onSwipingChange).toHaveBeenNthCalledWith(1, true);
    expect(onSwipingChange).toHaveBeenLastCalledWith(false);
    expect(root.style.getPropertyValue('--y')).toBe('0px');
  });

  it('allows onRelease to override dismissal', async () => {
    const onDismiss = vi.fn();
    const onRelease = vi.fn(() => false);

    function SwipeBoxReleaseOverride() {
      const ref = createRef<HTMLDivElement>(null);
      const swipe = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        swipeThreshold: 10,
        onDismiss,
        onRelease,
      });

      return (
        <div
          data-testid="release"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipe.getDragStyles()}
          {...swipe.getPointerProps()}
        />
      );
    }

    await renderUpstream(() => <SwipeBoxReleaseOverride />);
    const element = screen.getByTestId('release');

    fireEvent.pointerDown(element, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 0,
      bubbles: true,
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(element, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
      movementX: 0,
      movementY: 20,
    });

    await flushMicrotasks();

    fireEvent.pointerUp(element, {
      pointerId: 1,
      clientX: 0,
      clientY: 20,
      bubbles: true,
    });

    await flushMicrotasks();

    expect(onRelease).toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('ignores pointer interactions that were default prevented', async () => {
    const onSwipeStart = vi.fn();

    function SwipeBoxWithPreventedChild() {
      const ref = createRef<HTMLDivElement>(null);
      const swipeDismiss = useSwipeDismiss({
        enabled: true,
        directions: ['down'],
        elementRef: ref,
        movementCssVars: { x: '--x', y: '--y' },
        onSwipeStart,
      });

      return (
        <div
          data-testid="root"
          ref={(element) => {
            ref.current = element;
          }}
          style={swipeDismiss.getDragStyles()}
          {...swipeDismiss.getPointerProps()}
        >
          <div data-testid="child" onPointerDown={(event) => event.preventDefault()} />
        </div>
      );
    }

    await renderUpstream(() => <SwipeBoxWithPreventedChild />);

    const root = screen.getByTestId('root');
    const child = screen.getByTestId('child');

    fireEvent.pointerDown(child, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 0,
      clientY: 100,
      bubbles: true,
      pointerType: 'mouse',
      movementX: 0,
      movementY: 0,
    });

    await flushMicrotasks();

    fireEvent.pointerMove(child, {
      pointerId: 1,
      buttons: 1,
      clientX: 0,
      clientY: 150,
      bubbles: true,
      movementX: 0,
      movementY: 50,
    });

    await flushMicrotasks();

    expect(onSwipeStart).not.toHaveBeenCalled();
    expect(root.style.getPropertyValue('--y')).toBe('0px');
  });
});

function SwipeProgressBox(props: { onProgress: (progress: number) => void }) {
  const ref = createRef<HTMLDivElement>(null);
  const swipe = useSwipeDismiss({
    enabled: true,
    directions: ['right'],
    elementRef: ref,
    movementCssVars: { x: '--x', y: '--y' },
    onProgress: props.onProgress,
  });

  return (
    <div
      data-testid="progress"
      ref={(element) => {
        ref.current = element;
      }}
      style={swipe.getDragStyles()}
      {...swipe.getPointerProps()}
    />
  );
}

function createTouch(target: EventTarget, point: { clientX: number; clientY: number }) {
  if (typeof Touch === 'function') {
    return new Touch({
      identifier: 1,
      target,
      ...point,
    });
  }

  return point;
}
