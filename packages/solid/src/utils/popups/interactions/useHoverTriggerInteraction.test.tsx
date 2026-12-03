import { vi, expect, it, describe, beforeEach, afterEach } from 'vitest';
import { Show, createRenderEffect, createSignal, flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { mergePropsN } from '../../../merge-props';
import { createRef } from '../../../solid-utils/refs';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';
import { safePolygon } from './safePolygon';
import { useHoverPopupInteraction } from './useHoverPopupInteraction';
import { getHoverIntent } from './hoverIntent';
import { useHoverTriggerInteraction } from './useHoverTriggerInteraction';
import type { UseHoverTriggerInteractionProps } from './useHoverTriggerInteraction';
import type { FloatingRootStore } from '../floating-root/FloatingRootStore';
import { REASONS } from '../../../internals/reasons';
import { createChangeEventDetails } from '../../../internals/createBaseUIEventDetails';
import type { BaseUIChangeEventDetails } from '../../../internals/createBaseUIEventDetails';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('useHoverTriggerInteraction', () => {
  // Solid commits the current options in a render effect. The test below covers that phase.
  it.todo('updates the handleClose options during render');

  it('updates the handleClose options after render', () => {
    let blockPointerEvents: () => boolean | undefined = () => undefined;

    function App(props: { block: boolean }) {
      const { context } = useFloating();
      useHoverTriggerInteraction(context.rootStore, {
        get handleClose() {
          return safePolygon({ blockPointerEvents: props.block });
        },
      });
      const hoverIntent = getHoverIntent(context.rootStore);
      blockPointerEvents = () => hoverIntent.handleCloseOptions?.blockPointerEvents;

      return null;
    }

    const [block, setBlock] = createSignal(false);
    render(() => <App block={block()} />);
    flush();
    expect(blockPointerEvents()).toBe(false);

    setBlock(true);
    flush();
    expect(blockPointerEvents()).toBe(true);
  });

  it('does not treat child target as inactive when handlers are on a wrapper', async () => {
    const onOpenChange = vi.fn();

    function App() {
      const [open, setOpen] = createSignal(true, { ownedWrite: true });
      const triggerElementRef = createRef<Element>();
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange(nextOpen, details) {
          onOpenChange(nextOpen, details);
          setOpen(nextOpen);
        },
      });

      const hoverProps = useHoverTriggerInteraction(context.rootStore, {
        mouseOnly: true,
        restMs: 100,
        delay: { close: 0 },
        move: false,
        triggerElementRef,
      });

      return (
        <>
          <div data-testid="wrapper" {...mergePropsN([hoverProps])}>
            <button
              data-testid="trigger"
              ref={(node: HTMLElement) => {
                refs.setReference(node);
                triggerElementRef.current = node;
              }}
            />
          </div>
          <Show when={open()}>
            <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
          </Show>
        </>
      );
    }

    render(() => <App />);
    flush();

    const wrapper = screen.getByTestId('wrapper');
    const trigger = screen.getByTestId('trigger');

    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
    fireEvent.mouseEnter(wrapper);
    fireEvent.mouseMove(trigger, { movementX: 10, movementY: 0 });

    await settle();

    // Moving over the active trigger should not emit a redundant openchange.
    expect(onOpenChange).toHaveBeenCalledTimes(0);
    expect(screen.queryByRole('tooltip')).not.toBe(null);
  });

  it('does not treat a synthetic child target as inactive when the native path differs', async () => {
    const onOpenChange = vi.fn();

    function App() {
      const [open, setOpen] = createSignal(true, { ownedWrite: true });
      const triggerElementRef = createRef<Element>();
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange(nextOpen, details) {
          onOpenChange(nextOpen, details);
          setOpen(nextOpen);
        },
      });

      const hoverProps = useHoverTriggerInteraction(context.rootStore, {
        mouseOnly: true,
        restMs: 100,
        delay: { close: 0 },
        move: false,
        triggerElementRef,
      });

      return (
        <>
          <div data-testid="wrapper" {...mergePropsN([hoverProps])}>
            <button
              data-testid="trigger"
              ref={(node: HTMLElement) => {
                refs.setReference(node);
                triggerElementRef.current = node;
                context.rootStore.context.triggerElements.add('trigger', node);
              }}
            >
              <span data-testid="child" />
            </button>
          </div>
          <button
            data-testid="other-trigger"
            ref={(node: HTMLElement) => {
              context.rootStore.context.triggerElements.add('other-trigger', node);
            }}
          />
          <Show when={open()}>
            <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
          </Show>
        </>
      );
    }

    render(() => <App />);
    flush();

    const wrapper = screen.getByTestId('wrapper');
    const trigger = screen.getByTestId('trigger');
    const otherTrigger = screen.getByTestId('other-trigger');
    const child = screen.getByTestId('child');

    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
    // Entering the active trigger clears `blockMouseMove`, so a misclassified move would reopen.
    fireEvent.mouseEnter(trigger);

    const event = new MouseEvent('mousemove', { bubbles: true });
    Object.defineProperties(event, {
      // Deliberately skew the native path so `getTarget(nativeEvent)` resolves to another
      // registered trigger while the listener's `event.target` remains `child`.
      composedPath: {
        configurable: true,
        value: () => [otherTrigger, wrapper],
      },
      movementX: {
        configurable: true,
        value: 10,
      },
      movementY: {
        configurable: true,
        value: 0,
      },
    });

    fireEvent(child, event);

    await settle();

    expect(onOpenChange).toHaveBeenCalledTimes(0);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });

  it('treats disabled child trigger as inactive in wrapper fallback mode', async () => {
    const onOpenChange = vi.fn();

    function App() {
      const [open, setOpen] = createSignal(true, { ownedWrite: true });
      const triggerElementRef = createRef<Element>();
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange(nextOpen, details) {
          onOpenChange(nextOpen, details);
          setOpen(nextOpen);
        },
      });

      const hoverProps = useHoverTriggerInteraction(context.rootStore, {
        mouseOnly: true,
        restMs: 100,
        delay: { close: 0 },
        move: false,
        triggerElementRef,
      });

      return (
        <>
          <button
            data-testid="active-trigger"
            ref={(node: HTMLElement) => {
              refs.setReference(node);
              triggerElementRef.current = node;
            }}
          />
          <div data-testid="inactive-wrapper" {...mergePropsN([hoverProps])}>
            <button
              data-testid="disabled-trigger"
              data-trigger-disabled
              ref={(node: HTMLElement) => {
                context.rootStore.context.triggerElements.add('disabled-trigger', node);
              }}
            />
          </div>
          <Show when={open()}>
            <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
          </Show>
        </>
      );
    }

    render(() => <App />);
    flush();

    const activeTrigger = screen.getByTestId('active-trigger');
    const wrapper = screen.getByTestId('inactive-wrapper');
    const disabledTrigger = screen.getByTestId('disabled-trigger');

    fireEvent.pointerEnter(activeTrigger, { pointerType: 'mouse' });
    fireEvent.mouseEnter(activeTrigger);
    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
    fireEvent.mouseMove(disabledTrigger, { movementX: 10, movementY: 0 });

    await settle();

    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('tooltip')).not.toBe(null);
  });

  it('reopens immediately for same trigger in delegated wrapper mode during close transition', async () => {
    const onOpenChange = vi.fn();
    const closeFromHoverRef: { current: (() => void) | null } = { current: null };

    function App() {
      const [open, setOpen] = createSignal(true, { ownedWrite: true });
      const triggerElementRef = createRef<Element>();
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange(nextOpen, details) {
          onOpenChange(nextOpen, details);
          setOpen(nextOpen);
        },
      });

      closeFromHoverRef.current = () => {
        context.rootStore.setOpen(
          false,
          createChangeEventDetails(
            REASONS.triggerHover,
            new MouseEvent('mouseleave'),
          ) as BaseUIChangeEventDetails<string>,
        );
      };

      // Simulate active close transition lifecycle while closed.
      createRenderEffect(
        () => open(),
        (isOpen) => {
          (context.rootStore as FloatingRootStore).set(
            'transitionStatus',
            isOpen ? undefined : 'ending',
          );
        },
      );

      const hoverProps = useHoverTriggerInteraction(context.rootStore, {
        mouseOnly: true,
        move: false,
        delay: { open: 500, close: 0 },
        triggerElementRef,
      });

      return (
        <>
          <div
            data-testid="wrapper"
            {...mergePropsN([hoverProps])}
            ref={(node: HTMLElement) => {
              triggerElementRef.current = node;
            }}
          >
            <button
              data-testid="trigger"
              ref={(node: HTMLElement) => {
                refs.setReference(node);
              }}
            />
          </div>
          <Show when={open()}>
            <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
          </Show>
        </>
      );
    }

    render(() => <App />);
    flush();

    const wrapper = screen.getByTestId('wrapper');
    await settle();

    closeFromHoverRef.current?.();
    await settle();
    expect(screen.queryByRole('tooltip')).toBe(null);

    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
    fireEvent.mouseEnter(wrapper);

    await settle();

    // Close from hover + immediate reopen without waiting open delay.
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    expect(onOpenChange.mock.calls[1][0]).toBe(true);
    expect(screen.queryByRole('tooltip')).not.toBe(null);
  });

  describe('hover semantics', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    function App(props: UseHoverTriggerInteractionProps) {
      const [open, setOpen] = createSignal(false, { ownedWrite: true });
      const triggerElementRef = createRef<Element>();
      const { refs, context } = useFloating({
        get open() {
          return open();
        },
        onOpenChange: (o) => setOpen(o),
      });
      const referenceProps = useHoverTriggerInteraction(context.rootStore, {
        triggerElementRef,
        get restMs() {
          return props.restMs;
        },
        get delay() {
          return props.delay;
        },
      });
      useHoverPopupInteraction(context.rootStore);

      return (
        <>
          <button
            {...mergePropsN([referenceProps])}
            ref={(node: HTMLElement) => {
              refs.setReference(node);
              triggerElementRef.current = node;
            }}
          />
          <Show when={open()}>
            <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
          </Show>
        </>
      );
    }

    it('opens on mouseenter', async () => {
      render(() => <App />);
      flush();

      fireEvent.mouseEnter(screen.getByRole('button'));
      flush();

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
      await settle();
    });

    it('closes on mouseleave', () => {
      render(() => <App />);
      flush();

      fireEvent.mouseEnter(screen.getByRole('button'));
      flush();
      fireEvent.mouseLeave(screen.getByRole('button'));
      flush();

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    it('closes when the pointer moves onto the floating element without safePolygon', async () => {
      render(() => <App />);
      flush();

      fireEvent.mouseEnter(screen.getByRole('button'));
      await settle();

      fireEvent(
        screen.getByRole('button'),
        new MouseEvent('mouseleave', { relatedTarget: screen.getByRole('tooltip') }),
      );
      flush();

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
    });

    describe('prop: delay', () => {
      it('symmetric number', async () => {
        render(() => <App delay={1000} />);
        flush();

        fireEvent.mouseEnter(screen.getByRole('button'));

        vi.advanceTimersByTime(999);
        await settle();

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

        vi.advanceTimersByTime(1);
        await settle();

        expect(screen.getByRole('tooltip')).toBeInTheDocument();
      });

      it('open', async () => {
        render(() => <App delay={{ open: 500 }} />);
        flush();

        fireEvent.mouseEnter(screen.getByRole('button'));

        vi.advanceTimersByTime(499);
        await settle();

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

        vi.advanceTimersByTime(1);
        await settle();

        expect(screen.getByRole('tooltip')).toBeInTheDocument();
      });

      it('close', async () => {
        render(() => <App delay={{ close: 500 }} />);
        flush();

        fireEvent.mouseEnter(screen.getByRole('button'));
        flush();
        fireEvent.mouseLeave(screen.getByRole('button'));

        vi.advanceTimersByTime(499);
        await settle();

        expect(screen.getByRole('tooltip')).toBeInTheDocument();

        vi.advanceTimersByTime(1);
        await settle();

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      });

      it('open with close 0', async () => {
        render(() => <App delay={{ open: 500 }} />);
        flush();

        fireEvent.mouseEnter(screen.getByRole('button'));

        vi.advanceTimersByTime(499);
        await settle();

        fireEvent.mouseLeave(screen.getByRole('button'));

        vi.advanceTimersByTime(1);
        await settle();

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      });

      it('restMs + nullish open delay should respect restMs', async () => {
        render(() => <App restMs={100} delay={{ close: 100 }} />);
        flush();

        fireEvent.mouseEnter(screen.getByRole('button'));

        vi.advanceTimersByTime(99);
        await settle();

        expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
      });
    });

    it('restMs', async () => {
      render(() => <App restMs={100} />);
      flush();

      const button = screen.getByRole('button');

      const originalDispatchEvent = button.dispatchEvent;
      const spy = vi.spyOn(button, 'dispatchEvent').mockImplementation((event) => {
        Object.defineProperty(event, 'movementX', { value: 10 });
        Object.defineProperty(event, 'movementY', { value: 10 });
        return originalDispatchEvent.call(button, event);
      });

      fireEvent.mouseMove(button);

      vi.advanceTimersByTime(99);
      await settle();

      fireEvent.mouseMove(button);

      vi.advanceTimersByTime(1);
      await settle();

      expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

      fireEvent.mouseMove(button);

      vi.advanceTimersByTime(100);
      await settle();

      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      spy.mockRestore();
    });

    it('restMs does not reset timer for minor mouse movement', async () => {
      render(() => <App restMs={100} />);
      flush();

      const button = screen.getByRole('button');

      const originalDispatchEvent = button.dispatchEvent;
      const spy = vi.spyOn(button, 'dispatchEvent').mockImplementation((event) => {
        Object.defineProperty(event, 'movementX', { value: 1 });
        Object.defineProperty(event, 'movementY', { value: 0 });
        return originalDispatchEvent.call(button, event);
      });

      fireEvent.mouseMove(button);

      vi.advanceTimersByTime(99);
      await settle();

      fireEvent.mouseMove(button);

      vi.advanceTimersByTime(1);
      await settle();

      expect(screen.getByRole('tooltip')).toBeInTheDocument();

      spy.mockRestore();
    });

    it('reports the hover reason', async () => {
      const reasons: string[] = [];

      function ReasonApp() {
        const [open, setOpen] = createSignal(false, { ownedWrite: true });
        const triggerElementRef = createRef<Element>();
        const { refs, context } = useFloating({
          get open() {
            return open();
          },
          onOpenChange(nextOpen, details) {
            reasons.push(details.reason);
            setOpen(nextOpen);
          },
        });
        const referenceProps = useHoverTriggerInteraction(context.rootStore, {
          triggerElementRef,
        });

        return (
          <>
            <button
              {...mergePropsN([referenceProps])}
              ref={(node: HTMLElement) => {
                refs.setReference(node);
                triggerElementRef.current = node;
              }}
            />
            <Show when={open()}>
              <div role="tooltip" ref={(el: HTMLElement) => refs.setFloating(el)} />
            </Show>
          </>
        );
      }

      render(() => <ReasonApp />);
      flush();
      const button = screen.getByRole('button');
      fireEvent.mouseEnter(button);
      await settle();
      fireEvent.mouseLeave(button);
      flush();

      expect(reasons).toEqual([REASONS.triggerHover, REASONS.triggerHover]);
    });
  });
});
