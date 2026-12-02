import { createMemo, createRenderEffect, untrack, Show, For } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { isElementDisabled } from '../../base-utils/isElementDisabled';
import { EMPTY_ARRAY, EMPTY_OBJECT } from '../../base-utils/empty';
import type { InteractionType } from '../../base-utils/useEnhancedClickHandler';
import { useClick } from '../../utils/popups/interactions/useClick';
import { useDismiss } from '../../utils/popups/interactions/useDismiss';
import { useListNavigation } from '../../utils/popups/interactions/useListNavigation';
import { useTypeahead } from '../../utils/popups/interactions/useTypeahead';
import { SelectRootContext, SelectSelectionContext } from './SelectRootContext';
import type { SelectSelectionContextValue } from './SelectRootContext';
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext';
import { useRegisterFieldControl } from '../../internals/field-register-control/useRegisterFieldControl';
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId';
import { SelectStore, selectors } from '../store';
import {
  createChangeEventDetails,
  createGenericEventDetails,
} from '../../internals/createBaseUIEventDetails';
import type {
  BaseUIChangeEventDetails,
  BaseUIHighlightEventDetails,
} from '../../internals/createBaseUIEventDetails';
import { getHighlightReason } from '../../utils/getHighlightReason';
import { REASONS } from '../../internals/reasons';
import { FOCUSABLE_POPUP_PROPS } from '../../utils/popups/popupStoreUtils';
import { useFormContext } from '../../internals/form-context/FormContext';
import { stringifyAsLabel, stringifyAsValue } from '../../internals/resolveValueLabel';
import type { Group } from '../../internals/resolveValueLabel';
import {
  compareItemEquality,
  defaultItemEquality,
  findSelectionIndex,
  isSelectedValueDirty,
} from '../../internals/itemEquality';
import { useValueChanged } from '../../internals/useValueChanged';
import { useOpenInteractionType } from '../../utils/popups/interactions/useOpenInteractionType';
import { getMaxScrollOffset, normalizeScrollOffset } from '../../utils/scrollEdges';
import { mergeProps } from '../../merge-props';
import { NOOP } from '../../internals/noop';
import { getHiddenInputType } from '../../internals/getHiddenInputType';
import { useSingleAnchorPopupRoot } from '../../utils/popups/popupRoot';
import { createInitialPopupStoreState, createPopupStoreContext } from '../../utils/popups/store';
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid';
import { useControlled } from '../../solid-utils/useControlled';
import { applyRef, createRef } from '../../solid-utils/refs';
import type { RefInput, RefObject } from '../../solid-utils/refs';
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '../../solid-utils/visuallyHidden';
import { useSelectFilterProviderContext } from '../filter-provider/SelectFilterProviderContext';
import type { HTMLProps } from '../../internals/types';

/** Set by the filter root, which keeps real focus on its input inside the popup. */
interface SelectRootInternalProps<
  Value,
  Multiple extends boolean | undefined,
> extends SelectRoot.Props<Value, Multiple> {
  /**
   * Whether the select is wrapped in `Select.FilterProvider`. Real focus stays on `Select.Input`
   * while the list is navigated with `aria-activedescendant`.
   */
  filterable?: boolean | undefined;
  allowEscape?: boolean | undefined;
  resetOnPointerLeave?: boolean | undefined;
}

export function SelectRootInternal<Value, Multiple extends boolean | undefined = false>(
  props: SelectRootInternalProps<Value, Multiple>,
): JSX.Element {
  const multiple = () => (props.multiple ?? false) as boolean;
  const readOnly = () => props.readOnly ?? false;
  const required = () => props.required ?? false;
  const modal = () => props.modal ?? true;
  const highlightItemOnHover = () => props.highlightItemOnHover ?? true;
  const isItemEqualToValue = () => props.isItemEqualToValue ?? defaultItemEquality;
  // Fixed for the store's lifetime.
  const filterable = untrack(() => props.filterable) ?? false;

  const { clearErrors } = useFormContext();
  const {
    setDirty,
    setTouched,
    setFocused,
    validityData,
    setFilled,
    name: fieldName,
    disabled: fieldDisabled,
    validation,
    validationMode,
    setValidityData,
  } = useFieldRootContext();

  const generatedId = useLabelableId({
    get id() {
      return props.id;
    },
  });

  const disabled = () => (fieldDisabled() ?? false) || (props.disabled ?? false);
  const name = () => fieldName() ?? props.name;

  const [value, setValueUnwrapped] = useControlled<any>({
    controlled: () => props.value,
    default: untrack(() =>
      multiple() ? (props.defaultValue ?? EMPTY_ARRAY) : (props.defaultValue ?? null),
    ),
    name: 'Select',
    state: 'value',
  });

  const listRef = { current: [] as Array<HTMLElement | null> };
  const labelsRef = { current: [] as Array<string | null> };
  const popupRef = createRef<HTMLDivElement>();
  const scrollHandlerRef = createRef<(el: HTMLDivElement) => void>();
  const scrollArrowsMountedCountRef = { current: 0 };
  const valueRef = createRef<HTMLSpanElement>();
  const valuesRef = { current: [] as Array<any> };
  const valueOwners = new Map<number, () => void>();
  function registerItemValue(index: number, value: unknown) {
    valuesRef.current[index] = value;
    // Cleanup may run after a new registration, including another with the same value.
    function unregister() {
      if (valueOwners.get(index) === unregister) {
        delete valuesRef.current[index];
        valueOwners.delete(index);
      }
    }
    valueOwners.set(index, unregister);
    return unregister;
  }
  const typingRef = { current: false };
  const firstItemTextRef = createRef<HTMLElement>();
  const selectedItemTextRef = createRef<HTMLElement>();
  const selectionRef = {
    current: {
      allowSelectedMouseUp: false,
      allowUnselectedMouseUp: false,
      dragY: 0,
    },
  };
  const alignItemWithTriggerActiveRef = { current: false };
  const initialValueRef = { current: untrack(value) };

  // Calls `onOpenChange` for every open change that isn't ignored, then applies the select's own
  // handling of an accepted change before the store commits it.
  const handleOpenChange = (nextOpen: boolean, eventDetails: SelectRoot.OpenChangeEventDetails) => {
    props.onOpenChange?.(nextOpen, eventDetails);

    if (eventDetails.isCanceled) {
      return;
    }

    if (
      !nextOpen &&
      (eventDetails.reason === REASONS.focusOut || eventDetails.reason === REASONS.outsidePress)
    ) {
      setTouched(true);
      setFocused(false);

      if (untrack(validationMode) === 'onBlur') {
        validation.commit(untrack(value));
      }
    }
  };

  const { store, open } = useSingleAnchorPopupRoot(
    {
      get open() {
        return props.open;
      },
      get defaultOpen() {
        return props.defaultOpen;
      },
      onOpenChange: handleOpenChange,
      get onOpenChangeComplete() {
        return props.onOpenChangeComplete;
      },
      get actionsRef() {
        return props.actionsRef;
      },
    },
    (initialState, defaultPopupId) =>
      new SelectStore(
        untrack(() => ({
          ...createInitialPopupStoreState(defaultPopupId),
          ...initialState,
          id: generatedId(),
          labelId: undefined,
          modal: modal(),
          selectionMode: (multiple() ? 'multiple' : 'single') as 'multiple' | 'single',
          disabled: disabled(),
          readOnly: readOnly(),
          required: required(),
          highlightItemOnHover: highlightItemOnHover(),
          itemToStringLabel: props.itemToStringLabel,
          itemToStringValue: props.itemToStringValue,
          isItemEqualToValue: isItemEqualToValue(),
          selectedValue: value(),
          items: props.items,
          forceMounted: false,
          openMethod: null,
          instantType: undefined,
          activeIndex: null,
          selectedIndex: null,
          itemRoot: {
            props: EMPTY_OBJECT as HTMLProps,
            multiple: multiple(),
            disabled: disabled(),
            readOnly: readOnly(),
            isItemEqualToValue: isItemEqualToValue(),
          },
          triggerElement: null,
          listElement: null,
          popupSide: null,
          scrollUpArrowVisible: false,
          scrollDownArrowVisible: false,
          hasScrollArrows: false,
          keyboardOpen: false,
          navigateFromSelected: false,
          inputProps: EMPTY_OBJECT as HTMLProps,
          highlightedItem: undefined,
        })),
        {
          ...createPopupStoreContext(),
          isItemEqualToValue: untrack(isItemEqualToValue),
          setValue: NOOP,
          onItemToggle: NOOP,
          handleScrollArrowVisibility: NOOP,
          syncHighlight: NOOP,
          listRef,
          popupRef,
          scrollHandlerRef,
          scrollArrowsMountedCountRef,
          valueRef,
          valuesRef,
          registerItemValue,
          labelsRef,
          typingRef,
          selectionRef,
          firstItemTextRef,
          selectedItemTextRef,
          alignItemWithTriggerActiveRef,
          initialValueRef,
          filterable,
        },
        selectors,
      ),
  );

  const { openMethod, triggerProps: interactionTypeProps } = useOpenInteractionType(open);

  const activeIndex = store.useState('activeIndex');
  const selectedIndex = store.useState('selectedIndex');
  const keyboardOpen = store.useState('keyboardOpen');
  const navigateFromSelected = store.useState('navigateFromSelected');
  const triggerElement = store.useState('triggerElement');
  const mounted = store.useState('mounted');

  // Mirrors the React `usePreviousValue(openMethod)` pairing: keep the last non-null
  // interaction type while the popup is transitioning out, and drop it on unmount.
  const renderedOpenMethod = createMemo<InteractionType | null>((prev) => {
    const method = openMethod();
    if (method !== null) {
      return method;
    }
    return mounted() ? (prev ?? null) : null;
  });

  const serializedValue = createMemo(() => {
    // In multiple mode the shared input is nameless; per-value entries are submitted via
    // `hiddenInputs`. Its value is therefore irrelevant, and passing the whole array to
    // `stringifyAsValue` would invoke a user `itemToStringValue` with an array it doesn't expect.
    if (multiple()) {
      return '';
    }
    return stringifyAsValue(value(), props.itemToStringValue);
  });

  const fieldStringValue = createMemo(() => {
    const currentValue = value();
    if (multiple() && Array.isArray(currentValue)) {
      return currentValue.map((current) => stringifyAsValue(current, props.itemToStringValue));
    }
    return stringifyAsValue(currentValue, props.itemToStringValue);
  });

  const controlRef: RefObject<HTMLElement> = {
    get current() {
      return triggerElement();
    },
    set current(_value) {
      // The trigger element is store-managed; ref writes are ignored.
    },
  };
  const getStringifiedValueForForm = () => untrack(fieldStringValue);

  useRegisterFieldControl(
    controlRef,
    generatedId,
    value,
    getStringifiedValueForForm,
    () => !disabled(),
    () => props.name,
  );

  // Mirror the `hasSelectedValue` store selector so the Field's filled state agrees with the
  // trigger/value placeholder semantics (a value serializing to `''` counts as empty).
  const hasSelectedValue = createMemo(() =>
    multiple()
      ? Array.isArray(value()) && value().length > 0
      : value() != null && serializedValue() !== '',
  );

  createRenderEffect(hasSelectedValue, (filled) => {
    setFilled(filled);
  });

  createRenderEffect(
    () => ({
      multiple: multiple(),
      open: open(),
      value: value(),
      isItemEqualToValue: isItemEqualToValue(),
    }),
    function syncSelectedIndex(current) {
      const nextIndex = findSelectionIndex(
        valuesRef.current,
        current.value,
        current.isItemEqualToValue,
        current.multiple,
      );

      if (nextIndex === null) {
        selectedItemTextRef.current = null;
      }

      if (current.open) {
        return;
      }

      store.set('selectedIndex', nextIndex);
    },
  );

  useValueChanged(value, () => {
    clearErrors(untrack(name));
    setDirty(
      isSelectedValueDirty(
        untrack(value),
        untrack(validityData).initialValue,
        untrack(isItemEqualToValue),
      ),
    );

    validation.change(untrack(value));
  });

  const setValue = (
    nextValue: any,
    eventDetails: SelectRoot.ChangeEventDetails,
    toggledItem?: { value: unknown },
  ) => {
    props.onValueChange?.(nextValue, eventDetails);

    if (eventDetails.isCanceled) {
      return;
    }

    setValueUnwrapped(() => nextValue);
    if (toggledItem) {
      store.context.onItemToggle(toggledItem.value, eventDetails);
    }
  };

  const handleScrollArrowVisibility = (scroller: HTMLElement) => {
    const maxScrollTop = getMaxScrollOffset(scroller.scrollHeight, scroller.clientHeight);
    const scrollTop = normalizeScrollOffset(scroller.scrollTop, maxScrollTop);
    const shouldShowUp = scrollTop > 0;
    const shouldShowDown = scrollTop < maxScrollTop;

    store.set('scrollUpArrowVisible', shouldShowUp);
    store.set('scrollDownArrowVisible', shouldShowDown);
  };

  // `readOnly` locks the value, not the interaction: the popup can be opened and browsed so the
  // user can see the available options and which one is selected. Committing a value is blocked
  // separately in `SelectItem` and in the hidden input's autofill handler.
  const click = useClick(store, {
    get enabled() {
      return !disabled();
    },
    event: 'mousedown',
  });

  const dismiss = useDismiss(store);

  // The navigation event behind the next highlight change, reported as its reason.
  const highlightEventRef = { current: undefined as Event | undefined };
  const reportedHighlightRef = {
    current: { index: null as number | null, value: undefined as any },
  };

  // Runs when `activeIndex` commits and when the items settle: filtering can move another item
  // into the highlighted index, so the value is compared too.
  function syncHighlight() {
    const index = store.state.activeIndex;
    const item = index === null ? undefined : listRef.current[index];
    // An item removed in this commit stays registered until the list flushes, and syncs again then.
    if (item?.isConnected === false) {
      return;
    }
    // A filterable select points its input's `aria-activedescendant` at the element.
    if (filterable) {
      store.set('highlightedItem', item ?? undefined);
    }
    const currentValue = index === null ? undefined : valuesRef.current[index];
    const reported = reportedHighlightRef.current;
    // A hole is an index whose item hasn't registered its value yet; it syncs once it does.
    if (
      (index !== null && currentValue === undefined) ||
      (index === reported.index &&
        compareItemEquality(currentValue, reported.value, untrack(isItemEqualToValue)))
    ) {
      return;
    }
    const event = highlightEventRef.current;
    highlightEventRef.current = undefined;
    reportedHighlightRef.current = { index, value: currentValue };
    const onItemHighlighted = untrack(() => props.onItemHighlighted);
    if (onItemHighlighted) {
      onItemHighlighted(
        currentValue,
        createGenericEventDetails(getHighlightReason(event), event, { index: index ?? -1 }),
      );
    }
  }

  createRenderEffect(
    () => activeIndex(),
    () => {
      store.context.syncHighlight();
    },
  );

  const navigationSelectedIndex = () =>
    filterable && !navigateFromSelected() ? null : selectedIndex();

  const listNavigation = useListNavigation(store, {
    get enabled() {
      return !disabled();
    },
    listRef,
    get activeIndex() {
      return activeIndex();
    },
    get selectedIndex() {
      return navigationSelectedIndex();
    },
    disabledIndices: EMPTY_ARRAY as ReadonlyArray<number>,
    virtual: filterable,
    // A filterable select keeps DOM focus on its input. Like an ordinary select, it opens on the
    // selected option; without one, keyboard opens highlight the first option, or the last with
    // ArrowUp. The input remains part of the arrow-key loop.
    get focusItemOnOpen() {
      return filterable ? keyboardOpen() || navigationSelectedIndex() !== null : undefined;
    },
    loopFocus: filterable,
    get allowEscape() {
      return props.allowEscape;
    },
    get resetOnPointerLeave() {
      return props.resetOnPointerLeave;
    },
    onNavigate(nextActiveIndex, event) {
      // Retain the highlight while transitioning out.
      if (nextActiveIndex === null && !untrack(open)) {
        return;
      }

      if (nextActiveIndex !== store.state.activeIndex) {
        highlightEventRef.current = event;
      }
      store.set('activeIndex', nextActiveIndex);
    },
    get focusItemOnHover() {
      return highlightItemOnHover();
    },
  });

  const typeahead = useTypeahead(store, {
    // Typeahead on an open popup only moves the highlight, so it remains available while
    // `readOnly`. The closed-trigger variant commits a value instead, so it doesn't. In an open
    // filterable select the input owns typing, so typeahead would race the filter query.
    get enabled() {
      return !disabled() && (open() ? !filterable : !readOnly() && !multiple());
    },
    listRef: labelsRef,
    get activeIndex() {
      return activeIndex();
    },
    get selectedIndex() {
      return selectedIndex();
    },
    // Skip disabled items while matching so typeahead advances to the next selectable item
    // (a click can never select a disabled item and native `<select>` skips them too). Resolve
    // the disabled state from the element via the attribute-only `isElementDisabled` so the
    // hidden, force-mounted items used for closed-trigger typeahead aren't dropped by the
    // `elementsRef`/visibility filter that `disabledIndices` deliberately sidesteps.
    disabledIndices: (index: number) => isElementDisabled(listRef.current[index]),
    onMatch(index, event) {
      if (untrack(open)) {
        if (index !== store.state.activeIndex) {
          highlightEventRef.current = event;
        }
        store.set('activeIndex', index);
      } else {
        setValue(valuesRef.current[index], createChangeEventDetails(REASONS.none));
      }
    },
    onTyping(typing) {
      typingRef.current = typing;
    },
  });

  // In a filterable select the input holds real focus, so it takes the navigation's
  // reference props (`aria-activedescendant` and the key handling) and the trigger keeps only
  // the props that open the popup.
  const openTriggerProps = createMemo(() => {
    if (!filterable) {
      return listNavigation.reference;
    }
    const trigger = listNavigation.trigger;
    if (!trigger) {
      return EMPTY_OBJECT as HTMLProps;
    }
    // Focusing the trigger while the popup is open must not seed the virtual highlight.
    const { onFocus, ...rest } = trigger;
    return rest;
  });

  const syncedInputProps = createMemo(() =>
    filterable
      ? ((listNavigation.reference ?? EMPTY_OBJECT) as HTMLProps)
      : (EMPTY_OBJECT as HTMLProps),
  );
  store.useSyncedValue('inputProps', syncedInputProps);

  // `Select.Trigger` applies the id itself from the store, so it's deliberately not merged here.
  const mergedTriggerProps = createMemo(() =>
    mergeProps(
      typeahead.reference,
      openTriggerProps(),
      dismiss.reference,
      click.reference,
      interactionTypeProps,
    ),
  );

  const popupProps = createMemo(() =>
    mergeProps(
      FOCUSABLE_POPUP_PROPS,
      // Keys typed in a filterable select's input bubble to the popup, including while it
      // animates out, when typeahead is enabled for the closed trigger.
      filterable ? (EMPTY_OBJECT as HTMLProps) : typeahead.floating,
      listNavigation.floating,
      dismiss.floating,
    ),
  );

  const itemProps = createMemo(
    () => (listNavigation.item as HTMLProps | undefined) ?? EMPTY_OBJECT,
  );
  const itemRoot = createMemo(() => ({
    props: itemProps(),
    multiple: multiple(),
    disabled: disabled(),
    readOnly: readOnly(),
    isItemEqualToValue: isItemEqualToValue(),
  }));

  store.useContextCallback('isItemEqualToValue', isItemEqualToValue);
  store.useContextCallback('setValue', () => setValue);
  store.useContextCallback('handleScrollArrowVisibility', () => handleScrollArrowVisibility);
  store.useContextCallback('syncHighlight', () => syncHighlight);

  // The prop bags must be in the store before the parts render. `useSyncedValues` writes in a
  // render effect, after all descendants have rendered.
  untrack(() => {
    store.update({
      popupProps: popupProps(),
      activeTriggerProps: mergedTriggerProps(),
      itemRoot: itemRoot(),
    });
  });

  store.useSyncedValues({
    get id() {
      return generatedId();
    },
    get modal() {
      return modal();
    },
    get selectionMode() {
      return (multiple() ? 'multiple' : 'single') as 'multiple' | 'single';
    },
    get disabled() {
      return disabled();
    },
    get readOnly() {
      return readOnly();
    },
    get required() {
      return required();
    },
    get highlightItemOnHover() {
      return highlightItemOnHover();
    },
    get selectedValue() {
      return value();
    },
    get popupProps() {
      return popupProps();
    },
    get activeTriggerProps() {
      return mergedTriggerProps();
    },
    get itemRoot() {
      return itemRoot();
    },
    get items() {
      return props.items;
    },
    get itemToStringLabel() {
      return props.itemToStringLabel;
    },
    get itemToStringValue() {
      return props.itemToStringValue;
    },
    get isItemEqualToValue() {
      return isItemEqualToValue();
    },
    get openMethod() {
      return renderedOpenMethod();
    },
  });

  const inputRef = (el: HTMLInputElement | null) => {
    applyRef(props.inputRef, el);
    applyRef(validation.inputRef, el);
  };

  const hiddenInputName = () => (multiple() ? undefined : name());

  const selection: SelectSelectionContextValue = {
    value,
    multiple,
  };

  const hiddenInputExtraProps = createMemo(() =>
    validation.getValidationProps(disabled(), {
      onFocus() {
        // Move focus to the trigger element when the hidden input is focused.
        store.state.triggerElement?.focus({
          // Supported in Chrome from 144 (January 2026)
          focusVisible: true,
        } as FocusOptions);
      },
      // Handle browser autofill.
      onChange(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        if (event.defaultPrevented || untrack(disabled) || untrack(readOnly)) {
          // Autofill has already written to the DOM. No state update will restore a rejected edit.
          input.value = untrack(serializedValue);
          return;
        }

        const nextValue = input.value;
        const details = createChangeEventDetails(REASONS.none, event);

        function handleChange() {
          if (untrack(multiple)) {
            // Browser autofill only writes a single scalar value.
            return;
          }

          // Preserve the original serialized matching, then fall back to rendered text,
          // which browsers can autofill for primitive values like
          // `value="US">United States`.
          const nextValueLower = nextValue.toLowerCase();
          const itemToStringValue = untrack(() => props.itemToStringValue);
          const itemToStringLabel = untrack(() => props.itemToStringLabel);
          let matchingIndex = valuesRef.current.findIndex(
            (candidate) =>
              stringifyAsValue(candidate, itemToStringValue).toLowerCase() === nextValueLower ||
              stringifyAsLabel(candidate, itemToStringLabel).toLowerCase() === nextValueLower,
          );

          if (matchingIndex === -1) {
            matchingIndex = valuesRef.current.findIndex((_, index) => {
              const renderedLabel = labelsRef.current[index];
              return renderedLabel != null && renderedLabel.toLowerCase() === nextValueLower;
            });
          }

          const matchingValue = valuesRef.current[matchingIndex];
          if (matchingValue != null) {
            // `setValue` may be canceled by `onValueChange`; rely on `useValueChanged` to
            // mark the field dirty and run validation only when the value actually changes.
            setValue(matchingValue, details);
          }
        }

        store.set('forceMounted', true);
        queueMicrotask(handleChange);
      },
    }),
  );

  return (
    <SelectRootContext value={store}>
      <SelectSelectionContext value={selection}>
        <>{props.children}</>
      </SelectSelectionContext>
      <input
        {...hiddenInputExtraProps()}
        id={
          generatedId() && hiddenInputName() == null ? `${generatedId()}-hidden-input` : undefined
        }
        form={props.form}
        name={hiddenInputName()}
        type={getHiddenInputType(
          setValidityData !== NOOP,
          name(),
          props.autoComplete,
          required(),
          props.inputRef,
        )}
        autocomplete={props.autoComplete}
        value={serializedValue()}
        disabled={disabled()}
        required={required() && !(multiple() && hasSelectedValue())}
        readonly={readOnly()}
        ref={inputRef}
        style={name() ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabindex={-1}
        aria-hidden="true"
      />
      <Show when={multiple() && Array.isArray(value()) && name()}>
        <For each={value() as any[]}>
          {(currentValue) => (
            <input
              type="hidden"
              form={props.form}
              name={name()}
              value={stringifyAsValue(currentValue, props.itemToStringValue)}
              disabled={disabled()}
            />
          )}
        </For>
      </Show>
    </SelectRootContext>
  );
}

/**
 * Groups all parts of the select.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectRoot<Value, Multiple extends boolean | undefined = false>(
  props: SelectRoot.Props<Value, Multiple>,
): JSX.Element {
  const filter = useSelectFilterProviderContext();
  if (filter === undefined) {
    return <SelectRootInternal {...props} />;
  }

  const FilterRoot = filter.Root;
  // Kept apart from the root's props, where the query's `value` would clash.
  return <FilterRoot {...props} filterOptions={filter.options} />;
}

type SelectInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value;

type SelectOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value;

export interface SelectRootProps<Value, Multiple extends boolean | undefined = false> {
  children?: JSX.Element | undefined;
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement> | undefined;
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined;
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the select is rendered outside the form.
   */
  form?: string | undefined;
  /**
   * Provides a hint to the browser for autofill.
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
   */
  autoComplete?: string | undefined;
  /**
   * The id of the Select.
   */
  id?: string | undefined;
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined;
  /**
   * Whether the user should be unable to choose a different option from the select popup.
   * @default false
   */
  readOnly?: boolean | undefined;
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: Multiple | undefined;
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined;
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item value (or `undefined` if no item is highlighted) and event details with a `reason` property describing why the highlight changed.
   * The `reason` can be:
   * - `'keyboard'`: the highlight changed due to keyboard navigation or typeahead.
   * - `'pointer'`: the highlight changed due to pointer hovering. The event may be a `MouseEvent`
   *   rather than a `PointerEvent`.
   * - `'none'`: the highlight changed for another reason, such as filtering, the item list
   *   changing, or the popup opening or closing.
   */
  onItemHighlighted?:
    | ((itemValue: Value | undefined, eventDetails: SelectRoot.HighlightEventDetails) => void)
    | undefined;
  /**
   * Whether the select popup is initially open.
   *
   * To render a controlled select popup, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined;
  /**
   * Event handler called when the select popup is opened or closed.
   */
  onOpenChange?:
    ((open: boolean, eventDetails: SelectRootOpenChangeEventDetails) => void) | undefined;
  /**
   * Event handler called after any animations complete when the select popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined;
  /**
   * Whether the select popup is currently open.
   */
  open?: boolean | undefined;
  /**
   * Determines if the select enters a modal state when open.
   * - `true`: user interaction is limited to the select: document page scroll is locked and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * On touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.
   * @default true
   */
  modal?: boolean | undefined;
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the select after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the select completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the select imperatively when called.
   */
  actionsRef?: RefObject<SelectRootActions> | undefined;
  /**
   * Data structure of the items rendered in the select popup.
   * When specified, `<Select.Value>` renders the label of the selected item instead of the raw value.
   * @example
   * ```tsx
   * const items = {
   *   sans: 'Sans-serif',
   *   serif: 'Serif',
   *   mono: 'Monospace',
   *   cursive: 'Cursive',
   * };
   * <Select.Root items={items} />
   * ```
   */
  items?:
    | Record<string, JSX.Element>
    | ReadonlyArray<{ label: JSX.Element; value: any }>
    | ReadonlyArray<Group<any>>
    | undefined;
  /**
   * When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for display in the trigger.
   * If the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined;
  /**
   * When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for form submission.
   * If the shape of the object is `{ value, label }`, the value will be used automatically without needing to specify this prop.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined;
  /**
   * Custom comparison logic used to determine if a select item value matches the current selected value. Useful when item values are objects without matching referentially.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined;
  /**
   * The uncontrolled value of the select when it's initially rendered.
   *
   * To render a controlled select, use the `value` prop instead.
   */
  defaultValue?: SelectInputValue<Value, Multiple> | null | undefined;
  /**
   * The value of the select. Use when controlled.
   */
  value?: SelectInputValue<Value, Multiple> | null | undefined;
  /**
   * Event handler called when the value of the select changes.
   */
  onValueChange?:
    | ((
        value: SelectOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: SelectRootChangeEventDetails,
      ) => void)
    | undefined;
}

export interface SelectRootState {}

export interface SelectRootActions {
  unmount: () => void;
  close: () => void;
}

export type SelectRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.windowResize
  | typeof REASONS.itemPress
  | typeof REASONS.focusOut
  | typeof REASONS.listNavigation
  | typeof REASONS.cancelOpen
  | typeof REASONS.imperativeAction
  | typeof REASONS.none;

export type SelectRootOpenChangeEventDetails = SelectRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void;
};

export type SelectRootChangeEventDetails = BaseUIChangeEventDetails<SelectRootChangeEventReason>;

export type SelectRootHighlightEventReason =
  typeof REASONS.keyboard | typeof REASONS.pointer | typeof REASONS.none;

export type SelectRootHighlightEventDetails = BaseUIHighlightEventDetails<
  SelectRootHighlightEventReason,
  {
    /**
     * The index of the highlighted item among the rendered items, or `-1` when no item is
     * highlighted. In a filterable select, only the items that match the query are rendered.
     */
    index: number;
  }
>;

export namespace SelectRoot {
  export type Props<Value, Multiple extends boolean | undefined = false> = SelectRootProps<
    Value,
    Multiple
  >;
  export type State = SelectRootState;
  export type Actions = SelectRootActions;
  export type ChangeEventReason = SelectRootChangeEventReason;
  export type ChangeEventDetails = SelectRootChangeEventDetails;
  export type OpenChangeEventDetails = SelectRootOpenChangeEventDetails;
  export type HighlightEventReason = SelectRootHighlightEventReason;
  export type HighlightEventDetails = SelectRootHighlightEventDetails;
}
