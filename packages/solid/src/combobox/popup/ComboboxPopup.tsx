/* eslint-disable react/jsx-fragments */
import { createRenderEffect, omit, onCleanup, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { FloatingFocusManager } from '../../floating-ui-react';
import { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useComboboxFloatingContext, useComboboxRootContext } from '../root/ComboboxRootContext';
import { popupStateMapping } from '../../utils/popups/popupStateMapping';
import { useComboboxPositionerContext } from '../positioner/ComboboxPositionerContext';
import type { Side, Align } from '../../internals/useAnchorPositioning';
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete';
import type { TransitionStatus } from '../../internals/useTransitionStatus';
import { transitionStatusMapping } from '../../internals/stateAttributesMapping';
import { StateAttributesMapping } from '../../internals/getStateAttributesProps';
import { contains, getTarget } from '../../floating-ui-react/utils';
import { getDisabledMountTransitionStyles } from '../../internals/getDisabledMountTransitionStyles';
import { ComboboxInternalDismissButton } from '../utils/ComboboxInternalDismissButton';
import { getComboboxPopupId } from '../root/utils';
import { useListEmpty } from '../utils/parts';
import { mergeProps } from '../../merge-props';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';

const stateAttributesMapping: StateAttributesMapping<ComboboxPopupState> = {
  ...popupStateMapping,
  ...transitionStatusMapping,
};

/**
 * A container for the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPopup(componentProps: ComboboxPopup.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'initialFocus',
    'finalFocus',
    'ref',
  );

  const store = useComboboxRootContext();
  const positioning = useComboboxPositionerContext();
  const floatingRootContext = useComboboxFloatingContext();

  const mounted = store.useState('mounted');
  const open = store.useState('open');
  const openMethod = store.useState('openMethod');
  const popupProps = store.useState('popupProps');
  const transitionStatus = store.useState('transitionStatus');
  const inputInsidePopup = store.useState('inputInsidePopup');
  const inputElement = store.useState('inputElement');
  const modal = store.useState('modal');
  const rootId = store.useState('id');

  const empty = useListEmpty();
  const popupId = () =>
    (elementProps.id as string | undefined) ??
    (inputInsidePopup() ? getComboboxPopupId(rootId()) : undefined);

  createRenderEffect(
    () => popupId(),
    (currentPopupId) => {
      // Prefer the rendered DOM id, which a `render` prop element or function may override.
      store.set('popupId', store.context.popupRef.current?.id || currentPopupId);
    },
  );
  void onCleanup(() => {
    store.set('popupId', undefined);
  });

  useOpenChangeComplete({
    get open() {
      return open();
    },
    ref: store.context.popupRef,
    onComplete() {
      if (untrack(open)) {
        store.context.onOpenChangeComplete(true);
      }
    },
  });

  const state: ComboboxPopupState = {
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
    get transitionStatus() {
      return transitionStatus();
    },
    get empty() {
      return empty();
    },
  };

  const defaultProps: HTMLProps = {
    get id() {
      return popupId();
    },
    get role() {
      return inputInsidePopup() ? 'dialog' : 'presentation';
    },
    onFocus(event: FocusEvent) {
      const target = getTarget(event) as Element | null;
      if (
        untrack(openMethod) !== 'touch' &&
        (contains(store.state.listElement, target) || target === event.currentTarget)
      ) {
        store.context.inputRef.current?.focus();
      }
    },
  };

  const element = useRenderElement('div', componentProps, {
    state,
    ref: [store.context.popupRef],
    props: [
      (merged) => mergeProps(merged as HTMLProps, popupProps()),
      defaultProps,
      {
        get style() {
          return getDisabledMountTransitionStyles(transitionStatus()).style;
        },
      },
      elementProps,
    ],
    stateAttributesMapping,
  });

  // Default initial focus logic:
  // If opened by touch, focus the popup element to prevent the virtual keyboard from opening
  // (this is required for Android specifically as iOS handles this automatically).
  const computedDefaultInitialFocus = () =>
    inputInsidePopup()
      ? (interactionType: InteractionType) =>
          interactionType === 'touch' ? store.context.popupRef.current : untrack(inputElement)
      : (false as const);

  const resolvedInitialFocus = () =>
    componentProps.initialFocus === undefined
      ? computedDefaultInitialFocus()
      : componentProps.initialFocus;

  const resolvedFinalFocus = () => {
    const finalFocus = componentProps.finalFocus;
    if (finalFocus != null) {
      return finalFocus;
    }
    return inputInsidePopup() ? undefined : (false as const);
  };

  const focusManagerModal = () => !inputInsidePopup() || modal();

  return (
    <IsolateChildren>
      <FloatingFocusManager
        context={floatingRootContext}
        disabled={!mounted()}
        modal={focusManagerModal()}
        openInteractionType={openMethod()}
        initialFocus={resolvedInitialFocus()}
        returnFocus={resolvedFinalFocus()}
        getInsideElements={() => [
          store.context.startDismissRef.current,
          store.context.endDismissRef.current,
        ]}
      >
        <>
          {element}
          <Show when={focusManagerModal()}>
            <ComboboxInternalDismissButton ref={store.context.endDismissRef} />
          </Show>
        </>
      </FloatingFocusManager>
    </IsolateChildren>
  );
}

export interface ComboboxPopupState {
  /**
   * Whether the component is open.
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
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus;
  /**
   * Whether there are no items to display.
   */
  empty: boolean;
}

export interface ComboboxPopupProps extends BaseUIComponentProps<'div', ComboboxPopupState> {
  /**
   * Determines the element to focus when the popup is opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (first tabbable element or popup).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | RefObject<HTMLElement>
    | ((openType: InteractionType) => void | boolean | HTMLElement | null)
    | undefined;
  /**
   * Determines the element to focus when the popup is closed.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `RefObject`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?:
    | boolean
    | RefObject<HTMLElement>
    | ((closeType: InteractionType) => void | boolean | HTMLElement | null)
    | undefined;
}

export namespace ComboboxPopup {
  export type State = ComboboxPopupState;
  export type Props = ComboboxPopupProps;
}
