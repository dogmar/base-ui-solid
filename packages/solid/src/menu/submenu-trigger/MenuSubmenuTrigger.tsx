import { createEffect, createRenderEffect, omit, onCleanup, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { isElementDisabled } from '../../base-utils/isElementDisabled';
import { warn } from '../../base-utils/warn';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { platform } from '../../base-utils/platform';
import { safePolygon, useClick, useHoverReferenceInteraction } from '../../floating-ui-react';
import type { BaseUIComponentProps, HTMLProps, NonNativeButtonProps } from '../../internals/types';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { triggerOpenStateMapping } from '../../utils/popupStateMapping';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { useMenuItem } from '../item/useMenuItem';
import { useRenderElement } from '../../internals/useRenderElement';
import { useMenuPositionerContext } from '../positioner/MenuPositionerContext';
import { useTriggerRegistration } from '../../utils/legacy-popups';
import { useMenuSubmenuRootContext } from '../submenu-root/MenuSubmenuRootContext';
import { REASONS } from '../../internals/reasons';
import { mergeProps } from '../../merge-props';
import { createRef } from '../../solid-utils/refs';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

const VOICE_OVER_EXPANDED_PROPS = { 'aria-expanded': undefined };

/**
 * A menu item that opens a submenu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuSubmenuTrigger(componentProps: MenuSubmenuTrigger.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'label',
    'id',
    'nativeButton',
    'openOnHover',
    'delay',
    'closeDelay',
    'disabled',
  );

  const openOnHover = () => componentProps.openOnHover ?? true;
  const delay = () => componentProps.delay ?? 100;
  const closeDelay = () => componentProps.closeDelay ?? 0;

  const submenuRootContext = useMenuSubmenuRootContext();
  if (!submenuRootContext?.parentMenu) {
    throw new Error('Base UI: <Menu.SubmenuTrigger> must be placed in <Menu.SubmenuRoot>.');
  }

  const listItem = useCompositeListItem({
    guess: true,
    get label() {
      return componentProps.label;
    },
  });
  const menuPositionerContext = useMenuPositionerContext();

  const { store } = useMenuRootContext();

  const thisTriggerId = useBaseUiId(() => componentProps.id as string | undefined);
  const open = store.useState('open');
  const floatingRootContext = store.state.floatingRootContext;
  const floatingTreeRoot = untrack(() => store.select('floatingTreeRoot'));
  const popupId = store.useState('triggerPopupId', thisTriggerId);

  const baseRegisterTrigger = useTriggerRegistration(thisTriggerId, store);
  // Stable, so the merged ref on the rendered element keeps its identity for the trigger's whole
  // lifetime; the latest `closeDelay` is read when it runs.
  const registerTrigger = (element: Element | null) => {
    baseRegisterTrigger(element);

    if (element !== null && store.select('open') && store.select('activeTriggerId') == null) {
      store.update({
        activeTriggerId: untrack(thisTriggerId) ?? null,
        activeTriggerElement: element,
        closeDelay: untrack(closeDelay),
      });
    }
  };

  const triggerElementRef = createRef<HTMLElement>();
  const handleTriggerElementRef = (el: HTMLElement | null) => {
    triggerElementRef.current = el;
    store.set('activeTriggerElement', el);
  };

  // A stable ref does not re-fire when the id changes, so register the rendered element here
  // instead.
  createRenderEffect(
    () => thisTriggerId(),
    () => {
      registerTrigger(triggerElementRef.current);
    },
  );
  void onCleanup(() => registerTrigger(null));

  store.useSyncedValue('closeDelay', closeDelay);

  const parentMenuStore = submenuRootContext.parentMenu;
  const rootDisabled = store.useState('disabled');
  const parentDisabled = parentMenuStore.useState('disabled');
  const disabled = () => (componentProps.disabled ?? false) || rootDisabled() || parentDisabled();

  if (process.env.NODE_ENV !== 'production') {
    createEffect(
      () => disabled(),
      (currentDisabled) => {
        const element = triggerElementRef.current;
        if (element && isElementDisabled(element) && !currentDisabled) {
          warn(
            'A disabled element was detected on <Menu.SubmenuTrigger>. To properly disable the trigger, use the `disabled` prop on the component instead of setting it on the rendered element.',
          );
        }
      },
    );
  }

  const itemProps = parentMenuStore.useState('itemProps');
  const highlighted = parentMenuStore.useState('isActive', listItem.index);

  const itemMetadata = {
    type: 'submenu-trigger' as const,
    setActive() {
      if (parentMenuStore.select('highlightItemOnHover')) {
        parentMenuStore.set('activeIndex', untrack(listItem.index));
      }
    },
  };

  const { getItemProps, itemRef } = useMenuItem({
    closeOnClick: false,
    get disabled() {
      return disabled();
    },
    get highlighted() {
      return highlighted();
    },
    get id() {
      return thisTriggerId();
    },
    store,
    typingRef: parentMenuStore.context.typingRef,
    get nativeButton() {
      return componentProps.nativeButton ?? false;
    },
    itemMetadata,
    get nodeId() {
      return menuPositionerContext.context.nodeId();
    },
  });

  const hoverEnabled = store.useState('hoverEnabled');

  const hoverProps = useHoverReferenceInteraction(floatingRootContext, {
    get enabled() {
      return hoverEnabled() && openOnHover() && !disabled();
    },
    handleClose: safePolygon({ blockPointerEvents: true }),
    mouseOnly: true,
    move: true,
    restMs: () => delay(),
    delay: () => ({ open: delay(), close: closeDelay() }),
    shouldOpen() {
      if (untrack(delay) > 0) {
        return parentMenuStore.select('allowMouseEnter');
      }
      return true;
    },
    triggerElementRef,
    externalTree: floatingTreeRoot,
    isClosing: () => store.select('transitionStatus') === 'ending',
    // Chrome can drop the trigger's `mouseleave` during a fast pointer sweep,
    // leaving a stale submenu open (see #5152) — cancel from `mouseout` too.
    guardStaleOpen: true,
  });

  const click = useClick(floatingRootContext, {
    get enabled() {
      return !disabled();
    },
    event: 'mousedown',
    get toggle() {
      return !openOnHover();
    },
    get ignoreMouse() {
      return openOnHover();
    },
    stickIfOpen: false,
  });

  const localInteractionProps = click.reference ?? EMPTY_OBJECT;

  const rootTriggerProps = store.useState('triggerProps', true);
  const rootTriggerPropsWithoutId = (): HTMLProps => {
    const { id: unusedId, ...rest } = rootTriggerProps();
    return rest;
  };

  const state: MenuSubmenuTriggerState = {
    get disabled() {
      return disabled();
    },
    get highlighted() {
      return highlighted();
    },
    get open() {
      return open();
    },
  };

  const openMethod = store.useState('openMethod');
  const lastOpenChangeReason = store.useState('lastOpenChangeReason');
  // Arrow keys open the submenu through list navigation without dispatching a click, so
  // `openMethod` stays null there; Enter and Space do dispatch one and report `keyboard`.
  const openedByKeyboard = () =>
    lastOpenChangeReason() === REASONS.listNavigation || openMethod() === 'keyboard';
  const shouldOmitExpanded = () =>
    open() && openedByKeyboard() && platform.screenReader.voiceOver;

  const element = useRenderElement('div', componentProps, {
    state,
    stateAttributesMapping: triggerOpenStateMapping,
    props: [
      localInteractionProps,
      hoverProps,
      (merged) => mergeProps(merged, rootTriggerPropsWithoutId()),
      (merged) => mergeProps(merged, itemProps()),
      // Opening a submenu changes the trigger's expanded state while the trigger still holds
      // focus, and VoiceOver announces that state change instead of the submenu item that focus
      // moves to a moment later, so the first item is never announced. Dropping the state while
      // the submenu is open avoids the announcement without claiming the submenu is collapsed;
      // `aria-haspopup` still conveys that the item opens a submenu.
      (merged) => (shouldOmitExpanded() ? mergeProps(merged, VOICE_OVER_EXPANDED_PROPS) : merged),
      {
        get 'aria-controls'() {
          return popupId();
        },
        get tabindex() {
          return open() || highlighted() ? 0 : -1;
        },
        onBlur() {
          if (untrack(highlighted)) {
            parentMenuStore.set('activeIndex', null);
          }
        },
      },
      elementProps,
      getItemProps,
    ],
    ref: [listItem.ref, itemRef, registerTrigger, handleTriggerElementRef],
  });

  // Isolated so re-resolutions of surrounding insertion scopes cannot re-create the trigger
  // element, which would churn trigger registration.
  return <IsolateChildren>{element}</IsolateChildren>;
}

export interface MenuSubmenuTriggerState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean;
  /**
   * Whether the menu is currently open.
   */
  open: boolean;
}

export interface MenuSubmenuTriggerProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuSubmenuTriggerState> {
  onClick?: BaseUIComponentProps<'div', MenuSubmenuTriggerState>['onClick'] | undefined;
  /**
   * Overrides the text label to use when the item is matched during keyboard text navigation.
   */
  label?: string | undefined;
  /**
   * @ignore
   */
  id?: string | undefined;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * How long to wait before the menu may be opened on hover. Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 100
   */
  delay?: number | undefined;
  /**
   * How long to wait before closing the menu that was opened on hover.
   * Specified in milliseconds.
   *
   * Requires the `openOnHover` prop.
   * @default 0
   */
  closeDelay?: number | undefined;
  /**
   * Whether the menu should also open when the trigger is hovered.
   */
  openOnHover?: boolean | undefined;
}

export namespace MenuSubmenuTrigger {
  export type Props = MenuSubmenuTriggerProps;
  export type State = MenuSubmenuTriggerState;
}
