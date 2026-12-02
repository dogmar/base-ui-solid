import { vi, expect, describe, it, beforeEach, afterEach, onTestFinished } from 'vitest';
import { Show, createSignal, flush, onCleanup } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { mergePropsN } from '../../../merge-props';
import { createRef } from '../../../solid-utils/refs';
import { useFloatingRootStore } from '../floating-root/useFloatingRootStore';
import { PopupTreeContext, PopupTreeNode } from '../tree/PopupTree';
import { PopupTreeRegistry } from '../tree/PopupTreeRegistry';
import { useHoverPopupInteraction } from './useHoverPopupInteraction';
import { useHoverTriggerInteraction } from './useHoverTriggerInteraction';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('useHoverPopupInteraction', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function App(props: { closeDelay?: number; nodeId?: string }) {
    const [open, setOpen] = createSignal(false, { ownedWrite: true });
    const [anchor, setAnchor] = createSignal<Element | null>(null, { ownedWrite: true });
    const [positioner, setPositioner] = createSignal<HTMLElement | null>(null, {
      ownedWrite: true,
    });
    const triggerElementRef = createRef<Element>();
    const store = useFloatingRootStore({
      get open() {
        return open();
      },
      onOpenChange: (o) => setOpen(o),
      get nodeId() {
        return props.nodeId;
      },
      elements: {
        get anchor() {
          return anchor();
        },
        get positionerElement() {
          return positioner();
        },
      },
    });
    const referenceProps = useHoverTriggerInteraction(store, {
      triggerElementRef,
      get delay() {
        return { close: props.closeDelay };
      },
    });
    useHoverPopupInteraction(store, {
      get closeDelay() {
        return props.closeDelay;
      },
    });

    return (
      <>
        <button
          {...mergePropsN([referenceProps])}
          ref={(node: HTMLElement) => {
            setAnchor(node);
            triggerElementRef.current = node;
          }}
        />
        <Show when={open()}>
          {(_) => {
            onCleanup(() => setPositioner(null));
            return <div role="tooltip" ref={(el: HTMLDivElement) => setPositioner(el)} />;
          }}
        </Show>
      </>
    );
  }

  it('closes after the close delay when the pointer leaves the floating element', async () => {
    render(() => <App closeDelay={100} />);
    flush();

    const button = screen.getByRole('button');
    fireEvent.mouseEnter(button);
    await settle();

    const tooltip = screen.getByRole('tooltip');
    fireEvent(button, new MouseEvent('mouseleave', { relatedTarget: tooltip }));
    fireEvent.mouseEnter(tooltip);
    fireEvent.mouseLeave(tooltip);

    vi.advanceTimersByTime(99);
    await settle();

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('keeps the popup open when the floating element is entered before closeDelay elapses', async () => {
    render(() => <App closeDelay={500} />);
    flush();

    const button = screen.getByRole('button');
    fireEvent.mouseEnter(button);
    await settle();

    const tooltip = screen.getByRole('tooltip');
    fireEvent(button, new MouseEvent('mouseleave', { relatedTarget: tooltip }));

    vi.advanceTimersByTime(499);
    await settle();

    fireEvent.mouseEnter(tooltip);

    vi.advanceTimersByTime(500);
    await settle();

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    fireEvent.mouseLeave(tooltip);

    vi.advanceTimersByTime(499);
    await settle();

    expect(screen.getByRole('tooltip')).toBeInTheDocument();

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it.each([
    { childState: 'open', childOpen: true },
    { childState: 'closed', childOpen: false },
  ])(
    'keeps the popup open when the pointer leaves it for the floating element of a $childState descendant',
    async ({ childOpen }) => {
      const tree = new PopupTreeRegistry();
      const childFloating = document.createElement('div');
      document.body.appendChild(childFloating);
      onTestFinished(() => childFloating.remove());
      tree.addNode({
        id: 'child',
        parentId: 'root',
        context: {
          open: () => childOpen,
          elements: { floating: () => childFloating, domReference: () => null },
          rootStore: { context: {} },
        },
      });

      render(() => (
        <PopupTreeContext value={tree}>
          <App closeDelay={100} nodeId="root" />
        </PopupTreeContext>
      ));
      flush();

      const button = screen.getByRole('button');
      fireEvent.mouseEnter(button);
      await settle();

      const tooltip = screen.getByRole('tooltip');
      fireEvent(button, new MouseEvent('mouseleave', { relatedTarget: tooltip }));
      fireEvent.mouseEnter(tooltip);
      fireEvent.mouseLeave(tooltip, { relatedTarget: childFloating });

      vi.advanceTimersByTime(200);
      await settle();

      expect(screen.getByRole('tooltip')).toBeInTheDocument();
    },
  );

  it.each([
    { name: 'stays open', childOpen: true },
    { name: 'closes', childOpen: false },
  ])(
    'uses the node it renders in for a popup without its own node, and $name on leave',
    async ({ childOpen }) => {
      const tree = new PopupTreeRegistry();
      tree.addNode({
        id: 'child',
        parentId: 'root',
        context: {
          open: () => childOpen,
          elements: { floating: () => null, domReference: () => null },
          rootStore: { context: {} },
        },
      });

      render(() => (
        <PopupTreeContext value={tree}>
          <PopupTreeNode id="root">
            <App closeDelay={100} />
          </PopupTreeNode>
        </PopupTreeContext>
      ));
      flush();

      const button = screen.getByRole('button');
      fireEvent.mouseEnter(button);
      await settle();

      const tooltip = screen.getByRole('tooltip');
      fireEvent(button, new MouseEvent('mouseleave', { relatedTarget: tooltip }));
      fireEvent.mouseEnter(tooltip);
      fireEvent.mouseLeave(tooltip, { relatedTarget: document.body });

      vi.advanceTimersByTime(200);
      await settle();

      expect(screen.queryByRole('tooltip') != null).toBe(childOpen);
    },
  );
});
