import { omit, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useMenuFilterItem } from '../filter-root/MenuFilterContext';
import { NOOP } from '../../base-utils/empty';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types';
import { useMenuRadioGroupContext } from '../radio-group/MenuRadioGroupContext';
import { MenuRadioItemContext } from './MenuRadioItemContext';
import { itemMapping } from '../utils/stateAttributesMapping';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { REGULAR_ITEM, useMenuItem } from '../item/useMenuItem';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { MenuRoot } from '../root/MenuRoot';
import { mergeProps } from '../../merge-props';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

/**
 * @internal
 */
export function MenuRadioItemPlain(componentProps: MenuRadioItem.Props): JSX.Element {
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
    'value',
  );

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

  const radioGroupContext = useMenuRadioGroupContext();

  const rootDisabled = store.useState('disabled');
  const disabled = () =>
    (componentProps.disabled ?? false) || radioGroupContext.disabled || rootDisabled();
  const checked = () => radioGroupContext.value === componentProps.value;

  const { getItemProps, itemRef } = useMenuItem({
    get closeOnClick() {
      return componentProps.closeOnClick ?? false;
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

  const state: MenuRadioItemState = {
    get disabled() {
      return disabled();
    },
    get highlighted() {
      return highlighted();
    },
    get checked() {
      return checked();
    },
  };

  function handleClick(event: MouseEvent) {
    const details = createChangeEventDetails(REASONS.itemPress, event, undefined, {
      preventUnmountOnClose: NOOP,
    }) as MenuRoot.ChangeEventDetails;

    radioGroupContext.setValue(
      untrack(() => componentProps.value),
      details,
    );
  }

  return (
    <MenuRadioItemContext value={state}>
      {useRenderElement('div', componentProps, {
        state,
        stateAttributesMapping: itemMapping,
        props: [
          (merged) => mergeProps(merged, itemProps()),
          {
            role: 'menuitemradio',
            get 'aria-checked'() {
              return checked() ? ('true' as const) : ('false' as const);
            },
            onClick: handleClick,
          },
          elementProps,
          getItemProps,
        ],
        ref: [itemRef, listItem.ref],
      })}
    </MenuRadioItemContext>
  );
}

/**
 * A menu item that works like a radio button in a given group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuRadioItem(componentProps: MenuRadioItem.Props): JSX.Element {
  const filterItem = useMenuFilterItem(componentProps);

  if (filterItem === null) {
    return <MenuRadioItemPlain {...componentProps} />;
  }

  const plainProps = omit(componentProps, 'ref');
  return (
    <Show when={filterItem.visible()}>
      <MenuRadioItemPlain {...plainProps} ref={filterItem.ref} />
    </Show>
  );
}

export interface MenuRadioItemState {
  /**
   * Whether the radio item should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the radio item is currently highlighted.
   */
  highlighted: boolean;
  /**
   * Whether the radio item is currently selected.
   */
  checked: boolean;
}

export interface MenuRadioItemProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuRadioItemState> {
  /**
   * Value of the radio item.
   * This is the value that will be set in the MenuRadioGroup when the item is selected.
   */
  value: any;
  /**
   * The click handler for the menu item.
   */
  onClick?: BaseUIComponentProps<'div', MenuRadioItemState>['onClick'] | undefined;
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
   * @default false
   */
  closeOnClick?: boolean | undefined;
}

export namespace MenuRadioItem {
  export type State = MenuRadioItemState;
  export type Props = MenuRadioItemProps;
}
