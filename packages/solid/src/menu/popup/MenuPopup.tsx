import { omit, onCleanup, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { FloatingFocusManager, useHoverFloatingInteraction } from '../../floating-ui-react';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { MenuRoot } from '../root/MenuRoot';
import { useMenuPositionerContext } from '../positioner/MenuPositionerContext';
import { useRenderElement } from '../../internals/useRenderElement';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import type { Side, Align } from '../../internals/legacyUseAnchorPositioning';
import type { TransitionStatus } from '../../internals/useTransitionStatus';
import { popupTransitionStateMapping } from '../../utils/popupStateMapping';
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useToolbarRootContext } from '../../toolbar/root/ToolbarRootContext';
import { COMPOSITE_KEYS } from '../../internals/composite/composite';
import { getDisabledMountTransitionStyles } from '../../internals/getDisabledMountTransitionStyles';
import { mergeProps } from '../../merge-props';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A container for the menu items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPopup(componentProps: MenuPopup.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'finalFocus',
    'ref',
  );

  const { store } = useMenuRootContext();
  const positioner = useMenuPositionerContext();
  const insideToolbar = useToolbarRootContext(true) != null;

  const open = store.useState('open');
  const transitionStatus = store.useState('transitionStatus');
  const popupProps = store.useState('popupProps');
  const mounted = store.useState('mounted');
  const instantType = store.useState('instantType');
  const activeTriggerElement = store.useState('activeTriggerElement');
  const parent = store.useState('parent');
  const lastOpenChangeReason = store.useState('lastOpenChangeReason');
  const rootId = store.useState('rootId');
  const floatingContext = store.state.floatingRootContext;
  const floatingTreeRoot = untrack(() => store.select('floatingTreeRoot'));
  const closeDelay = store.useState('closeDelay');
  const hoverEnabled = store.useState('hoverEnabled');
  const disabled = store.useState('disabled');
  const openMethod = store.useState('openMethod');

  const isContextMenu = () => parent().type === 'context-menu';

  useOpenChangeComplete({
    get open() {
      return open();
    },
    ref: store.context.popupRef,
    onComplete() {
      if (untrack(open)) {
        store.context.onOpenChangeComplete?.(true);
      }
    },
  });

  function handleClose(event: { domEvent: Event | undefined; reason: MenuRoot.ChangeEventReason }) {
    store.setOpen(false, createChangeEventDetails(event.reason, event.domEvent));
  }

  floatingTreeRoot.events.on('close', handleClose);
  void onCleanup(() => {
    floatingTreeRoot.events.off('close', handleClose);
  });

  useHoverFloatingInteraction(floatingContext, {
    get enabled() {
      return (
        hoverEnabled() && !disabled() && !isContextMenu() && parent().type !== 'menubar'
      );
    },
    get closeDelay() {
      return closeDelay();
    },
  });

  const setPopupElement = store.useStateSetter('popupElement');

  const state: MenuPopupState = {
    get transitionStatus() {
      return transitionStatus();
    },
    get side() {
      return positioner.side();
    },
    get align() {
      return positioner.align();
    },
    get open() {
      return open();
    },
    get nested() {
      return parent().type === 'menu';
    },
    get instant() {
      return instantType();
    },
  };

  const defaultProps: HTMLProps = {
    onKeyDown(event: KeyboardEvent) {
      if (insideToolbar && COMPOSITE_KEYS.has(event.key)) {
        event.stopPropagation();
      }
    },
  };

  const element = useRenderElement('div', componentProps, {
    state,
    ref: [store.context.popupRef, setPopupElement],
    stateAttributesMapping: popupTransitionStateMapping,
    props: [
      (merged) => mergeProps(merged, popupProps()),
      defaultProps,
      {
        get style() {
          return getDisabledMountTransitionStyles(transitionStatus()).style;
        },
      },
      elementProps,
      {
        get 'data-rootownerid'() {
          return rootId();
        },
      } as Record<string, any>,
    ],
  });

  const returnFocus = () => {
    const finalFocus = componentProps.finalFocus;
    if (finalFocus !== undefined) {
      return finalFocus;
    }

    const currentParent = parent();
    let result = currentParent.type === undefined || isContextMenu();
    if (
      activeTriggerElement() ||
      (currentParent.type === 'menubar' && lastOpenChangeReason() !== REASONS.outsidePress)
    ) {
      result = true;
    }
    return result;
  };

  return (
    <IsolateChildren>
      <FloatingFocusManager
        context={floatingContext}
        openInteractionType={openMethod()}
        modal={isContextMenu()}
        disabled={!mounted()}
        returnFocus={returnFocus()}
        initialFocus={parent().type !== 'menu'}
        restoreFocus
        externalTree={parent().type !== 'menubar' ? floatingTreeRoot : undefined}
        previousFocusableElement={activeTriggerElement() as HTMLElement | null}
        nextFocusableElement={
          parent().type === undefined ? store.context.triggerFocusTargetRef : undefined
        }
        beforeContentFocusGuardRef={
          parent().type === undefined
            ? (store.context.beforeContentFocusGuardRef as RefObject<HTMLSpanElement>)
            : undefined
        }
      >
        {element}
      </FloatingFocusManager>
    </IsolateChildren>
  );
}

export interface MenuPopupProps extends BaseUIComponentProps<'div', MenuPopupState> {
  children?: JSX.Element;
  /**
   * @ignore
   */
  id?: string | undefined;
  /**
   * Determines the element to focus when the menu is closed.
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
    | ((closeType: InteractionType) => boolean | HTMLElement | null | void)
    | undefined;
}

export interface MenuPopupState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus;
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side;
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align;
  /**
   * Whether the menu is currently open.
   */
  open: boolean;
  /**
   * Whether the component is nested.
   */
  nested: boolean;
  /**
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'click' | 'group' | 'trigger-change' | undefined;
}

export namespace MenuPopup {
  export type Props = MenuPopupProps;
  export type State = MenuPopupState;
}
