import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useMenuFilterItem } from '../filter-root/MenuFilterContext';
import { REGULAR_ITEM, useMenuItem } from './useMenuItem';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { mergeProps } from '../../merge-props';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

/**
 * @internal
 */
export function MenuItemPlain(componentProps: MenuItem.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'id',
    'label',
    'nativeButton',
    'disabled',
    'closeOnClick',
  );

  const listItem = useCompositeListItem({
    guess: true,
    get label() {
      return componentProps.label;
    },
  });
  const id = useBaseUiId(() => componentProps.id as string | undefined);

  const { store } = useMenuRootContext();
  const rootDisabled = store.useState('disabled');
  const disabled = () => (componentProps.disabled ?? false) || rootDisabled();
  const highlighted = store.useState('isActive', listItem.index);
  const nodeId = store.useState('popupNodeId');
  const itemProps = store.useState('itemProps');

  const { getItemProps, itemRef } = useMenuItem({
    get closeOnClick() {
      return componentProps.closeOnClick ?? true;
    },
    get disabled() {
      return disabled();
    },
    get highlighted() {
      return highlighted();
    },
    get id() {
      return id();
    },
    store,
    get nativeButton() {
      return resolveNativeButton(componentProps, false);
    },
    get nodeId() {
      return nodeId();
    },
    itemMetadata: REGULAR_ITEM,
  });

  const state: MenuItemState = {
    get disabled() {
      return disabled();
    },
    get highlighted() {
      return highlighted();
    },
  };

  return useRenderElement('div', componentProps, {
    state,
    props: [(merged) => mergeProps(merged, itemProps()), elementProps, getItemProps],
    ref: [itemRef, listItem.ref],
  });
}

/**
 * An individual interactive item in the menu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuItem(componentProps: MenuItem.Props): JSX.Element {
  const filterItem = useMenuFilterItem(componentProps);

  if (filterItem === null) {
    return <MenuItemPlain {...componentProps} />;
  }

  const plainProps = omit(componentProps, 'ref');
  return (
    <Show when={filterItem.visible()}>
      <MenuItemPlain {...plainProps} ref={filterItem.ref} />
    </Show>
  );
}

export interface MenuItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean;
}

export interface MenuItemProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuItemState> {
  /**
   * The click handler for the menu item.
   */
  onClick?: BaseUIComponentProps<'div', MenuItemState>['onClick'] | undefined;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Overrides the text used for keyboard text navigation and filtering.
   * Falls back to the rendered text when not provided.
   */
  label?: string | undefined;
  /**
   * @ignore
   */
  id?: string | undefined;
  /**
   * Whether to close the menu when the item is clicked.
   *
   * @default true
   */
  closeOnClick?: boolean | undefined;
}

export namespace MenuItem {
  export type State = MenuItemState;
  export type Props = MenuItemProps;
}
