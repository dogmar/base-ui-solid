import { omit, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useMenuFilterItem } from '../filter-root/MenuFilterContext';
import { NOOP } from '../../base-utils/empty';
import { MenuCheckboxItemContext } from './MenuCheckboxItemContext';
import { REGULAR_ITEM, useMenuItem } from '../item/useMenuItem';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { useMenuRootContext } from '../root/MenuRootContext';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types';
import { itemMapping } from '../utils/stateAttributesMapping';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { MenuRoot } from '../root/MenuRoot';
import { useControlled } from '../../solid-utils/useControlled';
import { mergeProps } from '../../merge-props';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

/**
 * @internal
 */
export function MenuCheckboxItemPlain(componentProps: MenuCheckboxItem.Props): JSX.Element {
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
    'checked',
    'defaultChecked',
    'onCheckedChange',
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

  const [checked, setChecked] = useControlled<boolean>({
    controlled: () => componentProps.checked,
    default: untrack(() => componentProps.defaultChecked ?? false),
    name: 'MenuCheckboxItem',
    state: 'checked',
  });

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

  const state: MenuCheckboxItemState = {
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
    }) as MenuCheckboxItem.ChangeEventDetails;

    untrack(() => componentProps.onCheckedChange)?.(!untrack(checked), details);

    if (details.isCanceled) {
      return;
    }

    setChecked((currentlyChecked) => !currentlyChecked);
  }

  return (
    <MenuCheckboxItemContext value={state}>
      {useRenderElement('div', componentProps, {
        state,
        stateAttributesMapping: itemMapping,
        props: [
          (merged) => mergeProps(merged, itemProps()),
          {
            role: 'menuitemcheckbox',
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
    </MenuCheckboxItemContext>
  );
}

/**
 * A menu item that toggles a setting on or off.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuCheckboxItem(componentProps: MenuCheckboxItem.Props): JSX.Element {
  const filterItem = useMenuFilterItem(componentProps);

  if (filterItem === null) {
    return <MenuCheckboxItemPlain {...componentProps} />;
  }

  // Owned above the element so an uncontrolled item keeps its state while a filter hides it.
  const [checked, setChecked] = useControlled<boolean>({
    controlled: () => componentProps.checked,
    default: untrack(() => componentProps.defaultChecked ?? false),
    name: 'MenuCheckboxItem',
    state: 'checked',
  });

  function handleCheckedChange(
    nextChecked: boolean,
    eventDetails: MenuCheckboxItem.ChangeEventDetails,
  ) {
    untrack(() => componentProps.onCheckedChange)?.(nextChecked, eventDetails);
    if (!eventDetails.isCanceled) {
      setChecked(nextChecked);
    }
  }

  const plainProps = omit(componentProps, 'ref', 'checked', 'defaultChecked', 'onCheckedChange');
  return (
    <Show when={filterItem.visible()}>
      <MenuCheckboxItemPlain
        {...plainProps}
        checked={checked()}
        onCheckedChange={handleCheckedChange}
        ref={filterItem.ref}
      />
    </Show>
  );
}

export interface MenuCheckboxItemState {
  /**
   * Whether the checkbox item should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the checkbox item is currently highlighted.
   */
  highlighted: boolean;
  /**
   * Whether the checkbox item is currently ticked.
   */
  checked: boolean;
}

export interface MenuCheckboxItemProps
  extends NonNativeButtonProps, BaseUIComponentProps<'div', MenuCheckboxItemState> {
  /**
   * Whether the checkbox item is currently ticked.
   *
   * To render an uncontrolled checkbox item, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined;
  /**
   * Whether the checkbox item is initially ticked.
   *
   * To render a controlled checkbox item, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined;
  /**
   * Event handler called when the checkbox item is ticked or unticked.
   */
  onCheckedChange?:
    ((checked: boolean, eventDetails: MenuCheckboxItem.ChangeEventDetails) => void) | undefined;
  /**
   * The click handler for the menu item.
   */
  onClick?: BaseUIComponentProps<'div', MenuCheckboxItemState>['onClick'] | undefined;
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

export type MenuCheckboxItemChangeEventReason = MenuRoot.ChangeEventReason;
export type MenuCheckboxItemChangeEventDetails = MenuRoot.ChangeEventDetails;

export namespace MenuCheckboxItem {
  export type State = MenuCheckboxItemState;
  export type Props = MenuCheckboxItemProps;
  export type ChangeEventReason = MenuCheckboxItemChangeEventReason;
  export type ChangeEventDetails = MenuCheckboxItemChangeEventDetails;
}
