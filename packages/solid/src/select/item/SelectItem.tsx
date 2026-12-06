import { createRenderEffect, omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useSelectRootContext } from '../root/SelectRootContext';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import { useCompositeListItemAttached } from '../../internals/composite/list/CompositeListItemAttachedContext';
import type { BaseUIComponentProps, HTMLProps, NonNativeButtonProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { SelectItemContext } from './SelectItemContext';
import { useButton } from '../../internals/use-button';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import {
  compareItemEquality,
  removeItem,
  resolveSelectedIndex,
} from '../../internals/itemEquality';
import { isVirtualClick } from '../../utils/popups/event';
import { dispatchClickWithModifiers } from '../../utils/dispatchClickWithModifiers';
import { mergeProps } from '../../merge-props';
import { useSelectFilterImpl } from '../filter-root/SelectFilterContext';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { createRef } from '../../solid-utils/refs';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

interface SelectItemPlainProps extends SelectItemProps {
  /** Set by the filter, which points the input's `aria-activedescendant` at the option. */
  id?: string | undefined;
  /**
   * Props the filter adds under the consumer's (its id, tab order and focus-keeping press).
   * Solid port note: React merges these into the component props with `mergeProps`, which would
   * snapshot reactive Solid props, so they are passed separately.
   */
  filterProps?: HTMLProps | undefined;
}

export function SelectItemPlain(componentProps: SelectItemPlainProps): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'value',
    'label',
    'disabled',
    'nativeButton',
    'filterProps',
    'ref',
  );

  const itemValue = () => componentProps.value ?? null;

  const textRef = createRef<HTMLElement>();
  const listItem = useCompositeListItem({
    guess: true,
    get label() {
      return componentProps.label;
    },
    textRef,
  });

  // A filterable select keeps a filtered-out option alive outside the list. Like an unmounted
  // option, it registers neither its value nor the selected index.
  const attached = useCompositeListItemAttached().attached;

  const store = useSelectRootContext();
  const itemRoot = store.useState('itemRoot');
  const disabled = () => itemRoot().disabled || (componentProps.disabled ?? false);
  const highlighted = store.useState('isActive', listItem.index);
  const activeWhileOpen = store.useState('isActiveWhileOpen', listItem.index);
  const selected = store.useState('isSelected', itemValue);
  const selectedByFocus = store.useState('isSelectedByFocus', listItem.index);

  const index = listItem.index;

  const itemRef = createRef<HTMLDivElement>();

  createRenderEffect(
    () => ({ index: index(), itemValue: itemValue(), attached: attached() }),
    (current) => {
      if (!current.attached) {
        return undefined;
      }
      const unregister = store.registerItemValue(current.index, current.itemValue);
      // Filtering can move this item into the highlighted index.
      if (current.index === store.state.activeIndex) {
        store.context.syncHighlight();
      }

      return unregister;
    },
  );

  createRenderEffect(
    () => ({
      index: index(),
      multiple: itemRoot().multiple,
      isItemEqualToValue: itemRoot().isItemEqualToValue,
      itemValue: itemValue(),
      attached: attached(),
    }),
    (current) => {
      if (!current.attached) {
        return;
      }
      const selectedValue = store.state.selectedValue;

      const currentIndex = store.state.selectedIndex;
      let nextIndex = currentIndex;
      let claims: boolean;
      if (current.multiple && Array.isArray(selectedValue)) {
        // The claiming item also owns the text ref that aligns the popup.
        nextIndex = resolveSelectedIndex(
          current.index,
          current.itemValue,
          store.context.valuesRef.current,
          selectedValue,
          current.isItemEqualToValue,
          currentIndex,
        );
        claims = nextIndex === current.index;
        if (current.index === currentIndex && !claims) {
          store.context.selectedItemTextRef.current = null;
        }
      } else {
        claims =
          selectedValue !== undefined &&
          compareItemEquality(current.itemValue, selectedValue, current.isItemEqualToValue);
        if (claims) {
          nextIndex = current.index;
        } else if (currentIndex === current.index) {
          // An index-keyed option can keep its DOM node while its value changes.
          nextIndex = null;
          if (store.context.selectedItemTextRef.current === textRef.current) {
            store.context.selectedItemTextRef.current = null;
          }
        }
      }
      store.set('selectedIndex', nextIndex);

      // Make sure SelectPopup can measure the selected item on first open.
      // SelectItemText can still update this ref later when focus moves.
      if (claims && textRef.current) {
        store.context.selectedItemTextRef.current = textRef.current;
      }
    },
  );

  const pointerTypeRef = { current: 'mouse' as 'mouse' | 'touch' | 'pen' };
  const allowMouseSelectionRef = { current: false };

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return disabled();
    },
    focusableWhenDisabled: true,
    get native() {
      return resolveNativeButton(componentProps, false);
    },
    composite: true,
  });

  const state: SelectItemState = {
    get disabled() {
      return disabled();
    },
    get selected() {
      return selected();
    },
    get highlighted() {
      return highlighted();
    },
  };

  function commitSelection(event: MouseEvent | KeyboardEvent | PointerEvent) {
    const root = untrack(itemRoot);
    // A forced-open select (`open`/`defaultOpen`) can still receive item activations even
    // when the root is disabled or read-only, so guard the commit here too.
    if (root.disabled || root.readOnly) {
      return;
    }

    const selectedValue = store.state.selectedValue;
    if (root.multiple) {
      const currentValue = Array.isArray(selectedValue) ? selectedValue : [];
      const nextValue = untrack(selected)
        ? removeItem(currentValue, untrack(itemValue), root.isItemEqualToValue)
        : [...currentValue, untrack(itemValue)];
      store.context.setValue(nextValue, createChangeEventDetails(REASONS.itemPress, event), {
        value: untrack(itemValue),
      });
    } else {
      store.context.setValue(
        untrack(itemValue),
        createChangeEventDetails(REASONS.itemPress, event),
      );
      store.setOpen(false, createChangeEventDetails(REASONS.itemPress, event));
    }
  }

  function resetDragMovement() {
    store.context.selectionRef.current.dragY = 0;
  }

  const defaultProps: HTMLProps = {
    role: 'option',
    get 'aria-selected'() {
      return selected() ? 'true' : 'false';
    },
    get tabindex() {
      return activeWhileOpen() ? 0 : -1;
    },
    onKeyDown(event: KeyboardEvent) {
      store.set('activeIndex', untrack(index));

      if (event.key === ' ' && store.context.typingRef.current) {
        // `useButton` skips Space activation for `role="option"` items when the keydown
        // is `defaultPrevented`, keeping typeahead spaces from committing a selection.
        event.preventDefault();
      }
    },
    onClick(event: MouseEvent) {
      const isMouseClick = pointerTypeRef.current !== 'touch';
      const clickPointerType = (event as PointerEvent).pointerType;
      const isVirtualMouseClick =
        isMouseClick &&
        isVirtualClick(event) &&
        // Generic no-pointer `detail === 0` clicks stay tied to highlight state. Virtual
        // clicks that carry browser pointer data, including an empty string from assistive
        // technology, can activate unhighlighted items.
        (clickPointerType !== undefined || untrack(highlighted));
      // With alignItemWithTrigger, opening can place an item under the cursor. Real mouse
      // clicks must start on the item, while virtual clicks represent explicit keyboard or
      // assistive technology activation. A filterable popup never covers the trigger, and a
      // screen reader cursor (Safari VoiceOver) presses options without highlighting them.
      const isInvalidMouseClick =
        !store.context.filterable &&
        isMouseClick &&
        !isVirtualMouseClick &&
        !allowMouseSelectionRef.current;

      allowMouseSelectionRef.current = false;

      if (untrack(disabled) || isInvalidMouseClick) {
        return;
      }

      commitSelection(event);
    },
    onPointerEnter(event: PointerEvent) {
      pointerTypeRef.current = event.pointerType as 'mouse' | 'touch' | 'pen';
    },
    onPointerMove(event: PointerEvent) {
      if (event.pointerType === 'mouse' && event.buttons === 1) {
        const selection = store.context.selectionRef.current;
        selection.dragY += event.movementY;

        if (selection.dragY ** 2 >= 64) {
          selection.allowUnselectedMouseUp = true;
        }
      }
    },
    onPointerDown(event: PointerEvent) {
      pointerTypeRef.current = event.pointerType as 'mouse' | 'touch' | 'pen';
      allowMouseSelectionRef.current = true;
      resetDragMovement();
    },
    onMouseUp(event: MouseEvent) {
      resetDragMovement();

      if (untrack(disabled) || pointerTypeRef.current === 'touch') {
        return;
      }

      // Regular clicks are committed by the click event.
      if (allowMouseSelectionRef.current) {
        return;
      }

      const disallowSelectedMouseUp =
        !store.context.selectionRef.current.allowSelectedMouseUp && untrack(selected);
      const disallowUnselectedMouseUp =
        !store.context.selectionRef.current.allowUnselectedMouseUp && !untrack(selected);

      if (disallowSelectedMouseUp || disallowUnselectedMouseUp) {
        return;
      }

      allowMouseSelectionRef.current = true;
      // Drag selection has no mousedown on the item. Focus it before the synthetic click so
      // arrow-key navigation continues from the selected item.
      if (!store.context.filterable) {
        itemRef.current?.focus({ preventScroll: true });
      }
      // `detail: 1` and `pointerType: 'mouse'` mark this as a mouse-gesture click, so the
      // close isn't treated as a keyboard activation.
      if (itemRef.current) {
        dispatchClickWithModifiers(itemRef.current, event, { detail: 1, pointerType: 'mouse' });
      }
      allowMouseSelectionRef.current = false;
    },
  };

  const contextValue: SelectItemContext = {
    selected,
    index,
    textRef,
    selectedByFocus,
  };

  return (
    <SelectItemContext value={contextValue}>
      <>
        {useRenderElement('div', componentProps, {
          ref: [buttonRef, listItem.ref, itemRef],
          state,
          props: [
            (merged) => mergeProps(merged, itemRoot().props),
            defaultProps,
            (merged) => mergeProps(merged, componentProps.filterProps ?? EMPTY_OBJECT),
            elementProps,
            getButtonProps,
          ],
        })}
      </>
    </SelectItemContext>
  );
}

/**
 * An individual option in the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectItem(props: SelectItem.Props): JSX.Element {
  const Item = useSelectFilterImpl()?.Item ?? SelectItemPlain;
  return <Item {...props} />;
}

export interface SelectItemState {
  /**
   * Whether the item should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the item is selected.
   */
  selected: boolean;
  /**
   * Whether the item is highlighted.
   */
  highlighted: boolean;
}

export interface SelectItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', SelectItemState>, 'id'> {
  children?: JSX.Element | undefined;
  /**
   * A unique value that identifies this select item.
   * @default null
   */
  value?: any;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Overrides the text used for keyboard text navigation and filtering inside `Select.FilterProvider`.
   *
   * Defaults to the item text content if not provided.
   */
  label?: string | undefined;
}

export namespace SelectItem {
  export type State = SelectItemState;
  export type Props = SelectItemProps;
}
