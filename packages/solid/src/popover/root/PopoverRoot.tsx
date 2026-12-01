import { createRenderEffect, onCleanup, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_OBJECT } from '@base-ui/utils/empty';
import { useDismiss, FloatingTree } from '../../floating-ui-react';
import { PopoverRootContext, usePopoverRootContext } from './PopoverRootContext';
import { PopoverStore } from '../store/PopoverStore';
import { PopoverHandle } from '../store/PopoverHandle';
import {
  createChangeEventDetails,
  type BaseUIChangeEventDetails,
} from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import {
  PopupHandleAttachment,
  useImplicitActiveTrigger,
  usePopupRootStore,
  useOpenStateTransitions,
  usePopupInteractionProps,
  usePopupRootSync,
  type PayloadChildRenderFunction,
} from '../../utils/popups';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { applyRef, type RefObject } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';

function PopoverRootComponent<Payload>(props: PopoverRoot.Props<Payload>): JSX.Element {
  const modal = () => props.modal ?? false;

  // The store is owned by this Root instance and created exactly once. It is not tied to the handle:
  // the handle attaches to it, so swapping the handle re-attaches rather than recreating state.
  // Default values are only initial values; controlled values and root state are synced after creation.
  const store = usePopupRootStore(
    (floatingId, nested) =>
      new PopoverStore<Payload>(
        untrack(() => ({
          modal: modal(),
          open: props.defaultOpen ?? false,
          openProp: props.open,
          activeTriggerId: props.defaultTriggerId ?? null,
          triggerIdProp: props.triggerId,
        })),
        floatingId,
        nested,
      ),
  );

  // Popover-specific: dispose the patient-click timeout held in the store's context on unmount.
  void onCleanup(() => store.context.stickIfOpenTimeout.clear());

  store.useControlledProp('openProp', () => props.open);
  store.useControlledProp('triggerIdProp', () => props.triggerId);

  const open = store.useState('open');
  const mounted = store.useState('mounted');
  const payload = store.useState('payload') as () => Payload | undefined;

  store.useContextCallback('onOpenChange', () => props.onOpenChange);
  store.useContextCallback('onOpenChangeComplete', () => props.onOpenChangeComplete);

  usePopupRootSync(store, open);
  useImplicitActiveTrigger(store);
  const { forceUnmount } = useOpenStateTransitions(open, store, () => {
    store.update({ stickIfOpen: true, openChangeReason: null });
  });

  store.useSyncedValues({
    get modal() {
      return modal();
    },
  });

  createRenderEffect(open, (isOpen) => {
    if (!isOpen) {
      store.context.stickIfOpenTimeout.clear();
    }
  });

  const actions: PopoverRoot.Actions = {
    unmount: forceUnmount,
    close: () => store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction)),
  };

  createRenderEffect(
    () => props.actionsRef,
    (actionsRef) => {
      if (actionsRef) {
        applyRef(actionsRef, actions);
        return () => applyRef(actionsRef, null);
      }
      return undefined;
    },
  );
  void onCleanup(() => {
    const actionsRef = untrack(() => props.actionsRef);
    if (actionsRef && actionsRef.current === actions) {
      applyRef(actionsRef, null);
    }
  });

  const shouldRenderInteractions = () => open() || mounted();

  const resolveChildren = (): JSX.Element => {
    // Read `props.children` exactly once: the compiled children getter
    // instantiates the subtree per access, and a discarded extra copy keeps
    // its effects alive, fighting the rendered copy over store state.
    const children = untrack(() => props.children);
    if (typeof children === 'function') {
      return (children as PayloadChildRenderFunction<Payload>)({
        get payload() {
          return payload();
        },
      });
    }
    return children as JSX.Element;
  };

  return (
    <PopoverRootContext value={store as PopoverRootContext<unknown>}>
      <IsolateChildren>
        <Show when={props.handle}>
          {(handle) => <PopupHandleAttachment handle={handle()} store={store} />}
        </Show>
        <PopoverInteractions
          store={store}
          enabled={shouldRenderInteractions()}
          modal={modal()}
        />
        {resolveChildren()}
      </IsolateChildren>
    </PopoverRootContext>
  );
}

/**
 * Groups all parts of the popover.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverRoot<Payload = unknown>(props: PopoverRoot.Props<Payload>): JSX.Element {
  if (usePopoverRootContext(true)) {
    return <PopoverRootComponent {...props} />;
  }

  return (
    <FloatingTree>
      <PopoverRootComponent {...props} />
    </FloatingTree>
  );
}

export interface PopoverRootState {}

export interface PopoverRootProps<Payload = unknown> {
  /**
   * Whether the popover is initially open.
   *
   * To render a controlled popover, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined;
  /**
   * Whether the popover is currently open.
   */
  open?: boolean | undefined;
  /**
   * Event handler called when the popover is opened or closed.
   */
  onOpenChange?:
    ((open: boolean, eventDetails: PopoverRoot.ChangeEventDetails) => void) | undefined;
  /**
   * Event handler called after any animations complete when the popover is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  /**
   * A ref to imperative actions.
   * - `unmount`: Manually unmounts the popover.
   * Call this after any externally controlled closing animation finishes.
   * - `close`: Closes the popover imperatively when called.
   */
  actionsRef?: RefObject<PopoverRoot.Actions | null> | undefined;
  /**
   * Determines if the popover enters a modal state when open.
   * - `true`: user interaction is limited to the popover: document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the popover, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   *
   * On touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.
   *
   * When `modal` is `true`, focus trapping is enabled only if `<Popover.Close>` is rendered
   * inside `<Popover.Popup>`. It can be visually hidden with your own CSS if needed, such as
   * Tailwind's `sr-only` utility.
   *
   * When `modal` is `'trap-focus'`, render `<Popover.Close>` inside `<Popover.Popup>` so touch
   * screen readers can escape the popup.
   * @default false
   */
  modal?: boolean | 'trap-focus' | undefined;
  /**
   * ID of the trigger that the popover is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled popover.
   * There's no need to specify this prop when the popover is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined;
  /**
   * ID of the trigger that the popover is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open popover.
   */
  defaultTriggerId?: string | null | undefined;
  /**
   * A handle to associate the popover with a trigger.
   * If specified, allows external triggers to control the popover's open state.
   */
  handle?: PopoverHandle<Payload> | undefined;
  /**
   * The content of the popover.
   * This can be a regular node or a render function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | PayloadChildRenderFunction<Payload>;
}

export interface PopoverRootActions {
  unmount: () => void;
  close: () => void;
}

export type PopoverRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.imperativeAction
  | typeof REASONS.none;
export type PopoverRootChangeEventDetails =
  BaseUIChangeEventDetails<PopoverRoot.ChangeEventReason> & {
    preventUnmountOnClose(): void;
  };

export namespace PopoverRoot {
  export type State = PopoverRootState;
  export type Props<Payload = unknown> = PopoverRootProps<Payload>;
  export type Actions = PopoverRootActions;
  export type ChangeEventReason = PopoverRootChangeEventReason;
  export type ChangeEventDetails = PopoverRootChangeEventDetails;
}

function PopoverInteractions<Payload>(props: {
  store: PopoverStore<Payload>;
  /**
   * Whether the interactions are active. The React version conditionally renders this
   * component instead; Solid keeps it mounted (so sibling children stay stable) and
   * gates the hook and forwarded props.
   */
  enabled: boolean;
  modal: boolean | 'trap-focus';
}): JSX.Element {
  const store = untrack(() => props.store);
  const floatingRootContext = store.state.floatingRootContext;

  const dismiss = useDismiss(floatingRootContext, {
    get enabled() {
      return props.enabled;
    },
    outsidePressEvent: () => ({
      // Ensure `aria-hidden` on outside elements is removed immediately
      // on outside press when trapping focus.
      mouse: props.modal === 'trap-focus' ? ('sloppy' as const) : ('intentional' as const),
      touch: 'sloppy' as const,
    }),
  });

  // `dismiss.trigger` is always the same object as `dismiss.reference`.
  // PopoverPopup already spreads `FOCUSABLE_POPUP_PROPS` directly, so the popup
  // props only need to carry the dismiss handlers.
  usePopupInteractionProps(store, {
    get activeTriggerProps(): HTMLProps {
      return dismiss.reference ?? EMPTY_OBJECT;
    },
    get inactiveTriggerProps(): HTMLProps {
      return dismiss.reference ?? EMPTY_OBJECT;
    },
    get popupProps(): HTMLProps {
      return dismiss.floating ?? EMPTY_OBJECT;
    },
  });

  return null;
}
