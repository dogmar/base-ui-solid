import { createEffect, createMemo, createRenderEffect, flush, omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import {
  useComboboxRootContext,
  useComboboxHasItemsContext,
  useComboboxDerivedItemsContext,
} from '../root/ComboboxRootContext';
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem';
import type { BaseUIComponentProps, HTMLProps, NonNativeButtonProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { ComboboxItemContext } from './ComboboxItemContext';
import { useButton } from '../../internals/use-button';
import { useComboboxRowContext } from '../row/ComboboxRowContext';
import {
  compareItemEquality,
  findItemIndex,
  resolveSelectedIndex,
} from '../../internals/itemEquality';
import { mergeProps } from '../../merge-props';
import { createRef } from '../../solid-utils/refs';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxItem(componentProps: ComboboxItem.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'value',
    'index',
    'disabled',
    'nativeButton',
    'ref',
  );

  const itemValue = () => componentProps.value ?? null;

  const textRef = createRef<HTMLElement>();
  const listItem = useCompositeListItem({
    guess: true,
    get index() {
      return componentProps.index;
    },
    textRef,
  });

  const store = useComboboxRootContext();
  const isRow = useComboboxRowContext();
  const hasItems = useComboboxHasItemsContext();
  const derivedItems = useComboboxDerivedItemsContext();

  const itemRoot = store.useState('itemRoot');
  const selectionMode = () => itemRoot().selectionMode;
  const rootDisabled = () => itemRoot().disabled;
  const readOnly = () => itemRoot().readOnly;
  const isItemEqualToValue = () => itemRoot().isItemEqualToValue;
  const virtualized = store.useState('virtualized');

  const disabled = () => rootDisabled() || (componentProps.disabled ?? false);
  const selectable = () => selectionMode() !== 'none';

  /**
   * Resolves the index from the filtered items for the virtualized fallback (no `index` prop).
   * The derived-items subscription is only tracked while `virtualized` is enabled, keeping
   * non-virtualized items off that per-keystroke dependency.
   */
  const indexFromFilter = createMemo<number | undefined>(() => {
    if (!virtualized() || componentProps.index != null) {
      return undefined;
    }
    return findItemIndex(
      derivedItems.flatFilteredValues(),
      componentProps.value ?? null,
      isItemEqualToValue(),
    );
  });

  const index = () => componentProps.index ?? indexFromFilter() ?? listItem.index();
  const hasRegistered = () => index() !== -1;

  const rootId = () => itemRoot().id;
  const highlighted = store.useState('isActive', index);
  const matchesSelectedValue = store.useState('isSelected', itemValue);
  const itemProps = () => itemRoot().props;

  const itemRef = createRef<HTMLDivElement>();

  const id = () => (rootId() != null && hasRegistered() ? `${rootId()}-${index()}` : undefined);
  const selected = () => matchesSelectedValue() && selectable();

  // Registered after mount (post-render) so `itemRef` is populated, matching the React
  // layout-effect timing relative to DOM availability.
  createEffect(
    () => ({
      shouldRun: hasRegistered() && (virtualized() || componentProps.index != null),
      index: index(),
    }),
    (current) => {
      if (!current.shouldRun) {
        return undefined;
      }

      const list = store.context.listRef.current;
      list[current.index] = itemRef.current;

      return () => {
        delete list[current.index];
      };
    },
  );

  createRenderEffect(
    () => ({
      hasRegistered: hasRegistered(),
      hasItems: hasItems(),
      index: index(),
      itemValue: itemValue(),
    }),
    (current) => {
      if (!current.hasRegistered || current.hasItems) {
        return undefined;
      }

      const visibleValues = store.context.valuesRef.current;
      visibleValues[current.index] = current.itemValue;

      return () => {
        delete visibleValues[current.index];
      };
    },
  );

  createRenderEffect(
    () => ({
      hasRegistered: hasRegistered(),
      hasItems: hasItems(),
      index: index(),
      itemValue: itemValue(),
      isItemEqualToValue: isItemEqualToValue(),
    }),
    (current) => {
      if (!current.hasRegistered || current.hasItems) {
        return;
      }

      // Runs while closed as well (the list can stay mounted via `keepMounted` or a
      // force-mount) so the index tracks the item's composite position, keeping features
      // like closed-trigger typeahead in sync when the rendered order changes.
      const selectedValue = store.state.selectedValue;

      let nextIndex = store.state.selectedIndex;
      if (store.state.selectionMode === 'multiple' && Array.isArray(selectedValue)) {
        nextIndex = resolveSelectedIndex(
          current.index,
          current.itemValue,
          store.context.valuesRef.current,
          selectedValue,
          current.isItemEqualToValue,
          nextIndex,
        );
      } else if (
        compareItemEquality(current.itemValue, selectedValue, current.isItemEqualToValue)
      ) {
        nextIndex = current.index;
      }
      store.set('selectedIndex', nextIndex);
    },
  );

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

  const state: ComboboxItemState = {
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

  function commitSelection(nativeEvent: MouseEvent) {
    function selectItem() {
      store.context.handleSelection(nativeEvent, untrack(itemValue));
    }

    if (store.state.submitOnItemClick) {
      selectItem();
      flush();
      store.context.requestSubmit();
    } else {
      selectItem();
    }
  }

  // The compat `mouseup` only fires for the primary pointer, so a non-primary
  // touch must not overwrite the shared ref — a mismatch would make the primary
  // pointer's release read as a drag-select and commit a second time after `click`.
  const pointerDownCaptureRef = (el: HTMLElement | null) => {
    el?.addEventListener(
      'pointerdown',
      (event: PointerEvent) => {
        if (event.isPrimary) {
          store.context.pointerDownItemRef.current = event.currentTarget as Element;
        }
        event.preventDefault();
      },
      true,
    );
  };

  const defaultProps: HTMLProps = {
    get id() {
      return id();
    },
    get role() {
      return isRow ? 'gridcell' : 'option';
    },
    get 'aria-selected'() {
      if (!selectable()) {
        return undefined;
      }
      return selected() ? 'true' : 'false';
    },
    // Focusable items steal focus from the input upon mouseup.
    // Warn if the user renders a natively focusable element like `<button>`,
    // as it should be a `<div>` instead.
    tabindex: undefined,
    onMouseDown(event: MouseEvent) {
      // iOS Safari can emit a synthetic mousedown for touch taps without a preceding
      // pointerdown. Prevent default here too so tapping an item does not blur the input.
      event.preventDefault();
    },
    onClick(event: MouseEvent) {
      if (untrack(disabled) || untrack(readOnly)) {
        return;
      }

      commitSelection(event);
    },
    onMouseUp(event: MouseEvent) {
      const pointerStartedOnItem = store.context.pointerDownItemRef.current === event.currentTarget;
      store.context.pointerDownItemRef.current = null;

      if (
        untrack(disabled) ||
        untrack(readOnly) ||
        event.button !== 0 ||
        pointerStartedOnItem ||
        !untrack(highlighted)
      ) {
        return;
      }

      commitSelection(event);
    },
  };

  const contextValue: ComboboxItemContext = {
    selected,
    textRef,
  };

  return (
    <ComboboxItemContext value={contextValue}>
      <>
        {useRenderElement('div', componentProps, {
          ref: [buttonRef, listItem.ref, itemRef, pointerDownCaptureRef],
          state,
          props: [
            (merged) => mergeProps(merged, itemProps()),
            defaultProps,
            elementProps,
            getButtonProps,
          ],
        })}
      </>
    </ComboboxItemContext>
  );
}

export interface ComboboxItemState {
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

export interface ComboboxItemProps
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'div', ComboboxItemState>, 'id'> {
  children?: JSX.Element | undefined;
  /**
   * An optional click handler for the item when selected.
   * It fires when clicking the item with the pointer, as well as when pressing `Enter` with the keyboard if the item is highlighted when the `Input` or `List` element has focus.
   */
  onClick?: BaseUIComponentProps<'div', ComboboxItemState>['onClick'] | undefined;
  /**
   * The index of the item in the list. Improves performance when specified by avoiding the need to calculate the index automatically from the DOM.
   */
  index?: number | undefined;
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
}

export namespace ComboboxItem {
  export type State = ComboboxItemState;
  export type Props = ComboboxItemProps;
}
