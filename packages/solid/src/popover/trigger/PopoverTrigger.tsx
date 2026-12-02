/* eslint-disable react/jsx-fragments */
import { createMemo, omit, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePopoverRootContext } from '../root/PopoverRootContext';
import { useButton } from '../../internals/use-button/useButton';
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types';
import {
  triggerOpenStateMapping,
  pressableTriggerOpenStateMapping,
} from '../../utils/popups/popupStateMapping';
import type { StateAttributesMapping } from '../../internals/getStateAttributesProps';
import { useRenderElement } from '../../internals/useRenderElement';
import { CLICK_TRIGGER_IDENTIFIER } from '../../internals/constants';
import { safePolygon } from '../../utils/popups/interactions/safePolygon';
import { useClick } from '../../utils/popups/interactions/useClick';
import { useHoverTriggerInteraction } from '../../utils/popups/interactions/useHoverTriggerInteraction';
import { OPEN_DELAY } from '../utils/constants';
import type { PopoverHandle } from '../store/PopoverHandle';
import type { PopoverHandleStore } from '../store/PopoverStore';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { FocusGuard } from '../../utils/popups/focus/FocusGuard';
import { useTriggerDataForwarding } from '../../utils/popups/popupStoreUtils';
import { usePopupHandleStore } from '../../utils/popups/usePopupHandleStore';
import { useTriggerFocusGuards } from '../../utils/popups/useTriggerFocusGuards';
import { useOpenMethodTriggerProps } from '../../utils/popups/interactions/useOpenInteractionType';
import { mergeProps } from '../../merge-props';
import { createRef } from '../../solid-utils/refs';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { createTextAnchor } from '../../solid-utils/textAnchor';

/**
 * A button that opens the popover.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverTrigger<Payload = unknown>(
  componentProps: PopoverTrigger.Props<Payload>,
): JSX.Element {
  const rootStore = usePopoverRootContext(true);
  const handleStore = usePopupHandleStore<PopoverHandleStore<Payload>>(() => componentProps.handle);

  if (untrack(() => componentProps.handle) === undefined && rootStore === undefined) {
    throw new Error(
      'Base UI: <Popover.Trigger> must be either used within a <Popover.Root> component or provided with a handle.',
    );
  }

  // The store the trigger reads from: the handle's currently exposed store, or the root context.
  // Solid components run once, so when the handle's store pointer changes (a root attaches or
  // detaches), the store-bound trigger scope below is re-created (the rendered element included).
  const store = createMemo(() => {
    const resolved =
      handleStore() ?? (rootStore as unknown as PopoverHandleStore<Payload> | undefined);
    if (!resolved) {
      throw new Error(
        'Base UI: <Popover.Trigger> must be either used within a <Popover.Root> component or provided with a handle.',
      );
    }
    return resolved;
  });

  return (
    <Show keyed when={store()}>
      {(currentStore) => PopoverTriggerImpl(componentProps, currentStore)}
    </Show>
  );
}

function PopoverTriggerImpl<Payload>(
  componentProps: PopoverTrigger.Props<Payload>,
  store: PopoverHandleStore<Payload>,
): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'disabled',
    'nativeButton',
    'handle',
    'payload',
    'openOnHover',
    'delay',
    'closeDelay',
    'id',
  );

  const disabled = () => componentProps.disabled ?? false;
  const openOnHover = () => componentProps.openOnHover ?? false;
  const delay = () => componentProps.delay ?? OPEN_DELAY;
  const closeDelay = () => componentProps.closeDelay ?? 0;

  const thisTriggerId = useBaseUiId(() => componentProps.id as string | undefined);
  const isTriggerActive = store.useState('isTriggerActive', thisTriggerId);
  const isOpenedByThisTrigger = store.useState('isOpenedByTrigger', thisTriggerId);
  const popupId = store.useState('triggerPopupId', thisTriggerId);

  const triggerElementRef = createRef<HTMLElement>();

  const { registerTrigger, isMountedByThisTrigger } = useTriggerDataForwarding(
    thisTriggerId,
    triggerElementRef,
    store,
    {
      get payload() {
        return componentProps.payload as Payload | undefined;
      },
      get disabled() {
        return disabled();
      },
      get openOnHover() {
        return openOnHover();
      },
      get closeDelay() {
        return closeDelay();
      },
    },
  );

  const isPressOpenedByThisTrigger = store.useState('isPressOpenedByTrigger', thisTriggerId);
  const isTouchPressOpen = store.useState('isTouchPressOpen', openOnHover);
  const hasFocusGuards = store.useState('hasTriggerFocusGuards', thisTriggerId);

  const hoverProps = useHoverTriggerInteraction(store, {
    get enabled() {
      return !disabled() && openOnHover() && !isTouchPressOpen();
    },
    mouseOnly: true,
    move: false,
    handleClose: safePolygon(),
    restMs: () => untrack(delay),
    delay: () => ({
      close: untrack(closeDelay),
    }),
    triggerElementRef,
    get isActiveTrigger() {
      return isTriggerActive();
    },
  });

  const click = useClick(store, { stickIfOpen: () => store.context.stickIfOpen });
  const interactionTypeProps = useOpenMethodTriggerProps(
    () => store.select('open'),
    (interactionType) => {
      store.set('openMethod', interactionType);
    },
  );

  const rootTriggerProps = store.useState('triggerProps', isMountedByThisTrigger);

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return disabled();
    },
    get native() {
      return componentProps.nativeButton ?? true;
    },
  });

  const stateAttributesMapping: StateAttributesMapping<{ open: boolean }> = {
    open(value) {
      if (isPressOpenedByThisTrigger()) {
        return pressableTriggerOpenStateMapping.open(value);
      }

      return triggerOpenStateMapping.open(value);
    },
  };

  const { handlePreFocusGuardFocus, handleFocusTargetFocus } = useTriggerFocusGuards(
    store,
    triggerElementRef,
  );

  const state: PopoverTriggerState = {
    get disabled() {
      return disabled();
    },
    get open() {
      return isOpenedByThisTrigger();
    },
  };

  const element = useRenderElement('button', componentProps, {
    state,
    ref: [buttonRef, registerTrigger, triggerElementRef],
    props: [
      (merged) => mergeProps(merged, click.reference ?? {}),
      hoverProps,
      (merged) => mergeProps(merged, rootTriggerProps()),
      interactionTypeProps,
      {
        [CLICK_TRIGGER_IDENTIFIER]: '',
        get id() {
          return thisTriggerId();
        },
        'aria-haspopup': 'dialog' as const,
        get 'aria-expanded'() {
          return isOpenedByThisTrigger() ? 'true' : 'false';
        },
        get 'aria-controls'() {
          return popupId();
        },
      },
      elementProps,
      getButtonProps,
    ],
    stateAttributesMapping,
  });

  // Isolated so re-resolutions of surrounding insertion scopes (the focus guards
  // toggling in the same fragment) cannot re-create the trigger element, which
  // would churn trigger registration. Both guards toggle in the same update, and Solid's array
  // reconciliation replaces (detaches and re-inserts) a lone node between two changed nodes, so a
  // focused trigger would lose focus (PORTING.md rule 45). Identity-stable empty text nodes around
  // the trigger keep it in place while the guards toggle.
  const triggerStartAnchor = createTextAnchor();
  const triggerEndAnchor = createTextAnchor();

  return (
    <>
      <Show when={hasFocusGuards()}>
        <FocusGuard
          ref={(el: HTMLSpanElement | null) => {
            store.context.beforeTriggerFocusGuardRef.current = el;
          }}
          onFocus={handlePreFocusGuardFocus}
        />
      </Show>
      {triggerStartAnchor}
      <IsolateChildren>{element}</IsolateChildren>
      {triggerEndAnchor}
      <Show when={hasFocusGuards()}>
        <FocusGuard
          ref={(el: HTMLSpanElement | null) => {
            store.context.triggerFocusTargetRef.current = el;
          }}
          onFocus={handleFocusTargetFocus}
        />
      </Show>
    </>
  );
}

export interface PopoverTriggerState {
  /**
   * Whether the trigger is currently disabled.
   */
  disabled: boolean;
  /**
   * Whether the popover is currently open and was opened by this trigger.
   */
  open: boolean;
}

export type PopoverTriggerProps<Payload = unknown> = NativeButtonProps &
  BaseUIComponentProps<'button', PopoverTriggerState> & {
    /**
     * Whether the trigger is currently disabled.
     * @default false
     */
    disabled?: boolean | undefined;
    /**
     * Whether the component renders a native `<button>` element when replacing it
     * via the `render` prop.
     * Set to `false` if the rendered element is not a button (e.g. `<div>`).
     * @default true
     */
    nativeButton?: boolean | undefined;
    /**
     * A handle to associate the trigger with a popover.
     */
    handle?: PopoverHandle<Payload> | undefined;
    /**
     * A payload to pass to the popover when it is opened.
     */
    payload?: Payload | undefined;
    /**
     * ID of the trigger. In addition to being forwarded to the rendered element,
     * it is also used to specify the active trigger for the popover in controlled mode (with the PopoverRoot `triggerId` prop).
     */
    id?: string | undefined;
    /**
     * Whether the popover should also open when the trigger is hovered.
     * @default false
     */
    openOnHover?: boolean | undefined;
    /**
     * How long to wait before the popover may be opened on hover. Specified in milliseconds.
     *
     * Requires the `openOnHover` prop.
     * @default 300
     */
    delay?: number | undefined;
    /**
     * How long to wait before closing the popover that was opened on hover.
     * Specified in milliseconds.
     *
     * Requires the `openOnHover` prop.
     * @default 0
     */
    closeDelay?: number | undefined;
  };

export namespace PopoverTrigger {
  export type State = PopoverTriggerState;
  export type Props<Payload = unknown> = PopoverTriggerProps<Payload>;
}
