import { createSignal, omit, onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { ownerDocument } from '../../base-utils/owner';
import { activeElement, contains, getTarget } from '../../base-utils/shadowDom';
import { FilterDropdownList } from '../../filter-dropdown/list/FilterDropdownList';
import {
  useFilterDropdownItemContext,
  useFilterDropdownRootContext,
  useFilterDropdownValueContext,
} from '../../filter-dropdown/root/FilterDropdownRootContext';
import { refocusOwner } from '../../filter-dropdown/utils/refocusOwner';
import { useCompositeListContext } from '../../internals/composite/list/CompositeListContext';
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext';
import { resolveAriaLabelledBy } from '../../utils/resolveAriaLabelledBy';
import { resolvePopupLabel } from '../../internals/resolvePopupLabel';
import { styleDisableScrollbar } from '../../utils/styles';
import { dispatchClickWithModifiers } from '../../utils/dispatchClickWithModifiers';
import type { HTMLProps } from '../../internals/types';
import { applyRef } from '../../solid-utils/refs';
import type { RefInput } from '../../solid-utils/refs';
import { useSelectRootContext } from '../root/SelectRootContext';
import type { SelectListProps } from '../list/SelectList';
import { useSelectFilterKeyDown } from './useSelectFilterKeyDown';

/**
 * The option list of a filterable select: a listbox inside the popup dialog that holds the
 * input. Keys that land on an option are handed back to the input. A screen reader can focus the
 * list itself, which then navigates in place.
 */
export function SelectFilterList(componentProps: SelectListProps): JSX.Element {
  const store = useSelectRootContext();
  const { labelId: fieldLabelId } = useLabelableContext();
  const { onItemsChange, focusOwnerRef } = useFilterDropdownRootContext();
  const { listRef } = useFilterDropdownItemContext();
  const { subscribeMapChange } = useCompositeListContext();

  const id = store.useState('id');
  const labelId = store.useState('labelId');
  const multiple = store.useState('multiple');
  const readOnly = store.useState('readOnly');
  const hasScrollArrows = store.useState('hasScrollArrows');
  const openMethod = store.useState('openMethod');
  const setListElement = store.useStateSetter('listElement');
  const highlightedItemId = store.useState('highlightedItemId');

  const [listFocused, setListFocused] = createSignal(false, { ownedWrite: true });

  const value = useFilterDropdownValueContext();
  const handleInputKeyDown = useSelectFilterKeyDown(() => value() !== '');

  function handleKeyDown(event: KeyboardEvent) {
    const owner = focusOwnerRef.current;
    const currentTarget = event.currentTarget as HTMLElement;
    if (
      owner == null ||
      activeElement(ownerDocument(owner)) === owner ||
      !contains(currentTarget, getTarget(event) as Element) ||
      // An option that already acted on the key keeps it.
      event.defaultPrevented
    ) {
      return;
    }

    // Safari VoiceOver focuses the list as its cursor moves onto it, and only reads the options
    // through the focused list's `aria-activedescendant`. Navigate in place there, like a
    // standalone listbox, until the highlight steps back out to the input.
    if (getTarget(event) === currentTarget) {
      const { key } = event;
      if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Home' || key === 'End') {
        event.stopPropagation();
        (store.state.inputProps.onKeyDown as ((event: KeyboardEvent) => void) | undefined)?.(event);
        if (store.state.activeIndex === null) {
          refocusOwner(owner);
        }
        return;
      }
      const activeItem = store.state.highlightedItem;
      if ((key === 'Enter' || key === ' ') && activeItem) {
        event.preventDefault();
        dispatchClickWithModifiers(activeItem, event);
        return;
      }
    }

    // Real focus can land inside the list while the input still owns the keyboard: a scrollbar
    // press focuses the list itself, and a screen reader following `aria-activedescendant`
    // focuses the highlighted option. Hand focus back and route the key as the input would; a
    // typing key's default action follows the moved focus into the input.
    refocusOwner(owner);
    handleInputKeyDown(event);
  }

  // `null` distinguishes the initial registration from a list emptied by filtering.
  let previousItems: readonly (HTMLElement | null)[] | null = null;

  const handleItemMapChange = () => {
    const items = [...listRef.current];
    const previous = previousItems;
    const changed =
      previous === null ||
      previous.length !== items.length ||
      items.some((item, index) => item !== previous[index]);
    if (!changed) {
      return;
    }
    previousItems = items;

    if (previous !== null) {
      // A positional highlight must not silently move to another option when live items are
      // inserted, removed, or reordered.
      onItemsChange(previous);
      // The list's scroll range changed with its content.
      const listElement = store.state.listElement;
      if (listElement) {
        store.context.handleScrollArrowVisibility(listElement);
      }
    }
    store.context.syncHighlight();
  };

  void onCleanup(subscribeMapChange(handleItemMapChange));

  const internalProps: HTMLProps = {
    role: 'listbox',
    get 'aria-multiselectable'() {
      return multiple() ? 'true' : undefined;
    },
    get 'aria-readonly'() {
      return readOnly() ? 'true' : undefined;
    },
    get 'aria-labelledby'() {
      return resolvePopupLabel(
        componentProps,
        null,
        resolveAriaLabelledBy(fieldLabelId(), labelId()) ?? null,
      );
    },
    get 'aria-activedescendant'() {
      return listFocused() ? highlightedItemId() : undefined;
    },
    onKeyDown: handleKeyDown,
    onFocus(event: FocusEvent) {
      if (getTarget(event) === event.currentTarget) {
        setListFocused(true);
      }
    },
    onBlur(event: FocusEvent) {
      if (getTarget(event) === event.currentTarget) {
        setListFocused(false);
      }
    },
    onScroll(event: Event) {
      store.context.scrollHandlerRef.current?.(event.currentTarget as HTMLDivElement);
    },
    get class() {
      return hasScrollArrows() && openMethod() !== 'touch'
        ? styleDisableScrollbar.className
        : undefined;
    },
  };

  const ref = (element: HTMLDivElement | null) => {
    applyRef(componentProps.ref as RefInput<HTMLDivElement> | undefined, element);
    setListElement(element);
  };

  const listId = () => {
    const currentId = id();
    return currentId === undefined ? undefined : `${currentId}-list`;
  };

  return (
    <FilterDropdownList
      // The list's id is resolved with the rendered element's, which the input's
      // `aria-controls` follows.
      id={listId()}
      {...(omit(componentProps, 'ref') as FilterDropdownList.Props)}
      internalProps={internalProps}
      ref={ref}
    />
  );
}
