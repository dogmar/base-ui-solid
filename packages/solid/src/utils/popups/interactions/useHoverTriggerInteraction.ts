import { createEffect, onCleanup, untrack } from 'solid-js';
import { addEventListener } from '../../../base-utils/addEventListener';
import { mergeCleanups } from '../../../base-utils/mergeCleanups';
import { contains } from '../../../base-utils/shadowDom';
import { isElement } from '@floating-ui/utils/dom';
import { REASONS } from '../../../internals/reasons';
import type { FloatingUIOpenChangeDetails, HTMLProps } from '../../../internals/types';
import type { RefObject } from '../../../solid-utils/refs';
import type { Delay, PopupInteractionStore } from '../types';
import { getHoverIntent } from './hoverIntent';
import type { HoverIntentTriggerOptions } from './hoverIntent';
import type { HandleClose, HandleCloseContextBase } from './useHoverShared';

export interface UseHoverTriggerInteractionProps {
  enabled?: boolean | undefined;
  handleClose?: HandleClose | null | undefined;
  restMs?: number | (() => number) | undefined;
  delay?: Delay | (() => Delay) | undefined;
  move?: boolean | undefined;
  mouseOnly?: boolean | undefined;
  /**
   * Whether the hook controls the active trigger. When false, the props are
   * returned under the `trigger` key so they can be applied to inactive
   * triggers via `getTriggerProps`.
   * @default true
   */
  isActiveTrigger?: boolean | undefined;
  triggerElementRef?: Readonly<RefObject<Element>> | undefined;
  getHandleCloseContext?: (() => HandleCloseContextBase | null) | undefined;
  /**
   * Called before each hover-driven open attempt (immediate, delayed, and rest-ms
   * paths). Return `false` to veto; any other return value permits the open.
   */
  shouldOpen?: (() => boolean) | undefined;
  /**
   * Regression workaround (#5152): also cancels a pending hover-open from the
   * trigger's `mouseout`, backing up a `mouseleave` that Chrome can drop during
   * a fast pointer sweep and leave a submenu stuck open.
   *
   * WARNING: only enable on single-trigger, hover-driven roots (e.g.
   * `Menu.SubmenuTrigger`). It skips the `isClickLikeOpenEvent()` and
   * `isInsideEnabledTrigger()` checks `mouseleave` applies, so on a
   * multi-trigger or click-driven root it cancels legitimate opens/closes.
   * @default false
   */
  guardStaleOpen?: boolean | undefined;
}

const EMPTY_REF: Readonly<RefObject<Element>> = { current: null };

/**
 * Provides hover interactions that should be attached to trigger elements.
 *
 * Solid port notes: `props` should be a reactive object (use getters for
 * reactive values). Unlike the React version, the returned props object is
 * always defined; its handlers no-op while `enabled` is `false` (Solid
 * components run once, so the props cannot be reactively withdrawn).
 */
export function useHoverTriggerInteraction(
  store: PopupInteractionStore,
  props: UseHoverTriggerInteractionProps = {},
): HTMLProps | undefined {
  const enabledOption = () => props.enabled ?? true;
  const mouseOnlyOption = () => props.mouseOnly ?? false;
  const moveOption = () => props.move ?? true;
  const triggerElementRef = () => props.triggerElementRef ?? EMPTY_REF;
  const isActiveTriggerOption = () => props.isActiveTrigger ?? true;
  const guardStaleOpenOption = () => props.guardStaleOpen ?? false;

  const { events } = store.context;

  const intent = getHoverIntent(store);
  const isHoverCloseActiveRef = { current: false };

  // `Latest` containers reading the reactive props when they are needed.
  const handleCloseRef = {
    get current() {
      return props.handleClose ?? null;
    },
  };
  const delayRef = {
    get current() {
      return props.delay ?? 0;
    },
  };
  const restMsRef = {
    get current() {
      return props.restMs ?? 0;
    },
  };
  const enabledRef = {
    get current() {
      return enabledOption();
    },
  };

  const checkShouldOpen = () => {
    return props.shouldOpen?.() !== false;
  };

  // In React this assignment happens during every render of an active trigger; keep it current
  // reactively here.
  createEffect(
    () => ({ isActiveTrigger: isActiveTriggerOption(), handleClose: props.handleClose ?? null }),
    (current) => {
      if (current.isActiveTrigger) {
        // eslint-disable-next-line no-underscore-dangle
        intent.handleCloseOptions = current.handleClose?.__options;
      }
    },
  );

  // Clears the timers and the safe polygon when the trigger unmounts or moves to another store,
  // such as a detached trigger moving from its handle's fallback store to the Root's.
  void onCleanup(() => {
    intent.cancelPendingOpen();
    intent.stopSafePolygon();
  });

  // When closing before opening, clear the delay timeouts to cancel it
  // from showing.
  createEffect(
    () => enabledOption(),
    (enabled) => {
      if (!enabled) {
        return undefined;
      }

      function onOpenChangeLocal(details: FloatingUIOpenChangeDetails) {
        if (!details.open) {
          isHoverCloseActiveRef.current = details.reason === REASONS.triggerHover;
          intent.cancel();
        } else {
          isHoverCloseActiveRef.current = false;
        }
      }

      events.on('openChange', onOpenChangeLocal);
      return () => {
        events.off('openChange', onOpenChangeLocal);
      };
    },
  );

  const anchorElement = store.useState('anchorElement');

  createEffect(
    () => ({
      enabled: enabledOption(),
      isActiveTrigger: isActiveTriggerOption(),
      mouseOnly: mouseOnlyOption(),
      move: moveOption(),
      guardStaleOpen: guardStaleOpenOption(),
      triggerElementRef: triggerElementRef(),
      // Re-run when the active trigger's anchor changes so the listeners attach to it.
      anchorElement: anchorElement(),
    }),
    (current) => {
      if (!current.enabled) {
        return undefined;
      }

      const trigger =
        (current.triggerElementRef.current as HTMLElement | null) ??
        (current.isActiveTrigger ? (store.select('anchorElement') as HTMLElement | null) : null);

      if (!isElement(trigger)) {
        return undefined;
      }

      const options: HoverIntentTriggerOptions = {
        delay: delayRef,
        restMs: restMsRef,
        handleClose: handleCloseRef,
        enabled: enabledRef,
        isHoverCloseActive: isHoverCloseActiveRef,
        triggerElementRef: current.triggerElementRef,
        mouseOnly: current.mouseOnly,
        shouldOpen: checkShouldOpen,
        getHandleCloseContext: props.getHandleCloseContext,
      };

      function onMouseEnter(event: MouseEvent) {
        intent.onTriggerMouseEnter(event, options);
      }

      function onMouseLeave(event: MouseEvent) {
        intent.onTriggerMouseLeave(event, options);
      }

      // Backup cancellation for Chrome's dropped `mouseleave` — see `guardStaleOpen`.
      function onMouseOut(event: MouseEvent) {
        if (contains(trigger as HTMLElement, event.relatedTarget as Element | null)) {
          return; // moved within the trigger's own subtree
        }
        intent.cancelPendingOpen();
      }

      const staleOpenGuard = current.guardStaleOpen
        ? addEventListener(trigger, 'mouseout', onMouseOut)
        : undefined;

      return mergeCleanups(
        current.move && addEventListener(trigger, 'mousemove', onMouseEnter, { once: true }),
        addEventListener(trigger, 'mouseenter', onMouseEnter),
        addEventListener(trigger, 'mouseleave', onMouseLeave),
        staleOpenGuard,
      );
    },
  );

  function setPointerRef(event: PointerEvent) {
    intent.pointerType = event.pointerType;
  }

  return {
    onPointerDown: setPointerRef,
    onPointerEnter: setPointerRef,
    onMouseMove(event: MouseEvent) {
      if (!enabledOption()) {
        return;
      }
      intent.onTriggerMouseMove(event, {
        restMs: restMsRef,
        mouseOnly: untrack(mouseOnlyOption),
        shouldOpen: checkShouldOpen,
      });
    },
  };
}
