import { createRenderEffect, omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { FloatingFocusManager } from '../../utils/popups/focus/FloatingFocusManager';
import { useHoverPopupInteraction } from '../../utils/popups/interactions/useHoverPopupInteraction';
import type { FloatingFocusManagerProps } from '../../utils/popups/focus/FloatingFocusManager';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { MenuRoot } from '../root/MenuRoot';
import { useMenuPositionerContext } from '../positioner/MenuPositionerContext';
import { useRenderElement } from '../../internals/useRenderElement';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import type { Side, Align } from '../../internals/useAnchorPositioning';
import type { TransitionStatus } from '../../internals/useTransitionStatus';
import { popupTransitionStateMapping } from '../../utils/popups/popupStateMapping';
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useToolbarRootContext } from '../../toolbar/root/ToolbarRootContext';
import { COMPOSITE_KEYS } from '../../internals/composite/composite';
import { getDisabledMountTransitionStyles } from '../../internals/getDisabledMountTransitionStyles';
import { useMenuSubmenuRootContext } from '../submenu-root/MenuSubmenuRootContext';
import { useRenderedId } from '../../internals/resolveRenderedId';
import { resolvePopupLabel } from '../../internals/resolvePopupLabel';
import { getMenuTreeEvents } from '../utils/menuTreeEvents';
import { mergeProps } from '../../merge-props';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A container for the menu items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 *
 * Solid port note: the Solid package has no Menu filtering yet, so the plain implementation is
 * the component (React routes through `useMenuFilterImpl()`).
 */
export function MenuPopup(componentProps: MenuPopup.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'finalFocus',
    'id',
    'initialFocus',
    'ref',
  );

  const rootContext = useMenuRootContext();
  const { store, generatedPopupId, setRenderedPopupId } = rootContext;
  const inheritedSubmenuRootContext = useMenuSubmenuRootContext();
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
  const floatingTreeRoot = store.useState('popupTree');
  const closeDelay = store.useState('closeDelay');
  const hoverEnabled = store.useState('hoverEnabled');
  const disabled = store.useState('disabled');
  const openMethod = store.useState('openMethod');
  const activeTriggerId = store.useState('activeTriggerId');
  const listElement = store.useState('listElement');

  const [id, registerIdRef] = useRenderedId(componentProps, generatedPopupId, setRenderedPopupId);

  const ariaLabelledBy = () =>
    resolvePopupLabel(componentProps, activeTriggerElement(), activeTriggerId());

  // A dialog's menu can render under a submenu provider; only the actual submenu inherits it.
  // The parent type is settled when the store is created, so this is a setup-time decision.
  const submenuRootContext =
    untrack(parent).type === 'menu' ? inheritedSubmenuRootContext : undefined;
  const isContextMenu = () => parent().type === 'context-menu';

  const initialFocus = (): FloatingFocusManagerProps['initialFocus'] => {
    const initialFocusProp = componentProps.initialFocus;
    const currentListElement = listElement();
    const resolvedInitialFocus = initialFocusProp ?? parent().type !== 'menu';
    if (initialFocusProp === undefined && currentListElement && parent().type !== 'menu') {
      return () => {
        // A keyboard or screen reader open highlights an item, which list navigation focuses.
        if (store.state.activeIndex !== null) {
          return false;
        }
        // The list holds the `menu` role, so a pointer open lands focus on it rather than on the
        // presentational popup.
        return currentListElement;
      };
    }
    return resolvedInitialFocus;
  };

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

  createRenderEffect(
    () => floatingTreeRoot(),
    (tree) => {
      function handleClose(event: {
        domEvent: Event | undefined;
        reason: MenuRoot.ChangeEventReason;
      }) {
        store.setOpen(false, createChangeEventDetails(event.reason, event.domEvent));
      }

      const menuEvents = getMenuTreeEvents(tree);
      menuEvents.on('treeClose', handleClose);

      return () => {
        menuEvents.off('treeClose', handleClose);
      };
    },
  );

  useHoverPopupInteraction(store, {
    get enabled() {
      return hoverEnabled() && !disabled() && !isContextMenu() && parent().type !== 'menubar';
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
    get id() {
      return id();
    },
    // A rendered `Menu.List` carries the `menu` semantics instead.
    get role() {
      return listElement() ? ('presentation' as const) : ('menu' as const);
    },
    // `menu` is implicitly vertical, so only the non-default value needs to be rendered.
    get 'aria-orientation'() {
      return !listElement() && rootContext.orientation === 'horizontal'
        ? ('horizontal' as const)
        : undefined;
    },
    get 'aria-labelledby'() {
      return listElement() ? undefined : ariaLabelledBy();
    },
    onKeyDown(event: KeyboardEvent) {
      submenuRootContext?.onPopupKeyDown?.(event);
      if (insideToolbar && COMPOSITE_KEYS.has(event.key)) {
        event.stopPropagation();
      }
    },
  };

  const element = useRenderElement('div', componentProps, {
    state,
    ref: [store.context.popupRef, setPopupElement, registerIdRef],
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

  const defaultReturnFocus = () => {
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

  // Internal defaults rather than consumer targets, so focus that already moved is respected.
  const dynamicReturnFocus = submenuRootContext?.getReturnElement;

  return (
    <IsolateChildren>
      <FloatingFocusManager
        store={store}
        openInteractionType={openMethod()}
        modal={isContextMenu()}
        disabled={!mounted()}
        returnFocus={componentProps.finalFocus ?? dynamicReturnFocus ?? defaultReturnFocus()}
        explicitReturnFocus={
          componentProps.finalFocus === undefined && dynamicReturnFocus ? false : undefined
        }
        initialFocus={initialFocus()}
        restoreFocus
        getInsideElements={
          parent().type === undefined
            ? () => [store.context.beforeTriggerFocusGuardRef.current]
            : undefined
        }
        previousFocusableElement={activeTriggerElement() as HTMLElement | null}
        nextFocusableElement={
          parent().type === undefined ? store.context.triggerFocusTargetRef : undefined
        }
        beforeContentFocusGuardRef={
          store.context.beforeContentFocusGuardRef as RefObject<HTMLSpanElement>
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
   * A filter root's own initial focus target; the plain default focuses the popup or its list.
   * @internal
   */
  initialFocus?: FloatingFocusManagerProps['initialFocus'] | undefined;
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
