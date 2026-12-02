import { createRenderEffect, untrack } from 'solid-js';
import { isElement, isHTMLElement } from '@floating-ui/utils/dom';
import { ownerDocument } from '../../../base-utils/owner';
import { platform } from '../../../base-utils/platform';
import { activeElement, contains, getTarget } from '../../../base-utils/shadowDom';
import { createChangeEventDetails } from '../../../internals/createBaseUIEventDetails';
import { REASONS } from '../../../internals/reasons';
import type { HTMLProps } from '../../../internals/types';
import type { RefObject } from '../../../solid-utils/refs';
import { useAnimationFrame } from '../../../solid-utils/timers';
import type { ElementProps, PopupInteractionStore } from '../types';
import {
  getMaxListIndex,
  getMinListIndex,
  getNextListIndex,
  isIndexOutOfListBounds,
} from '../../../internals/composite/listIndex';
import type { gridNavigation } from './gridNavigation';
import { ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT, ARROW_UP } from '../constants';
import { getFloatingFocusElement, isTypeableCombobox, isTypeableElement } from '../element';
import { enqueueFocus } from '../focus/enqueueFocus';
import { isVirtualClick, isVirtualPointerEvent, stopEvent } from '../event';

// WebKit fires zero-delta `mousemove`/`pointermove` events when the list scrolls
// beneath a stationary pointer, moving the highlight during keyboard navigation.
// https://github.com/mui/base-ui/issues/4002
function isStationaryWebKitPointer(event: MouseEvent | PointerEvent) {
  return platform.engine.webkit && event.movementX === 0 && event.movementY === 0;
}

function doSwitch(
  orientation: UseListNavigationProps['orientation'],
  vertical: boolean,
  horizontal: boolean,
) {
  switch (orientation) {
    case 'vertical':
      return vertical;
    case 'horizontal':
      return horizontal;
    default:
      return vertical || horizontal;
  }
}

export function isMainOrientationKey(
  key: string,
  orientation: UseListNavigationProps['orientation'],
) {
  const vertical = key === ARROW_UP || key === ARROW_DOWN;
  const horizontal = key === ARROW_LEFT || key === ARROW_RIGHT;
  return doSwitch(orientation, vertical, horizontal);
}

export function isMainOrientationToEndKey(
  key: string,
  orientation: UseListNavigationProps['orientation'],
  rtl: boolean,
) {
  const vertical = key === ARROW_DOWN;
  const horizontal = rtl ? key === ARROW_LEFT : key === ARROW_RIGHT;
  return (
    doSwitch(orientation, vertical, horizontal) || key === 'Enter' || key === ' ' || key === ''
  );
}

export function isCrossOrientationOpenKey(
  key: string,
  orientation: UseListNavigationProps['orientation'],
  rtl: boolean,
) {
  const vertical = rtl ? key === ARROW_LEFT : key === ARROW_RIGHT;
  const horizontal = key === ARROW_DOWN;
  return doSwitch(orientation, vertical, horizontal);
}

export function isCrossOrientationCloseKey(
  key: string,
  orientation: UseListNavigationProps['orientation'],
  rtl: boolean,
  grid?: boolean,
) {
  const vertical = rtl ? key === ARROW_RIGHT : key === ARROW_LEFT;
  const horizontal = key === ARROW_UP;
  if (orientation === 'both' || (orientation === 'horizontal' && grid)) {
    return key === 'Escape';
  }
  return doSwitch(orientation, vertical, horizontal);
}

export interface UseListNavigationProps {
  /**
   * A ref that holds an array of list items.
   * @default empty list
   */
  listRef: { current: Array<HTMLElement | null> };
  /**
   * The index of the currently active (focused or highlighted) item, which may
   * or may not be selected.
   * @default null
   */
  activeIndex: number | null;
  /**
   * A callback that is called when the user navigates to a new active item,
   * passed in a new `activeIndex`.
   */
  onNavigate?: ((activeIndex: number | null, event: Event | undefined) => void) | undefined;
  /**
   * Whether the Hook is enabled, including all internal Effects and event
   * handlers.
   * @default true
   */
  enabled?: boolean | undefined;
  /**
   * The currently selected item index, which may or may not be active.
   * @default null
   */
  selectedIndex?: number | null | undefined;
  /**
   * Whether to focus the item upon opening the floating element. 'auto' infers
   * what to do based on the input type (keyboard vs. pointer), while a boolean
   * value will force the value.
   * @default 'auto'
   */
  focusItemOnOpen?: boolean | 'auto' | undefined;
  /**
   * Whether hovering an item synchronizes the focus.
   * @default true
   */
  focusItemOnHover?: boolean | undefined;
  /**
   * Whether pressing an arrow key on the navigation's main axis opens the
   * floating element.
   * @default true
   */
  openOnArrowKeyDown?: boolean | undefined;
  /**
   * By default elements with either a `disabled` or `aria-disabled` attribute
   * are skipped in the list navigation — however, this requires the items to
   * be rendered.
   * This prop allows you to manually specify indices which should be disabled,
   * overriding the default logic.
   * For Windows-style select popups, where the menu does not open when
   * navigating via arrow keys, specify an empty array.
   * @default undefined
   */
  disabledIndices?: ReadonlyArray<number> | ((index: number) => boolean) | undefined;
  /**
   * Determines whether focus can escape the list, such that nothing is selected
   * after navigating beyond the boundary of the list. In some
   * autocomplete/combobox components, this may be desired, as screen
   * readers will return to the input.
   * `loopFocus` must be `true`.
   * @default false
   */
  allowEscape?: boolean | undefined;
  /**
   * Determines whether focus should loop around when navigating past the first
   * or last item.
   * @default false
   */
  loopFocus?: boolean | undefined;
  /**
   * If the list is nested within another one (e.g. a nested submenu), the
   * navigation semantics change.
   * @default false
   */
  nested?: boolean | undefined;
  /**
   * Allows to specify the orientation of the parent list, which is used to
   * determine the direction of the navigation.
   * This is useful when list navigation is used within a Composite,
   * as the hook can't determine the orientation of the parent list automatically.
   */
  parentOrientation?: UseListNavigationProps['orientation'] | undefined;
  /**
   * Whether the direction of the floating element's navigation is in RTL
   * layout.
   * @default false
   */
  rtl?: boolean | undefined;
  /**
   * Whether the focus is virtual (using `aria-activedescendant`).
   * Use this if you need focus to remain on the reference element
   * (such as an input), but allow arrow keys to navigate list items.
   * This is common in autocomplete listbox components.
   * Your virtually-focused list items must have a unique `id` set on them.
   * @default false
   */
  virtual?: boolean | undefined;
  /**
   * The orientation in which navigation occurs.
   * @default 'vertical'
   */
  orientation?: 'vertical' | 'horizontal' | 'both' | undefined;
  /**
   * The orientation used to open the list from its trigger.
   * @default orientation
   */
  triggerOrientation?: 'vertical' | 'horizontal' | 'both' | undefined;
  /**
   * The id of the root component.
   */
  id?: string | undefined;
  /**
   * Whether to clear the active index when the pointer leaves an item.
   * @default true
   */
  resetOnPointerLeave?: boolean | undefined;
  /**
   * Focus target used when a nested list returns to a virtually focused parent.
   */
  nestedReturnFocusRef?: RefObject<HTMLElement> | undefined;
  /**
   * Computes two-dimensional list navigation for grid-capable consumers.
   */
  grid?: typeof gridNavigation | null | undefined;
  /**
   * Whether Tab closes the open list the same way Shift+Tab does.
   * @default false
   */
  closeOnTab?: boolean | undefined;
}

/**
 * Adds arrow key-based navigation of a list of items, either using real DOM
 * focus or virtual focus.
 *
 * Solid port notes: `props` should be a reactive object (use getters for
 * reactive values); the returned `ElementProps` object exposes its prop groups
 * through reactive getters.
 * @see https://floating-ui.com/docs/useListNavigation
 */
export function useListNavigation(
  store: PopupInteractionStore,
  props: UseListNavigationProps,
): ElementProps {
  const enabled = () => props.enabled ?? true;
  const selectedIndex = () => props.selectedIndex ?? null;
  const allowEscape = () => props.allowEscape ?? false;
  const loopFocus = () => props.loopFocus ?? false;
  const nested = () => props.nested ?? false;
  const rtl = () => props.rtl ?? false;
  const virtual = () => props.virtual ?? false;
  const focusItemOnOpen = () => props.focusItemOnOpen ?? 'auto';
  const focusItemOnHover = () => props.focusItemOnHover ?? true;
  const openOnArrowKeyDown = () => props.openOnArrowKeyDown ?? true;
  const orientation = () => props.orientation ?? 'vertical';
  const triggerOrientation = () => props.triggerOrientation ?? orientation();
  const resetOnPointerLeave = () => props.resetOnPointerLeave ?? true;
  const disabledIndices = () => props.disabledIndices;
  const closeOnTab = () => props.closeOnTab ?? false;
  const isGrid = () => props.grid != null;

  if (process.env.NODE_ENV !== 'production') {
    untrack(() => {
      if (allowEscape()) {
        if (!loopFocus()) {
          console.warn('`useListNavigation` looping must be enabled to allow escaping.');
        }

        if (!virtual()) {
          console.warn('`useListNavigation` must be virtual to allow escaping.');
        }
      }

      if (orientation() === 'vertical' && isGrid()) {
        console.warn(
          'In grid list navigation mode, the `orientation` should',
          'be either "horizontal" or "both".',
        );
      }
    });
  }

  const open = store.useState('open');
  const positionerElement = store.useState('positionerElement');
  const anchorElement = store.useState('anchorElement');

  const storeContext = store.context;

  // Synchronous reads for event handlers (equivalent of the React refs that
  // track the latest rendered values).
  const latestOpen = () => store.select('open');
  const floatingFocusEl = () => getFloatingFocusElement(store.select('positionerElement'));
  const typeableComboboxReference = () => isTypeableCombobox(store.select('anchorElement'));

  const tree = store.useState('popupTree');

  const focusItemOnOpenRef = { current: untrack(focusItemOnOpen) };
  const indexRef = { current: untrack(selectedIndex) ?? -1 };
  const keyRef = { current: null as null | string };
  const isPointerModalityRef = { current: true };

  const onNavigate = (event?: Event) => {
    props.onNavigate?.(indexRef.current === -1 ? null : indexRef.current, event);
  };

  const previousMountedRef = { current: !!store.select('positionerElement') };
  const previousOpenRef = { current: store.select('open') };
  const forceSyncFocusRef = { current: false };
  const forceScrollIntoViewRef = { current: false };
  const cancelQueuedFocusRef = { current: null as (() => void) | null };

  const focusFrame = useAnimationFrame();
  const waitForListPopulatedFrame = useAnimationFrame();

  const focusItem = () => {
    // Synchronous navigation must also supersede any deferred focus from an earlier update.
    focusFrame.cancel();

    function runFocus(item: HTMLElement) {
      if (!virtual()) {
        cancelQueuedFocusRef.current = enqueueFocus(item, {
          sync: forceSyncFocusRef.current,
          preventScroll: true,
        });
      }
    }

    const initialItem = props.listRef.current[indexRef.current];
    const forceScrollIntoView = forceScrollIntoViewRef.current;

    if (initialItem) {
      runFocus(initialItem);
    }

    const scheduler = forceSyncFocusRef.current
      ? (callback: () => void) => callback()
      : (callback: () => void) => focusFrame.request(callback);

    scheduler(() => {
      const waitedItem = props.listRef.current[indexRef.current] || initialItem;

      if (!waitedItem) {
        return;
      }

      if (!initialItem) {
        runFocus(waitedItem);
      }

      // Note: the React version also gates this on the `item` props object
      // being defined, which is always truthy.
      const shouldScrollIntoView = forceScrollIntoView || !isPointerModalityRef.current;

      if (shouldScrollIntoView) {
        // JSDOM doesn't support `.scrollIntoView()` but it's widely supported
        // by all browsers.
        waitedItem.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      }
    });
  };

  createRenderEffect(
    () => orientation(),
    (orientationValue) => {
      storeContext.orientation = orientationValue;
    },
  );

  // Reset on its own: an explicit `focusItemOnOpen` can change one render before `open` does,
  // which must not discard the key the trigger just recorded.
  createRenderEffect(
    () => open(),
    (openValue) => {
      if (!openValue) {
        keyRef.current = null;
      }
    },
  );

  createRenderEffect(
    () => [open(), focusItemOnOpen()] as const,
    ([openValue, focusItemOnOpenValue]) => {
      // Explicit values can change with the opening interaction. Keep an inferred 'auto' value
      // from the trigger event, but apply a boolean before the initial highlight is synchronized.
      if (!openValue || focusItemOnOpenValue !== 'auto') {
        focusItemOnOpenRef.current = focusItemOnOpenValue;
      }
    },
  );

  // Sync `selectedIndex` to be the `activeIndex` upon opening the floating
  // element. Also, reset `activeIndex` upon closing the floating element.
  createRenderEffect(
    () => [enabled(), open(), positionerElement(), selectedIndex()] as const,
    ([enabledValue, openValue, positionerValue, selectedIndexValue]) => {
      if (!enabledValue) {
        return;
      }

      if (openValue && positionerValue) {
        indexRef.current = selectedIndexValue ?? -1;
        if (focusItemOnOpenRef.current && selectedIndexValue != null) {
          // Regardless of the pointer modality, we want to ensure the selected
          // item comes into view when the floating element is opened.
          forceScrollIntoViewRef.current = true;
          onNavigate();
        }
      } else if (previousMountedRef.current) {
        // Reset the active index when the list is no longer open and mounted (closing or
        // unmounting).
        indexRef.current = -1;
        onNavigate();
      }
    },
  );

  // Sync `activeIndex` to be the focused item while the floating element is
  // open.
  createRenderEffect(
    () =>
      [
        enabled(),
        open(),
        positionerElement(),
        props.activeIndex,
        nested(),
        triggerOrientation(),
        rtl(),
      ] as const,
    ([enabledValue, openValue, positionerValue, activeIndex]) => {
      if (!enabledValue) {
        return;
      }
      if (!openValue) {
        forceSyncFocusRef.current = false;
        return;
      }
      if (!positionerValue) {
        return;
      }

      if (activeIndex == null) {
        forceSyncFocusRef.current = false;

        if (selectedIndex() != null) {
          return;
        }

        // Reset while the floating element was open (e.g. the list changed).
        if (previousMountedRef.current) {
          indexRef.current = -1;
          focusItem();
        }

        // Initial sync.
        if (
          (!previousOpenRef.current || !previousMountedRef.current) &&
          focusItemOnOpenRef.current &&
          (keyRef.current != null ||
            (focusItemOnOpenRef.current === true && keyRef.current == null))
        ) {
          let runs = 0;
          const waitForListPopulated = () => {
            if (!latestOpen()) {
              return;
            }
            if (props.listRef.current[0] == null) {
              // Avoid letting the browser paint if possible on the first try,
              // otherwise use rAF. Don't try more than twice, since something
              // is wrong otherwise.
              if (runs < 2) {
                const scheduler = runs
                  ? (callback: () => void) => waitForListPopulatedFrame.request(callback)
                  : queueMicrotask;
                scheduler(waitForListPopulated);
              }
              runs += 1;
            } else {
              // Initially focus the first non-disabled item. `disabledIndices` is deliberately
              // omitted here so attribute-disabled items (`disabled`/`aria-disabled`) are skipped
              // on open even when the consumer passes an empty `disabledIndices` array. Passing it
              // would regress that behavior (see mui/base-ui#2604).
              // The key came from the trigger, so it is read on the trigger's orientation.
              indexRef.current =
                keyRef.current == null ||
                isMainOrientationToEndKey(keyRef.current, triggerOrientation(), rtl()) ||
                nested()
                  ? getMinListIndex(props.listRef)
                  : getMaxListIndex(props.listRef);
              keyRef.current = null;
              onNavigate();
            }
          };

          // Solid render effects run before hidden/inert attributes have reached the DOM.
          // Resolve the first navigable item after that commit, especially for kept-mounted lists.
          queueMicrotask(waitForListPopulated);
        }
      } else if (!isIndexOutOfListBounds(props.listRef.current, activeIndex)) {
        indexRef.current = activeIndex;
        focusItem();
        forceScrollIntoViewRef.current = false;
      }
    },
  );

  // Ensure the parent floating element has focus when a nested child closes
  // to allow arrow key navigation to work after the pointer leaves the child.
  createRenderEffect(
    () => [enabled(), positionerElement(), anchorElement(), tree(), virtual()] as const,
    ([enabledValue, positionerValue, anchorValue, treeValue, virtualValue]) => {
      if (
        !enabledValue ||
        positionerValue ||
        !treeValue ||
        virtualValue ||
        !previousMountedRef.current
      ) {
        return;
      }

      const parent = treeValue
        .getNode(store.select('popupParentNodeId'))
        ?.context?.elements.floating();
      // `positionerElement` is null here (see the guard above), so resolve the owner document
      // from an in-DOM element for realm-safety (shadow DOM/iframes): the reference element,
      // falling back to the parent floating element when the reference is virtual
      // (`anchorElement` is null).
      const activeEl = activeElement(ownerDocument(anchorValue ?? parent ?? null));
      const treeContainsActiveEl = treeValue.nodes.some((node) =>
        contains(node.context?.elements.floating(), activeEl),
      );

      if (parent && !treeContainsActiveEl && isPointerModalityRef.current) {
        parent.focus({ preventScroll: true });
      }
    },
  );

  // Mirrors the React "runs after every render" effect: only `open` and
  // `positionerElement` are read, so tracking just those two is equivalent.
  // Declared after the effects above so it runs last within a flush.
  createRenderEffect(
    () => [open(), positionerElement()] as const,
    ([openValue, positionerValue]) => {
      previousOpenRef.current = openValue;
      previousMountedRef.current = !!positionerValue;
    },
  );

  const hasActiveIndex = () => props.activeIndex != null;

  const syncCurrentTarget = (event: Event) => {
    if (!latestOpen()) {
      return;
    }

    const index = props.listRef.current.indexOf(event.currentTarget as HTMLElement | null);
    if (index !== -1 && (indexRef.current !== index || props.activeIndex !== index)) {
      // Moving to a different item supersedes deferred focus from opening the list.
      // Otherwise that frame can run after a submenu opens and steal its initial focus.
      focusFrame.cancel();
      cancelQueuedFocusRef.current?.();
      cancelQueuedFocusRef.current = null;
      indexRef.current = index;
      onNavigate(event);
    }
  };

  const getParentOrientation = () => {
    return (
      props.parentOrientation ??
      untrack(tree)?.getNode(store.select('popupParentNodeId'))?.context?.rootStore.context
        .orientation
    );
  };

  const getMinEnabledIndex = () => {
    return getMinListIndex(props.listRef, disabledIndices());
  };

  const commonOnKeyDown = (event: KeyboardEvent) => {
    isPointerModalityRef.current = false;
    forceSyncFocusRef.current = true;

    // When composing a character, Chrome fires ArrowDown twice. Firefox/Safari
    // don't appear to suffer from this. `event.isComposing` is avoided due to
    // Safari not supporting it properly (although it's not needed in the first
    // place for Safari, just avoiding any possible issues).
    if (event.which === 229) {
      return;
    }

    // If the floating element is animating out, ignore navigation. Otherwise,
    // the `activeIndex` gets set to 0 despite not being open so the next time
    // the user ArrowDowns, the first item won't be focused.
    if (!latestOpen() && event.currentTarget === floatingFocusEl()) {
      return;
    }

    if (nested() && isCrossOrientationCloseKey(event.key, orientation(), rtl(), isGrid())) {
      // If the nested list's close key is also the parent navigation key,
      // let the parent navigate. Otherwise, stop propagating the event.
      if (!isMainOrientationKey(event.key, getParentOrientation())) {
        stopEvent(event);
      }

      store.setOpen(false, createChangeEventDetails(REASONS.listNavigation, event));

      const returnElement = props.nestedReturnFocusRef?.current ?? store.select('anchorElement');
      if (isHTMLElement(returnElement)) {
        returnElement.focus();
      }

      return;
    }

    // The consumer owns `activeIndex` and may decline a navigation this hook proposed, such as a
    // virtual list keeping its highlight when the reference is refocused. Declining produces no
    // re-render, so reconcile here: otherwise the cursor drifts from the rendered highlight and
    // this key moves from the wrong position.
    const activeIndex = props.activeIndex;
    if (
      activeIndex != null &&
      activeIndex !== indexRef.current &&
      !isIndexOutOfListBounds(props.listRef.current, activeIndex)
    ) {
      indexRef.current = activeIndex;
    }

    const currentIndex = indexRef.current;
    const minIndex = getMinListIndex(props.listRef, disabledIndices());
    const maxIndex = getMaxListIndex(props.listRef, disabledIndices());

    if (!typeableComboboxReference()) {
      if (event.key === 'Home') {
        stopEvent(event);
        indexRef.current = minIndex;
        onNavigate(event);
      }

      if (event.key === 'End') {
        stopEvent(event);
        indexRef.current = maxIndex;
        onNavigate(event);
      }
    }

    // Grid navigation is injected by grid-capable consumers so non-grid
    // consumers (menu, select) tree-shake the grid helpers out.
    const navigateGrid = props.grid;
    if (navigateGrid != null) {
      const index = navigateGrid(
        event as never,
        indexRef.current,
        props.listRef,
        orientation() as 'horizontal' | 'both',
        loopFocus(),
        rtl(),
        disabledIndices(),
        minIndex,
        maxIndex,
      );

      // The grid navigator returns the unchanged index for keys it does not handle, and
      // reporting that as a navigation would re-emit the current highlight on every keydown.
      if (index != null && index !== indexRef.current) {
        indexRef.current = index;
        onNavigate(event);
      }

      if (orientation() === 'both') {
        return;
      }
    }

    if (isMainOrientationKey(event.key, orientation())) {
      stopEvent(event);

      // Reset the index if no item is focused. Focus can also rest on a container inside the
      // popup, such as a list that holds the `menu` role. Keys bubbling from a portaled nested
      // popup are not in this popup's DOM, so they navigate from the current index.
      const focusedElement = activeElement(ownerDocument(event.currentTarget as Element | null));
      if (
        latestOpen() &&
        !virtual() &&
        contains(event.currentTarget as Element, focusedElement) &&
        !props.listRef.current.some((item) => item != null && contains(item, focusedElement))
      ) {
        indexRef.current = isMainOrientationToEndKey(event.key, orientation(), rtl())
          ? minIndex
          : maxIndex;
        onNavigate(event);
        // The boundary item may already be highlighted, so `activeIndex` won't change and the
        // effect that moves focus to the highlighted item won't run.
        if (props.activeIndex === indexRef.current) {
          focusItem();
        }
        return;
      }

      const { index, wrapped } = getNextListIndex(props.listRef.current, currentIndex, {
        decrement: !isMainOrientationToEndKey(event.key, orientation(), rtl()),
        loopFocus: loopFocus(),
        allowEscape: allowEscape(),
        disabledIndices: disabledIndices(),
        minIndex,
        maxIndex,
      });
      if (wrapped) {
        // Give time for virtualizers to update the listRef.
        forceSyncFocusRef.current = false;
      }
      indexRef.current = index;

      onNavigate(event);
    }
  };

  const item: HTMLProps = {
    onFocus(event: FocusEvent) {
      forceSyncFocusRef.current = true;
      syncCurrentTarget(event);
    },
    onMouseMove(event: MouseEvent) {
      if (isStationaryWebKitPointer(event)) {
        return;
      }
      forceSyncFocusRef.current = true;
      forceScrollIntoViewRef.current = false;
      if (focusItemOnHover()) {
        syncCurrentTarget(event);
      }
    },
    onPointerLeave(event: PointerEvent) {
      if (!latestOpen() || !isPointerModalityRef.current || event.pointerType === 'touch') {
        return;
      }

      forceSyncFocusRef.current = true;

      if (!resetOnPointerLeave()) {
        return;
      }

      const relatedTarget = isElement(event.relatedTarget)
        ? (event.relatedTarget as Element)
        : null;
      if (
        !focusItemOnHover() ||
        props.listRef.current.some((listItem) => contains(listItem, relatedTarget))
      ) {
        return;
      }

      cancelQueuedFocusRef.current?.();
      cancelQueuedFocusRef.current = null;

      indexRef.current = -1;
      onNavigate(event);

      if (!virtual()) {
        const floatingFocusElValue = floatingFocusEl();
        const activeEl = activeElement(ownerDocument(floatingFocusElValue));
        if (floatingFocusElValue && contains(floatingFocusElValue, activeEl)) {
          floatingFocusElValue.focus({ preventScroll: true });
        }
      }
    },
  };

  const ariaActiveDescendant = () =>
    virtual() && open() && hasActiveIndex() ? `${props.id}-${props.activeIndex}` : undefined;

  const floating: HTMLProps = {
    get 'aria-activedescendant'() {
      return typeableComboboxReference() ? undefined : ariaActiveDescendant();
    },
    onKeyDown(event: KeyboardEvent) {
      // Close on Shift+Tab, and on Tab when `closeOnTab` is set.
      if (event.key === 'Tab' && (event.shiftKey || closeOnTab()) && latestOpen() && !virtual()) {
        // If the event originated from within a nested element (e.g., a Dialog opened from
        // within the menu), don't close the menu. The nested element has its own focus
        // management and should handle the Tab key.
        const target = getTarget(event) as Element | null;
        if (target && !contains(floatingFocusEl(), target)) {
          return;
        }

        stopEvent(event);
        const details = createChangeEventDetails(REASONS.focusOut, event);
        store.setOpen(false, details);

        const returnElement = props.nestedReturnFocusRef?.current ?? store.select('anchorElement');
        if (!details.isCanceled && isHTMLElement(returnElement)) {
          returnElement.focus();
        }

        return;
      }

      commonOnKeyDown(event);
    },
    onPointerMove(event: PointerEvent) {
      if (isStationaryWebKitPointer(event)) {
        return;
      }
      isPointerModalityRef.current = true;
    },
  };

  function openOnNavigationKeyDown(event: KeyboardEvent) {
    store.setOpen(
      true,
      createChangeEventDetails(REASONS.listNavigation, event, event.currentTarget as HTMLElement),
    );
  }

  function checkVirtualMouse(event: MouseEvent) {
    if (focusItemOnOpen() === 'auto' && isVirtualClick(event)) {
      focusItemOnOpenRef.current = !virtual();
    }
  }

  function checkVirtualPointer(event: PointerEvent) {
    // `pointerdown` fires first, reset the state then perform the checks.
    focusItemOnOpenRef.current = focusItemOnOpen();
    if (focusItemOnOpen() === 'auto' && isVirtualPointerEvent(event)) {
      focusItemOnOpenRef.current = true;
    }
  }

  const trigger: HTMLProps = {
    onKeyDown(event: KeyboardEvent) {
      // non-reactive open state
      const currentOpen = store.select('open');
      isPointerModalityRef.current = false;

      const isArrowKey = event.key.startsWith('Arrow');
      const isParentCrossOpenKey = isCrossOrientationOpenKey(
        event.key,
        getParentOrientation(),
        rtl(),
      );
      const isMainKey = isMainOrientationKey(
        event.key,
        currentOpen ? orientation() : triggerOrientation(),
      );
      const isNavigationKey =
        (nested() ? isParentCrossOpenKey : isMainKey) ||
        event.key === 'Enter' ||
        event.key.trim() === '';

      if (
        virtual() &&
        currentOpen &&
        (!nested() || isTypeableElement(event.currentTarget as Element))
      ) {
        return commonOnKeyDown(event);
      }

      // If a floating element should not open on arrow key down, avoid
      // setting `activeIndex` while it's closed.
      if (!currentOpen && !openOnArrowKeyDown() && isArrowKey) {
        return undefined;
      }

      if (isNavigationKey) {
        const isParentMainKey = isMainOrientationKey(event.key, getParentOrientation());
        keyRef.current = nested() && isParentMainKey ? null : event.key;
      }

      if (nested()) {
        if (isParentCrossOpenKey) {
          stopEvent(event);

          if (currentOpen) {
            indexRef.current = getMinEnabledIndex();
            onNavigate(event);
            if (virtual()) {
              floatingFocusEl()?.focus();
            }
          } else {
            openOnNavigationKeyDown(event);
          }
        }

        return undefined;
      }

      if (isMainKey) {
        if (selectedIndex() != null) {
          indexRef.current = selectedIndex()!;
        }

        stopEvent(event);

        if (!currentOpen && openOnArrowKeyDown()) {
          openOnNavigationKeyDown(event);
        } else {
          commonOnKeyDown(event);
        }

        if (currentOpen) {
          onNavigate(event);
        }
      }

      return undefined;
    },
    onFocus(event: FocusEvent) {
      if (event.target !== event.currentTarget) {
        return;
      }

      if (store.select('open') && !virtual()) {
        indexRef.current = -1;
        onNavigate(event);
      }
    },
    onPointerDown: checkVirtualPointer,
    onPointerEnter: checkVirtualPointer,
    onMouseDown: checkVirtualMouse,
    onClick: checkVirtualMouse,
  };

  const reference: HTMLProps = {
    get 'aria-activedescendant'() {
      return ariaActiveDescendant();
    },
    ...trigger,
  };

  return {
    get reference() {
      return enabled() ? reference : undefined;
    },
    get floating() {
      return enabled() ? floating : undefined;
    },
    get item() {
      return enabled() ? item : undefined;
    },
    get trigger() {
      return enabled() ? trigger : undefined;
    },
  };
}
