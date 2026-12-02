import { createRenderEffect, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { useDismiss } from '../../utils/popups/interactions/useDismiss';
import { PopupTree } from '../../utils/popups/tree/PopupTree';
import { PreviewCardRootContext, usePreviewCardRootContext } from './PreviewCardContext';
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import type { REASONS } from '../../internals/reasons';
import { PreviewCardStore } from '../store/PreviewCardStore';
import {
  PopupHandleAttachment,
  usePopupRoot,
  type PayloadChildRenderFunction,
} from '../../utils/popups/popupRoot';
import { usePopupInteractionProps } from '../../utils/popups/popupStoreUtils';
import type { PreviewCardHandle } from '../store/PreviewCardHandle';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';

function PreviewCardRootComponent<Payload>(props: PreviewCardRoot.Props<Payload>): JSX.Element {
  const { store, open, mounted, payload } = usePopupRoot(
    props,
    (initialState, defaultPopupId) => new PreviewCardStore<Payload>(initialState, defaultPopupId),
    { closeOnActiveTriggerUnmount: true, ownsTreeNode: true },
  );

  const activeTriggerId = store.useState('activeTriggerId');

  createRenderEffect(
    () => ({ open: open(), activeTriggerId: activeTriggerId() }),
    (current) => {
      if (current.open) {
        if (current.activeTriggerId == null) {
          store.set('payload', undefined);
        }
      }
    },
  );

  // Detached triggers share this one Root, so keeping its interactions enabled eagerly is cheap.
  // The trigger props they publish then stay stable, so opening and closing doesn't re-render
  // inactive triggers.
  const shouldRenderInteractions = () => open() || mounted() || props.handle != null;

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
    <PreviewCardRootContext value={store as PreviewCardRootContext}>
      <IsolateChildren>
        <Show when={props.handle}>
          {(handle) => <PopupHandleAttachment handle={handle()} store={store} />}
        </Show>
        <PreviewCardInteractions store={store} enabled={shouldRenderInteractions()} />
        {resolveChildren()}
      </IsolateChildren>
    </PreviewCardRootContext>
  );
}

function PreviewCardInteractions<Payload>(props: {
  store: PreviewCardStore<Payload>;
  /**
   * Whether the interactions are active. The React version conditionally renders this
   * component instead; Solid keeps it mounted (so sibling children stay stable) and
   * gates the hook and forwarded props.
   */
  enabled: boolean;
}): JSX.Element {
  const store = untrack(() => props.store);

  const dismiss = useDismiss(store, {
    get enabled() {
      return props.enabled;
    },
  });

  // `dismiss.trigger` is the same object as `dismiss.reference`.
  usePopupInteractionProps(store, {
    get activeTriggerProps(): HTMLProps {
      return dismiss.reference ?? EMPTY_OBJECT;
    },
    get inactiveTriggerProps(): HTMLProps {
      return dismiss.trigger ?? EMPTY_OBJECT;
    },
    get popupProps(): HTMLProps {
      return dismiss.floating ?? EMPTY_OBJECT;
    },
  });

  return null;
}

/**
 * Groups all parts of the preview card.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardRoot<Payload = unknown>(
  props: PreviewCardRoot.Props<Payload>,
): JSX.Element {
  if (usePreviewCardRootContext(true)) {
    return <PreviewCardRootComponent {...props} />;
  }

  return (
    <PopupTree>
      <PreviewCardRootComponent {...props} />
    </PopupTree>
  );
}

export interface PreviewCardRootState {}

export interface PreviewCardRootProps<Payload = unknown> {
  /**
   * Whether the preview card is initially open.
   *
   * To render a controlled preview card, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined;
  /**
   * Whether the preview card is currently open.
   */
  open?: boolean | undefined;
  /**
   * Event handler called when the preview card is opened or closed.
   */
  onOpenChange?:
    ((open: boolean, eventDetails: PreviewCardRoot.ChangeEventDetails) => void) | undefined;
  /**
   * Event handler called after any animations complete when the preview card is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the preview card after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the preview card completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the preview card imperatively when called.
   */
  actionsRef?: RefObject<PreviewCardRoot.Actions> | undefined;
  /**
   * A handle to associate the preview card with a trigger.
   * If specified, allows external triggers to control the card's open state.
   * Can be created with the PreviewCard.createHandle() method.
   */
  handle?: PreviewCardHandle<Payload> | undefined;
  /**
   * The content of the preview card.
   * This can be a regular node or a render function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | PayloadChildRenderFunction<Payload> | undefined;
  /**
   * ID of the trigger that the preview card is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled preview card.
   * There's no need to specify this prop when the preview card is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined;
  /**
   * ID of the trigger that the preview card is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open preview card.
   */
  defaultTriggerId?: string | null | undefined;
}

export interface PreviewCardRootActions {
  unmount: () => void;
  close: () => void;
}

export type PreviewCardRootChangeEventReason =
  | typeof REASONS.triggerHover
  | typeof REASONS.triggerFocus
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.imperativeAction
  | typeof REASONS.none;

export type PreviewCardRootChangeEventDetails =
  BaseUIChangeEventDetails<PreviewCardRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void;
  };

export namespace PreviewCardRoot {
  export type State = PreviewCardRootState;
  export type Props<Payload = unknown> = PreviewCardRootProps<Payload>;
  export type Actions = PreviewCardRootActions;
  export type ChangeEventReason = PreviewCardRootChangeEventReason;
  export type ChangeEventDetails = PreviewCardRootChangeEventDetails;
}
