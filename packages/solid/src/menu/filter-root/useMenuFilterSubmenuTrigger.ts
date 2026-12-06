import { createRenderEffect, untrack } from 'solid-js';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { isVirtualPointerEvent } from '../../utils/popups/event';
import { useFilterDropdownItem } from '../../filter-dropdown/item/useFilterDropdownItem';
import { useFilterContextForList } from '../../filter-dropdown/root/FilterDropdownRootContext';
import type { MenuFilterItemParams, MenuFilterItemResult } from './MenuFilterContext';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { BaseUIEvent, HTMLProps } from '../../internals/types';

/**
 * Registers a submenu trigger with the parent menu's filter and adapts it to a filterable
 * submenu: the trigger lives inside its own submenu root, but it is an item of the parent list.
 */
export function useMenuFilterSubmenuTrigger(params: MenuFilterItemParams): MenuFilterItemResult {
  // `virtualFocus` is set only by a filterable submenu root, so it tells this trigger whether the
  // submenu it opens renders a `role="dialog"` popup or a plain `role="menu"` one. The documented
  // plain-submenu recipe relies on the latter.
  const { store, virtualFocus } = useMenuRootContext();

  const open = store.useState('open');
  const mounted = store.useState('mounted');
  // The parent is settled when the store is created.
  const parent = untrack(() => store.select('parent'));

  // The submenu root's provider shadows the enclosing one, but the trigger belongs to the list
  // it opens from, which is the parent menu's.
  const parentListRef = parent.type === 'menu' ? parent.store.context.itemDomElements : null;
  const parentContext = useFilterContextForList(parentListRef);

  const { visible, isVisible, ref } = useFilterDropdownItem({
    get label() {
      return params.label;
    },
    get retainGroup() {
      return mounted();
    },
    context: parentContext,
  });

  // Filtering the trigger out removes it from the document, leaving its submenu open with no
  // anchor.
  createRenderEffect(
    () => ({ visible: visible(), open: open() }),
    (current) => {
      if (current.visible || !current.open) {
        return;
      }
      store.setOpen(false, createChangeEventDetails(REASONS.none));
    },
  );

  // Solid port of `useEnhancedClickHandler`.
  let lastClickInteractionType: InteractionType = '';
  function handleClick(event: MouseEvent, interactionType: InteractionType) {
    if (
      event.type === 'click' &&
      store.select('open') &&
      (interactionType === 'keyboard' ||
        (interactionType === 'mouse' &&
          store.select('lastOpenChangeReason') === REASONS.triggerPress))
    ) {
      store.context.virtualFocusRef?.current?.focus({ preventScroll: true });
    }
  }

  const props: HTMLProps = {
    // Omitted rather than `undefined`, which would clear the `'menu'` the root puts on every
    // trigger.
    ...(virtualFocus ? { 'aria-haspopup': 'dialog' as const } : undefined),
    onClick(event: MouseEvent) {
      // `detail` is 0 for a keyboard click.
      if (event.detail === 0) {
        handleClick(event, 'keyboard');
        return;
      }
      if ('pointerType' in event) {
        handleClick(event, (event as PointerEvent).pointerType as InteractionType);
      } else {
        handleClick(event, lastClickInteractionType);
      }
      lastClickInteractionType = '';
    },
    onPointerDown(event: PointerEvent) {
      if (!event.defaultPrevented) {
        lastClickInteractionType = event.pointerType as InteractionType;
        handleClick(event, event.pointerType as InteractionType);
      }
      store.context.virtualPress = isVirtualPointerEvent(event);
    },
    onFocus(event: BaseUIEvent<FocusEvent>) {
      // A plain parent menu moves DOM focus to whichever item the pointer crosses. While this
      // trigger's submenu is open and its input held focus, hand focus straight back so crossing
      // the trigger doesn't interrupt typing.
      const focusOwner = store.context.virtualFocusRef?.current;
      if (focusOwner && store.select('open') && event.relatedTarget === focusOwner) {
        event.preventBaseUIHandler();
        focusOwner.focus({ preventScroll: true });
      }
    },
  } as HTMLProps;

  if (parentContext === null) {
    // A plain parent menu roves DOM focus across its items and never filters them.
    return { visible: () => true, isVisible: () => true, ref: null, props };
  }

  // The trigger stays in the list while its submenu is mounted, so the submenu keeps its anchor
  // through the closing animation.
  return {
    visible: () => visible() || mounted(),
    isVisible: () => isVisible() || (store.select('mounted') as boolean),
    ref,
    props,
  };
}
