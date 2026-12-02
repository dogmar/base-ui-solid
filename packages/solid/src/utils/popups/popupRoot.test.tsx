import { describe, expect, it } from 'vitest';
import { Show, createRenderEffect, createSignal, flush } from 'solid-js';
import { render, waitFor } from '@solidjs/testing-library';
import { useImplicitActiveTrigger } from './popupRoot';
import { createPopupOpenState } from './store';
import {
  createTestPopupStore,
  TestForwardedTrigger,
  TestTrigger,
} from '../../../test/popupStoreTestUtils';
import type { TestPopupStore } from '../../../test/popupStoreTestUtils';

async function flushMicrotasks() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

function ImplicitActiveTriggerTest(props: { store: TestPopupStore }) {
  useImplicitActiveTrigger(props.store);
  return null;
}

function CloseOnActiveTriggerUnmountTest(props: { store: TestPopupStore }) {
  useImplicitActiveTrigger(props.store, { closeOnActiveTriggerUnmount: true });
  return null;
}

function ImplicitTriggerUnmountTest(props: { store: TestPopupStore; element: HTMLElement }) {
  const [triggerVisible, setTriggerVisible] = createSignal(true, { ownedWrite: true });
  useImplicitActiveTrigger(props.store, { closeOnActiveTriggerUnmount: true });

  return (
    <Show when={triggerVisible()}>
      <TestTrigger id="trigger" store={props.store} element={props.element} />
      <HideOnLayout setVisible={setTriggerVisible} />
    </Show>
  );

  function HideOnLayout(hideProps: { setVisible: (value: boolean) => void }) {
    // A plain effect, so the implicit claim (a render effect on the Root) commits first and the
    // unmount happens right after it — the Solid analog of the React test's same-commit hide.
    createEffect(
      () => null,
      () => {
        hideProps.setVisible(false);
      },
    );
    return null;
  }
}

describe('useImplicitActiveTrigger', () => {
  it('claims the only registered trigger when a closed popup opens', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');

    render(() => (
      <>
        <ImplicitActiveTriggerTest store={store} />
        <TestTrigger id="trigger" store={store} element={element} />
      </>
    ));
    flush();

    expect(store.context.triggerElements.getById('trigger')).toBe(element);
    expect(store.state.triggerCount).toBe(0);
    expect(store.state.activeTriggerId).toBe(null);

    store.set('open', true);
    flush();

    expect(store.state.triggerCount).toBe(1);
    expect(store.state.activeTriggerId).toBe('trigger');
    expect(store.state.activeTriggerElement).toBe(element);
  });

  it('does not claim the only registered trigger when the popup opened without a trigger', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');

    render(() => (
      <>
        <ImplicitActiveTriggerTest store={store} />
        <TestTrigger id="trigger" store={store} element={element} />
      </>
    ));
    flush();

    store.update(createPopupOpenState(store.state, true, undefined, false));
    flush();

    expect(store.state.triggerCount).toBe(1);
    expect(store.state.openedWithoutTrigger).toBe(true);
    expect(store.state.activeTriggerId).toBe(null);
    expect(store.state.activeTriggerElement).toBe(null);
  });

  it('claims the only registered trigger again after a trigger-less open is closed by a controlled prop', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');

    render(() => (
      <>
        <ImplicitActiveTriggerTest store={store} />
        <TestTrigger id="trigger" store={store} element={element} />
      </>
    ));
    flush();

    store.update(createPopupOpenState(store.state, true, undefined, false));
    flush();
    expect(store.state.activeTriggerId).toBe(null);

    // A controlled close bypasses `createPopupOpenState`, so the root clears the flag itself.
    store.set('open', false);
    flush();
    expect(store.state.openedWithoutTrigger).toBe(false);

    store.set('open', true);
    flush();
    expect(store.state.activeTriggerId).toBe('trigger');
    expect(store.state.activeTriggerElement).toBe(element);
  });

  it('does not let a trigger registering into an open trigger-less popup claim it', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');
    store.set('payload', 'programmatic');
    store.update(createPopupOpenState(store.state, true, undefined, false));

    render(() => (
      <TestForwardedTrigger id="trigger" store={store} element={element} payload="from trigger" />
    ));
    flush();

    expect(store.context.triggerElements.getById('trigger')).toBe(element);
    expect(store.state.activeTriggerId).toBe(null);
    expect(store.state.activeTriggerElement).toBe(null);
    expect(store.state.payload).toBe('programmatic');
  });

  it('lets a trigger registering into a popup opened by a controlled prop claim it', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');
    store.set('open', true);

    render(() => (
      <TestForwardedTrigger id="trigger" store={store} element={element} payload="from trigger" />
    ));
    flush();

    expect(store.state.activeTriggerId).toBe('trigger');
    expect(store.state.activeTriggerElement).toBe(element);
    expect(store.state.payload).toBe('from trigger');
  });

  it('closes when an implicitly claimed trigger unmounts during the claim commit', async () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');
    store.set('open', true);

    render(() => <ImplicitTriggerUnmountTest store={store} element={element} />);
    flush();

    await waitFor(() => {
      expect(store.setOpen).toHaveBeenCalledTimes(1);
    });

    expect(store.context.triggerElements.getById('trigger')).toBeUndefined();
    expect(store.state.activeTriggerId).toBe(null);
    expect(store.state.activeTriggerElement).toBe(null);
    expect(store.setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'none' }));
    expect(store.state.open).toBe(false);
  });

  it('closes when the active trigger unregisters while open', async () => {
    const store = createTestPopupStore();
    const first = document.createElement('button');
    const second = document.createElement('button');

    store.update({
      open: true,
      activeTriggerId: 'first',
      activeTriggerElement: first,
    });

    const [showFirst, setShowFirst] = createSignal(true, { ownedWrite: true });

    render(() => (
      <>
        <Show when={showFirst()}>
          <TestTrigger id="first" store={store} element={first} />
        </Show>
        <TestTrigger id="second" store={store} element={second} />
        <CloseOnActiveTriggerUnmountTest store={store} />
      </>
    ));
    flush();

    expect(store.state.triggerCount).toBe(2);
    expect(store.state.activeTriggerId).toBe('first');
    expect(store.state.activeTriggerElement).toBe(first);

    setShowFirst(false);
    flush();

    await waitFor(() => {
      expect(store.setOpen).toHaveBeenCalledTimes(1);
    });

    expect(store.state.triggerCount).toBe(0);
    expect(store.state.activeTriggerId).toBe(null);
    expect(store.state.activeTriggerElement).toBe(null);
    expect(store.setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'none' }));
    expect(store.state.open).toBe(false);
  });

  it.each([
    ['a different unresolved id', 'second'],
    ['no active trigger', null],
  ] as const)(
    'keeps the popup open when ownership returns to a pending trigger after %s',
    async (_description, pendingTriggerId) => {
      const store = createTestPopupStore();
      const first = document.createElement('button');
      const replacement = document.createElement('button');

      store.update({
        open: true,
        activeTriggerId: 'first',
        activeTriggerElement: first,
      });

      const [stage, setStage] = createSignal<'initial' | 'removed' | 'replaced'>('initial', {
        ownedWrite: true,
      });

      render(() => (
        <>
          <Show when={stage() === 'initial'}>
            <TestTrigger id="first" store={store} element={first} />
          </Show>
          <Show when={stage() === 'replaced'}>
            <TestTrigger id="first" store={store} element={replacement} />
          </Show>
          <CloseOnActiveTriggerUnmountTest store={store} />
        </>
      ));
      flush();

      store.context.triggerElements.delete('first');
      store.update({
        activeTriggerId: pendingTriggerId,
        activeTriggerElement: null,
        triggerCount: 0,
      });
      flush();

      setStage('removed');
      flush();

      store.update({
        activeTriggerId: 'first',
        activeTriggerElement: null,
      });
      flush();

      await flushMicrotasks();

      expect(store.state.open).toBe(true);
      expect(store.setOpen).not.toHaveBeenCalled();

      setStage('replaced');
      flush();
      await flushMicrotasks();

      expect(store.context.triggerElements.getById('first')).toBe(replacement);
      expect(store.state.open).toBe(true);
      expect(store.setOpen).not.toHaveBeenCalled();
    },
  );

  it('closes when the active trigger unmounts after registering in a count-neutral commit', async () => {
    const store = createTestPopupStore();
    const first = document.createElement('button');
    const second = document.createElement('button');

    store.update({
      open: true,
      // The `activeTriggerElement` selector resolves to null while unmounted, so reflect the
      // real open-popup state for the element subscription to observe registration.
      mounted: true,
      activeTriggerId: 'first',
      activeTriggerElement: first,
    });

    const [stage, setStage] = createSignal<'first' | 'second' | 'none'>('first', {
      ownedWrite: true,
    });

    render(() => (
      <>
        <Show when={stage() === 'first'}>
          <TestForwardedTrigger id="first" store={store} element={first} />
        </Show>
        <Show when={stage() === 'second'}>
          <TestForwardedTrigger id="second" store={store} element={second} />
        </Show>
        <CloseOnActiveTriggerUnmountTest store={store} />
      </>
    ));
    flush();

    // Ownership moves to a trigger that has not registered yet: the popup stays open (pending).
    store.update({ activeTriggerId: 'second', activeTriggerElement: null });
    flush();

    await flushMicrotasks();

    expect(store.state.open).toBe(true);
    expect(store.setOpen).not.toHaveBeenCalled();

    // Swap "first" out and "second" in within one flush, so the trigger count nets out
    // unchanged and only the forwarded active trigger element reruns the reconciliation.
    setStage('second');
    flush();

    await flushMicrotasks();

    expect(store.context.triggerElements.getById('second')).toBe(second);
    expect(store.state.activeTriggerElement).toBe(second);
    expect(store.state.open).toBe(true);
    expect(store.setOpen).not.toHaveBeenCalled();

    // The now-registered active trigger genuinely unmounts: the popup must close.
    setStage('none');
    flush();

    await waitFor(() => {
      expect(store.setOpen).toHaveBeenCalledTimes(1);
    });

    expect(store.setOpen).toHaveBeenCalledWith(false, expect.objectContaining({ reason: 'none' }));
    expect(store.state.open).toBe(false);
    expect(store.state.activeTriggerId).toBe(null);
    expect(store.state.activeTriggerElement).toBe(null);
  });

  it('keeps the popup open when the active trigger is replaced with the same id', async () => {
    const store = createTestPopupStore();
    const first = document.createElement('button');
    const replacement = document.createElement('button');
    const second = document.createElement('button');

    store.update({
      open: true,
      activeTriggerId: 'first',
      activeTriggerElement: first,
    });

    const [firstElement, setFirstElement] = createSignal(first, { ownedWrite: true });

    render(() => (
      <>
        <TestForwardedTrigger id="first" store={store} element={firstElement()} />
        <TestForwardedTrigger id="second" store={store} element={second} />
        <CloseOnActiveTriggerUnmountTest store={store} />
      </>
    ));
    flush();

    expect(store.state.triggerCount).toBe(2);
    expect(store.state.activeTriggerId).toBe('first');
    expect(store.state.activeTriggerElement).toBe(first);

    setFirstElement(replacement);
    flush();

    await flushMicrotasks();

    expect(store.context.triggerElements.getById('first')).toBe(replacement);
    expect(store.context.triggerElements.getById('second')).toBe(second);
    expect(store.state.triggerCount).toBe(2);
    expect(store.state.activeTriggerId).toBe('first');
    expect(store.state.activeTriggerElement).toBe(replacement);
    expect(store.state.open).toBe(true);
    expect(store.setOpen).not.toHaveBeenCalled();
  });

  it('keeps the popup open when the active trigger element is registered with another id', async () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');
    element.id = 'dom-id';

    store.update({
      open: true,
      activeTriggerId: 'dom-id',
      activeTriggerElement: element,
    });

    render(() => (
      <>
        <TestTrigger id="registered-id" store={store} element={element} />
        <CloseOnActiveTriggerUnmountTest store={store} />
      </>
    ));
    flush();

    await flushMicrotasks();

    expect(store.state.triggerCount).toBe(1);
    expect(store.state.activeTriggerId).toBe('registered-id');
    expect(store.state.activeTriggerElement).toBe(element);
    expect(store.state.open).toBe(true);
    expect(store.setOpen).not.toHaveBeenCalled();
  });

  it('reassociates the active trigger when ownership moves to another rendered-id trigger while open', async () => {
    const store = createTestPopupStore();
    const first = document.createElement('button');
    const second = document.createElement('button');
    second.id = 'dom-id-2';

    store.update({
      open: true,
      activeTriggerId: 'registered-1',
      activeTriggerElement: first,
    });

    render(() => (
      <>
        <TestTrigger id="registered-1" store={store} element={first} />
        <TestTrigger id="registered-2" store={store} element={second} />
        <CloseOnActiveTriggerUnmountTest store={store} />
      </>
    ));
    flush();

    await flushMicrotasks();

    expect(store.state.activeTriggerId).toBe('registered-1');

    // A handoff to the second trigger updates the active id from its DOM id (as
    // `getPopupOpenState` does), without changing `open` or `triggerCount`.
    store.update({ activeTriggerId: 'dom-id-2', activeTriggerElement: second });
    flush();

    await flushMicrotasks();

    expect(store.state.activeTriggerId).toBe('registered-2');
    expect(store.state.activeTriggerElement).toBe(second);
    expect(store.state.open).toBe(true);
    expect(store.setOpen).not.toHaveBeenCalled();
  });

  it('preserves active trigger ownership without closing by default', async () => {
    const store = createTestPopupStore();
    const first = document.createElement('button');
    const second = document.createElement('button');

    store.update({
      open: true,
      activeTriggerId: 'first',
      activeTriggerElement: first,
    });

    const [showFirst, setShowFirst] = createSignal(true, { ownedWrite: true });

    render(() => (
      <>
        <Show when={showFirst()}>
          <TestTrigger id="first" store={store} element={first} />
        </Show>
        <TestTrigger id="second" store={store} element={second} />
        <ImplicitActiveTriggerTest store={store} />
      </>
    ));
    flush();

    expect(store.state.triggerCount).toBe(2);
    expect(store.state.activeTriggerId).toBe('first');
    expect(store.state.activeTriggerElement).toBe(first);

    setShowFirst(false);
    flush();

    // The close is queued in a microtask, so flush before asserting it never happened.
    await flushMicrotasks();

    expect(store.setOpen).not.toHaveBeenCalled();
    expect(store.state.open).toBe(true);
    expect(store.context.triggerElements.getById('first')).toBeUndefined();
    expect(store.context.triggerElements.getById('second')).toBe(second);
    expect(store.state.triggerCount).toBe(1);
    expect(store.state.activeTriggerId).toBe('first');
    expect(store.state.activeTriggerElement).toBe(first);
  });

  it('resets triggerCount when the popup closes', () => {
    const store = createTestPopupStore();
    const element = document.createElement('button');

    store.set('open', true);

    render(() => (
      <>
        <ImplicitActiveTriggerTest store={store} />
        <TestTrigger id="trigger" store={store} element={element} />
      </>
    ));
    flush();

    expect(store.state.triggerCount).toBe(1);

    store.set('open', false);
    flush();

    expect(store.state.triggerCount).toBe(0);
  });
});
