import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useMenuFilterItem } from '../filter-root/MenuFilterContext';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { useMenuItemCommonProps } from '../item/useMenuItemCommonProps';
import { REGULAR_ITEM } from '../item/useMenuItem';
import { useButton } from '../../internals/use-button';
import { mergeProps } from '../../merge-props';
import { createRef } from '../../solid-utils/refs';

/**
 * @internal
 */
export function MenuLinkItemPlain(componentProps: MenuLinkItem.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    'id',
    'label',
    'closeOnClick',
  );

  const linkRef = createRef<HTMLAnchorElement>();

  const listItem = useCompositeListItem({
    guess: true,
    get label() {
      return componentProps.label;
    },
  });

  const id = useBaseUiId(() => componentProps.id as string | undefined);

  const { store } = useMenuRootContext();
  const highlighted = store.useState('isActive', listItem.index);
  const nodeId = store.useState('popupNodeId');
  const itemProps = store.useState('itemProps');
  const typingRef = store.context.typingRef;

  const { getButtonProps, buttonRef } = useButton({
    native: false,
    composite: true,
  });

  const commonProps = useMenuItemCommonProps({
    get closeOnClick() {
      return componentProps.closeOnClick ?? false;
    },
    get highlighted() {
      return highlighted();
    },
    get id() {
      return id();
    },
    get nodeId() {
      return nodeId();
    },
    store,
    typingRef,
    itemRef: linkRef as unknown as { current: HTMLElement | null },
    itemMetadata: REGULAR_ITEM,
  });

  function getItemProps(externalProps?: HTMLProps): HTMLProps {
    return mergeProps(commonProps, externalProps, getButtonProps);
  }

  const state: MenuLinkItemState = {
    get highlighted() {
      return highlighted();
    },
  };

  return useRenderElement('a', componentProps, {
    state,
    props: [(merged) => mergeProps(merged, itemProps()), elementProps, getItemProps],
    ref: [linkRef, buttonRef, listItem.ref],
  });
}

/**
 * A link in the menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuLinkItem(componentProps: MenuLinkItem.Props): JSX.Element {
  const filterItem = useMenuFilterItem(componentProps);

  if (filterItem === null) {
    return <MenuLinkItemPlain {...componentProps} />;
  }

  const plainProps = omit(componentProps, 'ref');
  return (
    <Show when={filterItem.visible()}>
      <MenuLinkItemPlain {...plainProps} ref={filterItem.ref} />
    </Show>
  );
}

export interface MenuLinkItemState {
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean;
}

export interface MenuLinkItemProps extends BaseUIComponentProps<'a', MenuLinkItemState> {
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
   * @default false
   */
  closeOnClick?: boolean | undefined;
}

export namespace MenuLinkItem {
  export type State = MenuLinkItemState;
  export type Props = MenuLinkItemProps;
}
