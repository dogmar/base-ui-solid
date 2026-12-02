import { createRenderEffect, createSignal, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useControlled } from '../../solid-utils/useControlled';
import { FilterDropdownRoot } from '../../filter-dropdown/root/FilterDropdownRoot';
import { useKeyboardOpenReset } from '../../filter-dropdown/root/useKeyboardOpenReset';
import { useFilterDropdownCloseQuery } from '../../filter-dropdown/root/useFilterDropdownCloseQuery';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { findItemIndex } from '../../internals/itemEquality';
import { useSelectRootContext } from '../root/SelectRootContext';
import type { SelectFilterProvider } from '../filter-provider/SelectFilterProvider';
import type { SelectFilterProviderOptions } from '../filter-provider/SelectFilterProviderOptions';
import { SelectFilterImplContext, SelectFilterNavigationContext } from './SelectFilterContext';
import { SELECT_FILTER_IMPL } from './SelectFilterImpl';

export interface SelectFilterDropdownProps extends SelectFilterProviderOptions {
  children?: JSX.Element | undefined;
}

/**
 * Reads the select store, which is only available below the select root, and hands the filter
 * engine the list the select navigates and the command that moves its highlight. The query is
 * owned here; the select root keeps sole ownership of the open state and the selection.
 */
export function SelectFilterDropdown(props: SelectFilterDropdownProps): JSX.Element {
  const store = useSelectRootContext();

  const open = store.useState('open');
  const mounted = store.useState('mounted');
  const disabled = store.useState('disabled');
  const keyboardOpen = store.useState('keyboardOpen');
  const id = store.useState('id');
  const triggerElement = store.useState('triggerElement');

  const [value, setValue] = useControlled<string>({
    controlled: () => props.value,
    default: untrack(() => props.defaultValue) ?? '',
    name: 'SelectFilterProvider',
    state: 'value',
  });

  // Navigation starts from the selected option until the query changes during this open. It
  // stays off through the exit, so closing doesn't highlight the selected option.
  const [queryChanged, setQueryChanged] = createSignal(false, { ownedWrite: true });
  let previousOpen = untrack(open);
  createRenderEffect(open, (isOpen) => {
    if (isOpen !== previousOpen) {
      previousOpen = isOpen;
      if (isOpen) {
        setQueryChanged(false);
      }
    }
  });

  // The value a multiple select toggled while filtering, to highlight once the query clears.
  let toggledItem: { value: unknown } | null = null;
  const virtualPressRef = { current: false };

  const handleValueChange = (
    nextValue: string,
    eventDetails: SelectFilterProvider.ChangeEventDetails,
  ) => {
    untrack(() => props.onValueChange)?.(nextValue, eventDetails);
    if (eventDetails.isCanceled) {
      return;
    }
    setValue(nextValue);
    // A reopen during the exit settles the pending close reset, which is no query change.
    if (eventDetails.reason !== REASONS.popupClose) {
      setQueryChanged(true);
    }
  };

  // Like a combobox with its input in the popup, a multiple select clears the query when an item
  // is pressed.
  store.useContextCallback('onItemToggle', () => (itemValue, eventDetails) => {
    if (untrack(value).trim() === '') {
      return;
    }
    toggledItem = { value: itemValue };
    const clearDetails = createChangeEventDetails(
      REASONS.inputClear,
      eventDetails.event,
      undefined,
      { isItemPress: true },
    );
    handleValueChange('', clearDetails);
    // An ignored controlled clear does not invalidate `query`, so its effect cannot consume
    // this item. Drop the pending restoration after the current update has settled.
    const pendingItem = toggledItem;
    queueMicrotask(() => {
      if (toggledItem === pendingItem) {
        toggledItem = null;
      }
    });
    if (clearDetails.isCanceled) {
      toggledItem = null;
    }
  });

  const query = useFilterDropdownCloseQuery({
    get open() {
      return open();
    },
    get mounted() {
      return mounted();
    },
    get value() {
      return value();
    },
    onValueChange: handleValueChange,
  });

  store.useSyncedValue('navigateFromSelected', () => value() === '' && !queryChanged());

  useKeyboardOpenReset(store, open, keyboardOpen);

  const getActiveIndex = () => store.state.activeIndex;
  const setActiveIndex = (index: number | null) => {
    store.set('activeIndex', index);
  };

  // An item a multiple select toggled while filtering stays highlighted once the query clears.
  // The press commits with the clear, so a controlled query that ignores it drops the item.
  createRenderEffect(query, (currentQuery) => {
    const toggled = toggledItem;
    toggledItem = null;
    if (toggled === null || currentQuery !== '') {
      return;
    }
    // The options that the clear mounts publish their indexes in follow-up passes, each of which
    // resets the positional highlight, so restore it once that cascade has finished.
    queueMicrotask(() => {
      if (!store.state.open) {
        return;
      }
      const index = findItemIndex(
        store.context.valuesRef.current,
        toggled.value,
        store.state.isItemEqualToValue,
      );
      if (index !== -1) {
        store.set('activeIndex', index);
      }
    });
  });

  // Read by every option, so it holds nothing that changes with the highlight.
  const navigationContext: SelectFilterNavigationContext = { virtualPressRef };

  // Trust the rendered element's id once it exists: an explicitly empty id must not fall back to a
  // registered id that no element carries.
  const triggerId = () => {
    const element = triggerElement();
    return element ? element.id || null : id();
  };

  return (
    <SelectFilterImplContext value={SELECT_FILTER_IMPL}>
      <SelectFilterNavigationContext value={navigationContext}>
        <FilterDropdownRoot
          open={open()}
          openedByKeyboard={keyboardOpen()}
          disabled={disabled()}
          value={value()}
          // A query kept while fully closed would leave only its matches registered for the
          // trigger's typeahead.
          query={mounted() ? query() : ''}
          onValueChange={handleValueChange}
          filter={props.filter}
          autoHighlight={props.autoHighlight ?? false}
          locale={props.locale}
          triggerId={triggerId()}
          listRef={store.context.listRef}
          getActiveIndex={getActiveIndex}
          setActiveIndex={setActiveIndex}
        >
          {props.children}
        </FilterDropdownRoot>
      </SelectFilterNavigationContext>
    </SelectFilterImplContext>
  );
}
