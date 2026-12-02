import { untrack } from 'solid-js';
import { useButton } from '../../internals/use-button';
import { mergeProps } from '../../merge-props';
import type { HTMLProps } from '../../internals/types';
import type { MenuHandleStore } from '../store/MenuStore';
import { useMenuItemCommonProps } from './useMenuItemCommonProps';
import { createRef, useMergedRefs } from '../../solid-utils/refs';
import type { RefObject } from '../../solid-utils/refs';

export const REGULAR_ITEM = {
  type: 'regular-item' as const,
};

/**
 * Solid port note: `params` should be a reactive object (use getters for reactive values).
 */
export function useMenuItem(params: UseMenuItemParameters): UseMenuItemReturnValue {
  const store = untrack(() => params.store);
  const itemMetadata = untrack(() => params.itemMetadata);
  const typingRef = untrack(() => params.typingRef) ?? store.context.typingRef;

  const itemRef = createRef<HTMLElement>();

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return params.disabled;
    },
    focusableWhenDisabled: true,
    get native() {
      return params.nativeButton;
    },
    composite: true,
  });

  const commonProps = useMenuItemCommonProps({
    get closeOnClick() {
      return params.closeOnClick;
    },
    get highlighted() {
      return params.highlighted;
    },
    get id() {
      return params.id;
    },
    get nodeId() {
      return params.nodeId;
    },
    store,
    typingRef,
    itemRef,
    itemMetadata,
  });

  const getItemProps = (externalProps?: HTMLProps): HTMLProps => {
    return mergeProps(
      commonProps,
      {
        onMouseEnter(event: MouseEvent) {
          if (itemMetadata.type !== 'submenu-trigger') {
            return;
          }

          itemMetadata.setActive(event);
        },
      },
      externalProps,
      getButtonProps,
    );
  };

  const mergedRef = useMergedRefs(itemRef, buttonRef);

  return {
    getItemProps,
    itemRef: mergedRef,
  };
}

export interface UseMenuItemParameters {
  /**
   * Whether to close the menu when the item is clicked.
   */
  closeOnClick: boolean;
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Determines if the menu item is highlighted.
   */
  highlighted: boolean;
  /**
   * The id of the menu item.
   */
  id: string | undefined;
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default false
   */
  nativeButton: boolean;
  /**
   * Additional data specific to the item type.
   */
  itemMetadata: UseMenuItemMetadata;
  /**
   * The node id of the menu positioner.
   */
  nodeId: string | undefined;
  /**
   * The menu store.
   */
  store: MenuHandleStore<any>;
  /**
   * Whether a typeahead session is in progress.
   * @default store.context.typingRef
   */
  typingRef?: { current: boolean } | RefObject<boolean> | undefined;
}

export type UseMenuItemMetadata =
  | typeof REGULAR_ITEM
  | {
      type: 'submenu-trigger';
      setActive: (event: MouseEvent) => void;
    };

export interface UseMenuItemReturnValue {
  /**
   * Resolver for the root slot's props.
   * @param externalProps event handlers for the root slot
   * @returns props that should be spread on the root slot
   */
  getItemProps: (externalProps?: HTMLProps) => HTMLProps;
  /**
   * The ref to the component's root DOM element.
   */
  itemRef: (node: HTMLElement | null) => void;
}

export interface UseMenuItemState {}
