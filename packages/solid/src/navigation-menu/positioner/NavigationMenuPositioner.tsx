import {
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  flush,
  omit,
  untrack,
} from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { addEventListener } from '../../base-utils/addEventListener';
import { mergeCleanups } from '../../base-utils/mergeCleanups';
import { ownerWindow } from '../../base-utils/owner';
import {
  disableFocusInside,
  enableFocusInside,
  isOutsideEvent,
} from '../../utils/popups/focus/tabbable';
import type { BaseUIComponentProps } from '../../internals/types';
import {
  useNavigationMenuRootContext,
  useNavigationMenuTreeContext,
} from '../root/NavigationMenuRootContext';
import { useNavigationMenuPortalContext } from '../portal/NavigationMenuPortalContext';
import type {
  Align,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning';
import { useAnchorPositioning } from '../../internals/useAnchorPositioning';
import { useFloatingRootStore } from '../../utils/popups/floating-root/useFloatingRootStore';
import type {
  FloatingRootState,
  FloatingRootStore,
} from '../../utils/popups/floating-root/FloatingRootStore';
import { NavigationMenuPositionerContext } from './NavigationMenuPositionerContext';
import { DROPDOWN_COLLISION_AVOIDANCE, POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import { adaptiveOrigin } from '../../utils/popups/positioning/adaptiveOriginMiddleware';
import { usePositioner } from '../../utils/popups/positioning/usePositioner';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the navigation menu against the currently active trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuPositioner(
  componentProps: NavigationMenuPositioner.Props,
): JSX.Element {
  const elementProps = omit(
    componentProps,
    'className',
    'class',
    'render',
    'anchor',
    'positionMethod',
    'side',
    'align',
    'sideOffset',
    'alignOffset',
    'collisionBoundary',
    'collisionPadding',
    'collisionAvoidance',
    'arrowPadding',
    'sticky',
    'disableAnchorTracking',
    'style',
    'ref',
  );

  const {
    open,
    mounted,
    positionerElement,
    setPositionerElement,
    floatingRootStore,
    nested,
    transitionStatus,
  } = useNavigationMenuRootContext();

  const keepMounted = useNavigationMenuPortalContext();
  const nodeId = useNavigationMenuTreeContext();

  const initialInstantTimeout = useTimeout();
  const resizeTimeout = useTimeout();

  // When the menu is initially open, disable the positioner's transition for one frame
  // so a default value does not animate in from the unpositioned portal state.
  const [instant, setInstant] = createSignal(untrack(open), { ownedWrite: true });
  let needsInitialInstantReset = untrack(open);

  // https://codesandbox.io/s/tabbable-portal-f4tng?file=/src/TabbablePortal.tsx
  createEffect(
    () => positionerElement(),
    (element) => {
      if (!element) {
        return undefined;
      }

      // Make sure elements inside the portal element are tabbable only when the
      // portal has already been focused, either by tabbing into a focus trap
      // element outside or using the mouse.
      function onFocus(event: FocusEvent) {
        if (element && isOutsideEvent(event)) {
          const focusing = event.type === 'focusin';
          const manageFocus = focusing ? enableFocusInside : disableFocusInside;
          manageFocus(element);
        }
      }

      // Listen to the event on the capture phase so they run before the focus
      // trap elements onFocus prop is called.
      return mergeCleanups(
        addEventListener(element, 'focusin', onFocus, true),
        addEventListener(element, 'focusout', onFocus, true),
      );
    },
  );

  // The active trigger supplies the root store after the positioner has already rendered.
  //
  // Solid port note: React positions with `floatingRootStore || fallbackRootStore`, re-running
  // `useAnchorPositioning` with whichever store is current. Solid reads the interaction store once,
  // so the fallback store is the one positioning always runs against: while a trigger's store is
  // active, its open state and elements are mirrored into the fallback store, and the resulting
  // positioning data is mirrored back into the active store (its hover interactions, such as the
  // safe polygon, read placement and elements from there).
  const activeOpen = useActiveRootStoreState(floatingRootStore, 'open');
  const activeAnchorElement = useActiveRootStoreState(floatingRootStore, 'anchorElement');
  const activePositionerElement = useActiveRootStoreState(floatingRootStore, 'positionerElement');

  const fallbackRootStore = useFloatingRootStore({
    get open() {
      if (floatingRootStore()) {
        return activeOpen() ?? false;
      }
      return keepMounted() ? mounted() : undefined;
    },
    elements: {
      get anchor() {
        return floatingRootStore() ? (activeAnchorElement() ?? null) : null;
      },
      get positionerElement() {
        return floatingRootStore() ? (activePositionerElement() ?? null) : null;
      },
    },
    nodeId,
  });
  const interactionStore = fallbackRootStore;

  const domReference = interactionStore.useState('anchorElement');

  const positioning = useAnchorPositioning({
    get anchor() {
      return componentProps.anchor ?? domReference();
    },
    get positionMethod() {
      return componentProps.positionMethod;
    },
    get mounted() {
      return mounted();
    },
    get side() {
      return componentProps.side ?? 'bottom';
    },
    get sideOffset() {
      return componentProps.sideOffset;
    },
    get align() {
      return componentProps.align ?? 'center';
    },
    get alignOffset() {
      return componentProps.alignOffset;
    },
    get arrowPadding() {
      return componentProps.arrowPadding;
    },
    get collisionBoundary() {
      return componentProps.collisionBoundary;
    },
    get collisionPadding() {
      return componentProps.collisionPadding;
    },
    get sticky() {
      return componentProps.sticky;
    },
    get disableAnchorTracking() {
      return componentProps.disableAnchorTracking;
    },
    get keepMounted() {
      return keepMounted();
    },
    interactionStore,
    get collisionAvoidance() {
      return (
        componentProps.collisionAvoidance ??
        (nested ? POPUP_COLLISION_AVOIDANCE : DROPDOWN_COLLISION_AVOIDANCE)
      );
    },
    shift: { rootBoundary: 'layoutViewport' },
    // Allows the menu to remain anchored without wobbling while its size
    // and position transition simultaneously when side=top or side=left.
    adaptiveOrigin,
  });

  createRenderEffect(
    () => floatingRootStore(),
    (store) => {
      if (store) {
        store.context.positioning = positioning.context;
      }
    },
  );

  const state: NavigationMenuPositionerState = {
    get open() {
      return open();
    },
    get side() {
      return positioning.side();
    },
    get align() {
      return positioning.align();
    },
    get anchorHidden() {
      return positioning.anchorHidden();
    },
    get instant() {
      return instant();
    },
  };

  createEffect(
    () => ({ open: open(), positionerElement: positionerElement() }),
    (current) => {
      if (!current.open) {
        return undefined;
      }

      if (needsInitialInstantReset) {
        initialInstantTimeout.start(0, () => {
          needsInitialInstantReset = false;

          if (!resizeTimeout.isStarted()) {
            setInstant(false);
          }
        });
      }

      function handleResize() {
        setInstant(true);
        // React wraps this write in `flushSync`.
        flush();

        resizeTimeout.start(100, () => {
          setInstant(false);
        });
      }

      const win = ownerWindow(current.positionerElement);
      return addEventListener(win, 'resize', handleResize);
    },
  );

  // `usePositioner` is invoked inside the JSX children position so the
  // user's children are created under the positioner context provider.
  return (
    <NavigationMenuPositionerContext value={positioning}>
      <IsolateChildren>
        {usePositioner(componentProps, state, {
          get styles() {
            return positioning.positionerStyles();
          },
          get transitionStatus() {
            return transitionStatus();
          },
          props: elementProps,
          refs: [componentProps.ref, setPositionerElement],
          get hidden() {
            return !mounted();
          },
          get inert() {
            return !open();
          },
        })}
      </IsolateChildren>
    </NavigationMenuPositionerContext>
  );
}

export interface NavigationMenuPositionerState {
  /**
   * Whether the navigation menu is currently open.
   */
  open: boolean;
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side;
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align;
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean;
  /**
   * Whether CSS transitions should be disabled.
   */
  instant: boolean;
}

export interface NavigationMenuPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', NavigationMenuPositionerState> {}

export namespace NavigationMenuPositioner {
  export type State = NavigationMenuPositionerState;
  export type Props = NavigationMenuPositionerProps;
}

type ActiveRootStoreStateKey = 'open' | 'anchorElement' | 'positionerElement';

/**
 * Reads one key of the active trigger's root store, whose identity changes when the active
 * trigger changes. The inner subscription is re-created per store.
 */
function useActiveRootStoreState<Key extends ActiveRootStoreStateKey>(
  store: Accessor<FloatingRootStore | undefined>,
  key: Key,
): Accessor<FloatingRootState[Key] | undefined> {
  const reader = createMemo(() => {
    const current = store();
    // `useState` creates a memo owned by this memo's computation, so it is disposed and
    // re-created whenever the active store changes.
    return current ? current.useState(key) : undefined;
  });
  return () => reader()?.() as FloatingRootState[Key] | undefined;
}
