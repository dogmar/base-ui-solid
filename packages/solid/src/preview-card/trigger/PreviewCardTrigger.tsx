import { createMemo, omit, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePreviewCardRootContext } from '../root/PreviewCardContext';
import type { BaseUIComponentProps } from '../../internals/types';
import { triggerOpenStateMapping } from '../../utils/popups/popupStateMapping';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { PreviewCardHandle } from '../store/PreviewCardHandle';
import type { PreviewCardHandleStore } from '../store/PreviewCardStore';
import { getInlineRectTriggerProps } from '../../utils/popups/inlineRect';
import { usePopupHandleStore } from '../../utils/popups/usePopupHandleStore';
import { useTriggerDataForwarding } from '../../utils/popups/popupStoreUtils';
import { CLOSE_DELAY, OPEN_DELAY } from '../utils/constants';
import { safePolygon } from '../../utils/popups/interactions/safePolygon';
import { useFocus } from '../../utils/popups/interactions/useFocus';
import { useHoverTriggerInteraction } from '../../utils/popups/interactions/useHoverTriggerInteraction';
import { mergeProps } from '../../merge-props';
import { createRef } from '../../solid-utils/refs';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * A link that opens the preview card.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardTrigger<Payload = unknown>(
  componentProps: PreviewCardTrigger.Props<Payload>,
): JSX.Element {
  const rootContext = usePreviewCardRootContext(true);
  const handleStore = usePopupHandleStore<PreviewCardHandleStore<Payload>>(
    () => componentProps.handle,
  );

  if (untrack(() => componentProps.handle) === undefined && rootContext === undefined) {
    throw new Error(
      'Base UI: <PreviewCard.Trigger> must be either used within a <PreviewCard.Root> component or provided with a handle.',
    );
  }

  // The store the trigger reads from: the handle's currently exposed store, or the root context.
  // Solid components run once, so when the handle's store pointer changes (a root attaches or
  // detaches), the store-bound trigger scope below is re-created (the rendered element included).
  const store = createMemo(() => {
    const resolved =
      handleStore() ?? (rootContext as unknown as PreviewCardHandleStore<Payload> | undefined);
    if (!resolved) {
      throw new Error(
        'Base UI: <PreviewCard.Trigger> must be either used within a <PreviewCard.Root> component or provided with a handle.',
      );
    }
    return resolved;
  });

  return (
    <Show keyed when={store()}>
      {(currentStore) => PreviewCardTriggerImpl(componentProps, currentStore)}
    </Show>
  );
}

function PreviewCardTriggerImpl<Payload>(
  componentProps: PreviewCardTrigger.Props<Payload>,
  store: PreviewCardHandleStore<Payload>,
): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'delay',
    'closeDelay',
    'id',
    'payload',
    'handle',
  );

  const thisTriggerId = useBaseUiId(() => componentProps.id as string | undefined);
  const isTriggerActive = store.useState('isTriggerActive', thisTriggerId);
  const isOpenedByThisTrigger = store.useState('isOpenedByTrigger', thisTriggerId);
  const inlineRectCoordsRef = store.context.inlineRectCoordsRef;

  const triggerElementRef = createRef<Element>();

  const delayWithDefault = () => componentProps.delay ?? OPEN_DELAY;
  const closeDelayWithDefault = () => componentProps.closeDelay ?? CLOSE_DELAY;

  const { registerTrigger, isMountedByThisTrigger } = useTriggerDataForwarding(
    thisTriggerId,
    triggerElementRef,
    store,
    {
      get payload() {
        return componentProps.payload as Payload | undefined;
      },
      get closeDelay() {
        return closeDelayWithDefault();
      },
    },
  );

  const hoverProps = useHoverTriggerInteraction(store, {
    mouseOnly: true,
    move: false,
    handleClose: safePolygon(),
    delay: () => ({ open: untrack(delayWithDefault), close: untrack(closeDelayWithDefault) }),
    triggerElementRef,
    get isActiveTrigger() {
      return isTriggerActive();
    },
  });

  const focusProps = useFocus(store, {
    delay: () => untrack(delayWithDefault),
  });

  const state: PreviewCardTriggerState = {
    get open() {
      return isOpenedByThisTrigger();
    },
  };

  const rootTriggerProps = store.useState('triggerProps', isMountedByThisTrigger);
  const inlineRectTriggerProps = getInlineRectTriggerProps(
    inlineRectCoordsRef,
    isOpenedByThisTrigger,
  );

  const element = useRenderElement('a', componentProps, {
    state,
    ref: [registerTrigger, triggerElementRef],
    props: [
      hoverProps,
      (merged) => mergeProps(merged, focusProps.reference ?? {}),
      (merged) => mergeProps(merged, rootTriggerProps()),
      inlineRectTriggerProps,
      {
        get id() {
          return thisTriggerId();
        },
      },
      elementProps,
    ],
    stateAttributesMapping: triggerOpenStateMapping,
  });

  // Isolated so re-resolutions of surrounding insertion scopes cannot
  // re-create the trigger element, which would churn trigger registration.
  return <IsolateChildren>{element}</IsolateChildren>;
}

export interface PreviewCardTriggerState {
  /**
   * Whether the preview card is currently open and was opened by this trigger.
   */
  open: boolean;
}

export interface PreviewCardTriggerProps<Payload = unknown> extends BaseUIComponentProps<
  'a',
  PreviewCardTriggerState
> {
  /**
   * A handle to associate the trigger with a preview card.
   */
  handle?: PreviewCardHandle<Payload> | undefined;
  /**
   * A payload to pass to the preview card when it is opened.
   */
  payload?: Payload | undefined;
  /**
   * How long to wait before the preview card opens. Specified in milliseconds.
   * @default 600
   */
  delay?: number | undefined;
  /**
   * How long to wait before closing the preview card. Specified in milliseconds.
   * @default 300
   */
  closeDelay?: number | undefined;
}

export namespace PreviewCardTrigger {
  export type State = PreviewCardTriggerState;
  export type Props<Payload = unknown> = PreviewCardTriggerProps<Payload>;
}
