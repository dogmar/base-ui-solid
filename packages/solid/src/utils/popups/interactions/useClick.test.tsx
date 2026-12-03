import { Dynamic } from '@solidjs/web';
import { vi, beforeEach, afterEach, test , describe, it, expect } from 'vitest';
import { fireEvent , screen, render } from '@solidjs/testing-library';
import { act, flushMicrotasks , isJSDOM, useTestInteractions } from '#test-utils';
import { createSignal, flush } from 'solid-js';
import userEvent from '@testing-library/user-event';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';
import { useHoverPopupInteraction } from './useHoverPopupInteraction';
import { useHoverTriggerInteraction } from './useHoverTriggerInteraction';
import { REASONS } from '../../../internals/reasons';
import type { UseFloatingOptions } from '../types';
import { useClick } from './useClick';
import { useFloatingRootStore } from '../floating-root/useFloatingRootStore';
import { mergeProps } from '../../../merge-props';
import type { UseClickProps } from './useClick';

function App(props: UseClickProps & { initiallyOpen?: boolean }) {
  const [open, setOpen] = createSignal(props.initiallyOpen ?? false, { ownedWrite: true });
  const [reference, setReference] = createSignal<Element | null>(null);
  const [floating, setFloating] = createSignal<HTMLElement | null>(null);

  const store = useFloatingRootStore({
    get open() {
      return open();
    },
    onOpenChange: (nextOpen: boolean) => setOpen(nextOpen),
    elements: {
      get anchor() {
        return reference();
      },
      get positionerElement() {
        return floating();
      },
    },
  });

  const click = useClick(store, props);

  return (
    <>
      <button
        {...mergeProps(click.reference, {})}
        ref={(el: HTMLButtonElement) => setReference(el)}
        data-testid="reference"
      />
      {open() && <div role="tooltip" ref={(el: HTMLDivElement) => setFloating(el)} />}
    </>
  );
}

describe('useClick', () => {
  it('opens on click and toggles closed on repeated click', async () => {
    const user = userEvent.setup();
    render(() => <App />);
    const button = screen.getByTestId('reference');

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();

    await user.click(button);
    flush();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('does not close on repeated click when toggle is false', async () => {
    const user = userEvent.setup();
    render(() => <App toggle={false} />);
    const button = screen.getByTestId('reference');

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();
  });

  it('does nothing when disabled', async () => {
    const user = userEvent.setup();
    render(() => <App enabled={false} />);

    await user.click(screen.getByTestId('reference'));
    flush();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  describe.skipIf(!isJSDOM)('event handling', () => {
    beforeEach(() => {
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
        (callback: FrameRequestCallback): number => {
          callback(0);
          return 0;
        },
      );
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });

    test('opens and closes on repeated clicks', async () => {
      render(() => <ClickFixture />);

      const button = screen.getByRole('button');

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      await click(button);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      await click(button);
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    test('keeps open on repeated clicks when toggle is false', async () => {
      render(() => <ClickFixture toggle={false} />);

      const button = screen.getByRole('button');

      await click(button);
      await click(button);

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('opens from the mousedown event path', async () => {
      render(() => <ClickFixture event="mousedown" />);

      const button = screen.getByRole('button');

      await pressMouse(button);
      await flushMicrotasks();
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('closes from the mousedown event path', async () => {
      render(() => <ClickFixture event="mousedown" initialOpen />);

      const button = screen.getByRole('button');

      await pressMouse(button);
      await flushMicrotasks();
      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    test('ignores the click event after mousedown when event is mousedown-only', async () => {
      render(() => <ClickFixture event="mousedown-only" />);

      const button = screen.getByRole('button');

      await pressMouse(button);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      await click(button);
      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('ignores mouse input when ignoreMouse is true', async () => {
      render(() => <ClickFixture ignoreMouse />);

      const button = screen.getByRole('button');

      fireEvent.pointerDown(button, { pointerType: 'mouse' });
      fireEvent.click(button);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    test('delays touch opening when touchOpenDelay is set', async () => {
      vi.useFakeTimers();

      render(() => <ClickFixture touchOpenDelay={100} />);

      const button = screen.getByRole('button');

      fireEvent.pointerDown(button, { pointerType: 'touch' });
      fireEvent.click(button);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('delays touch opening from the deferred mousedown event path', async () => {
      vi.useFakeTimers();

      const frameCallbacks: FrameRequestCallback[] = [];
      vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        frameCallbacks.push(callback);
        return frameCallbacks.length;
      });

      render(() => <ClickFixture event="mousedown" touchOpenDelay={100} />);

      const button = screen.getByRole('button');

      await act(async () => {
        button.dispatchEvent(createPointerEvent('pointerdown', 'touch'));
        button.dispatchEvent(createMouseEvent('mousedown'));
        button.dispatchEvent(createMouseEvent('click'));
      });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      await act(async () => {
        frameCallbacks.forEach((callback) => callback(0));
      });

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('does not delay touch closing', async () => {
      vi.useFakeTimers();

      render(() => <ClickFixture initialOpen touchOpenDelay={100} />);

      const button = screen.getByRole('button');

      fireEvent.pointerDown(button, { pointerType: 'touch' });
      fireEvent.click(button);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    test('uses the configured reason', async () => {
      const onOpenChange = vi.fn();

      render(() => (
        <ClickFixture onOpenChange={onOpenChange} reason={REASONS.inputPress} typeable />
      ));

      await click(screen.getByRole('textbox'));

      expect(onOpenChange).toHaveBeenCalledWith(
        true,
        expect.objectContaining({ reason: REASONS.inputPress }),
      );
    });

    test('stickIfOpen true keeps a hover-opened popup open on first click', async () => {
      function HoverClickApp() {
        const [open, setOpen] = createSignal(false);
        const { refs, context } = useFloating({
          get open() {
            return open();
          },
          onOpenChange: setOpen,
        });
        const hoverReferenceProps = useHoverTriggerInteraction(context.rootStore, {
          triggerElementRef: refs.domReference,
        });
        useHoverPopupInteraction(context.rootStore);
        const { getReferenceProps, getFloatingProps } = useTestInteractions([
          { reference: hoverReferenceProps },
          useClick(context.rootStore, { stickIfOpen: true }),
        ]);

        return (
          <>
            <button {...getReferenceProps({ ref: refs.setReference })} />
            {open() && <div role="tooltip" {...getFloatingProps({ ref: refs.setFloating })} />}
          </>
        );
      }

      render(() => <HoverClickApp />);

      const button = screen.getByRole('button');

      await hover(button);
      await click(button);

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    });

    test('stickIfOpen false closes a hover-opened popup on first click', async () => {
      function HoverClickApp() {
        const [open, setOpen] = createSignal(false);
        const { refs, context } = useFloating({
          get open() {
            return open();
          },
          onOpenChange: setOpen,
        });
        const hoverReferenceProps = useHoverTriggerInteraction(context.rootStore, {
          triggerElementRef: refs.domReference,
        });
        useHoverPopupInteraction(context.rootStore);
        const { getReferenceProps, getFloatingProps } = useTestInteractions([
          { reference: hoverReferenceProps },
          useClick(context.rootStore, { stickIfOpen: false }),
        ]);

        return (
          <>
            <button {...getReferenceProps({ ref: refs.setReference })} />
            {open() && <div role="tooltip" {...getFloatingProps({ ref: refs.setFloating })} />}
          </>
        );
      }

      render(() => <HoverClickApp />);

      const button = screen.getByRole('button');

      await hover(button);
      await click(button);

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });
  });
});

function ClickFixture(
  props: UseClickProps & {
    initialOpen?: boolean;
    onOpenChange?: UseFloatingOptions['onOpenChange'];
    typeable?: boolean;
  },
) {
  const [open, setOpen] = createSignal(props.initialOpen ?? false);
  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange(nextOpen, details) {
      props.onOpenChange?.(nextOpen, details);
      setOpen(nextOpen);
    },
  });
  const { getReferenceProps, getFloatingProps } = useTestInteractions([
    useClick(context.rootStore, props),
  ]);
  const Reference = (props.typeable ?? false) ? 'input' : 'button';

  return (
    <>
      <Dynamic
        component={Reference}
        data-testid="reference"
        {...getReferenceProps({ ref: refs.setReference })}
      />
      {open() && <div role="tooltip" {...getFloatingProps({ ref: refs.setFloating })} />}
    </>
  );
}

function createMouseEvent(type: string, options: MouseEventInit = {}) {
  return new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    button: 0,
    ...options,
  });
}

function createPointerEvent(type: string, pointerType: PointerEvent['pointerType']) {
  const event = createMouseEvent(type) as PointerEvent;
  Object.defineProperty(event, 'pointerType', {
    value: pointerType,
  });
  return event;
}

async function click(element: Element) {
  await act(async () => {
    element.dispatchEvent(createMouseEvent('click'));
  });
}

async function pressMouse(element: Element) {
  await act(async () => {
    element.dispatchEvent(createPointerEvent('pointerdown', 'mouse'));
    element.dispatchEvent(createMouseEvent('mousedown'));
    element.dispatchEvent(createMouseEvent('click'));
  });
}

async function hover(element: Element) {
  await act(async () => {
    element.dispatchEvent(createMouseEvent('mouseover', { relatedTarget: document.body }));
    element.dispatchEvent(createMouseEvent('mouseenter', { relatedTarget: document.body }));
  });
}
