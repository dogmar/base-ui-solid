import { vi, expect, describe, test, it, beforeEach } from 'vitest';
import { createRenderEffect, createSignal, flush, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen } from '@solidjs/testing-library';

import { isJSDOM } from '#test-utils';
import { mergePropsN } from '../../../merge-props';
import { useFloating } from '../../../../test/floating-ui-tests/useFloating';
import { useHoverPopupInteraction } from '../interactions/useHoverPopupInteraction';
import { useHoverTriggerInteraction } from '../interactions/useHoverTriggerInteraction';
import { getDelay } from '../interactions/useHoverShared';
import { FloatingDelayGroup, useDelayGroup } from './FloatingDelayGroup';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

interface Props {
  label: string;
  testid: string;
  onUpdate?: () => void;
}

function Tooltip(props: Props): JSX.Element {
  const [open, setOpen] = createSignal(false, { ownedWrite: true });

  const { refs, context } = useFloating({
    get open() {
      return open();
    },
    onOpenChange: setOpen,
  });

  const closeForSibling = () => setOpen(false);
  const { delayRef, isInstantPhase } = useDelayGroup(
    Object.assign(context.rootStore, { closeForSibling }),
    {
      get open() {
        return open();
      },
    },
  );
  const hoverReferenceProps = useHoverTriggerInteraction(context.rootStore, {
    delay: () => delayRef.current,
    triggerElementRef: refs.domReference,
  });
  useHoverPopupInteraction(context.rootStore, {
    closeDelay: () => getDelay(delayRef.current, 'close') ?? 0,
  });

  createRenderEffect(
    () => [open(), isInstantPhase()],
    () => props.onUpdate?.(),
  );
  return (
    <>
      <button
        data-testid={props.testid}
        data-instant-phase={isInstantPhase() ? '' : undefined}
        ref={(el: HTMLElement) => refs.setReference(el)}
        {...mergePropsN([hoverReferenceProps])}
      />
      <Show when={open()}>
        <div
          data-testid={`floating-${props.label}`}
          ref={(el: HTMLElement) => refs.setFloating(el)}
        >
          {props.label}
        </div>
      </Show>
    </>
  );
}

function App(): JSX.Element {
  return (
    <FloatingDelayGroup delay={{ open: 1000, close: 200 }}>
      <Tooltip label="one" testid="reference-one" />
      <Tooltip label="two" testid="reference-two" />
      <Tooltip label="three" testid="reference-three" />
    </FloatingDelayGroup>
  );
}

describe.skipIf(!isJSDOM)('FloatingDelayGroup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  test('groups delays correctly', async () => {
    render(() => <App />);
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-one'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();

    vi.advanceTimersByTime(999);
    await settle();

    expect(screen.getByTestId('floating-one')).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-two'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();
    expect(screen.getByTestId('floating-two')).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-three'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByTestId('floating-two')).not.toBeInTheDocument();
    expect(screen.getByTestId('floating-three')).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByTestId('reference-three'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.getByTestId('floating-three')).toBeInTheDocument();

    vi.advanceTimersByTime(199);
    await settle();

    expect(screen.queryByTestId('floating-three')).not.toBeInTheDocument();
  });

  test('timeoutMs', async () => {
    function TimeoutApp() {
      return (
        <FloatingDelayGroup delay={{ open: 1000, close: 100 }} timeoutMs={500}>
          <Tooltip label="one" testid="reference-one" />
          <Tooltip label="two" testid="reference-two" />
          <Tooltip label="three" testid="reference-three" />
        </FloatingDelayGroup>
      );
    }

    render(() => <TimeoutApp />);
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-one'));

    vi.advanceTimersByTime(1000);
    await settle();

    fireEvent.mouseLeave(screen.getByTestId('reference-one'));
    await settle();

    expect(screen.getByTestId('floating-one')).toBeInTheDocument();

    vi.advanceTimersByTime(499);
    await settle();

    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-two'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.getByTestId('floating-two')).toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-three'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByTestId('floating-two')).not.toBeInTheDocument();
    expect(screen.getByTestId('floating-three')).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByTestId('reference-three'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.getByTestId('floating-three')).toBeInTheDocument();

    vi.advanceTimersByTime(99);
    await settle();

    expect(screen.queryByTestId('floating-three')).not.toBeInTheDocument();
  });

  // Solid runs each component once. The timeout test covers the ordinary lifecycle.
  it.todo('resets the instant phase after Strict Mode replays the lifecycle effects');

  it('does not re-render unrelated consumers', async () => {
    const updates = [vi.fn(), vi.fn(), vi.fn()];
    render(() => (
      <FloatingDelayGroup delay={{ open: 1000, close: 100 }} timeoutMs={500}>
        <Tooltip label="one" testid="reference-one" onUpdate={updates[0]} />
        <Tooltip label="two" testid="reference-two" onUpdate={updates[1]} />
        <Tooltip label="three" testid="reference-three" onUpdate={updates[2]} />
      </FloatingDelayGroup>
    ));
    await settle();
    expect(updates[2]).toHaveBeenCalledTimes(1);
    updates.forEach((update) => update.mockClear());
    fireEvent.mouseEnter(screen.getByTestId('reference-one'));
    vi.advanceTimersByTime(1000);
    await settle();
    fireEvent.mouseLeave(screen.getByTestId('reference-one'));
    expect(screen.getByTestId('floating-one')).toBeInTheDocument();
    vi.advanceTimersByTime(499);
    await settle();
    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();
    fireEvent.mouseEnter(screen.getByTestId('reference-two'));
    vi.advanceTimersByTime(1);
    await settle();
    expect(screen.getByTestId('floating-two')).toBeInTheDocument();
    expect(updates[0]).toHaveBeenCalled();
    expect(updates[1]).toHaveBeenCalled();
    expect(updates[2]).not.toHaveBeenCalled();
  });

  it('resets the instant phase after the group timeout elapses', async () => {
    render(() => (
      <FloatingDelayGroup delay={{ open: 1000, close: 0 }} timeoutMs={50}>
        <Tooltip label="one" testid="reference-one" />
        <Tooltip label="two" testid="reference-two" />
      </FloatingDelayGroup>
    ));
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-one'));
    vi.advanceTimersByTime(1000);
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-two'));
    vi.advanceTimersByTime(1);
    await settle();

    const secondReference = screen.getByTestId('reference-two');
    expect(secondReference).toHaveAttribute('data-instant-phase');

    fireEvent.mouseLeave(secondReference);
    vi.advanceTimersByTime(50);
    await settle();

    expect(secondReference).not.toHaveAttribute('data-instant-phase');
  });

  it('keeps the active context when an inactive consumer unmounts', async () => {
    function Test() {
      const [showSecond, setShowSecond] = createSignal(true);

      return (
        <FloatingDelayGroup delay={{ open: 1000, close: 100 }} timeoutMs={500}>
          <Tooltip label="one" testid="reference-one" />
          <Show when={showSecond()}>
            <Tooltip label="two" testid="reference-two" />
          </Show>
          <Tooltip label="three" testid="reference-three" />
          <button type="button" onClick={() => setShowSecond(false)}>
            Remove inactive
          </button>
        </FloatingDelayGroup>
      );
    }

    render(() => <Test />);
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-one'));

    vi.advanceTimersByTime(1000);
    await settle();

    expect(screen.getByTestId('floating-one')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove inactive' }));
    await settle();
    expect(screen.queryByTestId('reference-two')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-three'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();
    expect(screen.getByTestId('floating-three')).toBeInTheDocument();
  });

  it('keeps the timeout active when the last closed consumer unmounts', async () => {
    function Test() {
      const [showFirst, setShowFirst] = createSignal(true);

      return (
        <FloatingDelayGroup delay={{ open: 1000, close: 100 }} timeoutMs={500}>
          <Show when={showFirst()}>
            <Tooltip label="one" testid="reference-one" />
          </Show>
          <Tooltip label="two" testid="reference-two" />
          <button type="button" onClick={() => setShowFirst(false)}>
            Remove closed
          </button>
        </FloatingDelayGroup>
      );
    }

    render(() => <Test />);
    await settle();

    fireEvent.mouseEnter(screen.getByTestId('reference-one'));

    vi.advanceTimersByTime(1000);
    await settle();

    fireEvent.mouseLeave(screen.getByTestId('reference-one'));

    vi.advanceTimersByTime(100);
    await settle();

    expect(screen.queryByTestId('floating-one')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Remove closed' }));
    await settle();
    expect(screen.queryByTestId('reference-one')).not.toBeInTheDocument();

    fireEvent.mouseEnter(screen.getByTestId('reference-two'));

    vi.advanceTimersByTime(1);
    await settle();

    expect(screen.getByTestId('floating-two')).toBeInTheDocument();
  });
});
