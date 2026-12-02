/* eslint-disable react/jsx-fragments */
import { createSignal, flush, omit, untrack, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { platform } from '../../base-utils/platform';
import { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { useRenderElement } from '../../internals/useRenderElement';
import { useComboboxInputValueContext, useComboboxRootContext } from '../root/ComboboxRootContext';
import { triggerStateAttributesMapping } from '../utils/stateAttributesMapping';
import type { FieldRootState } from '../../field/root/FieldRoot';
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
  useFieldRootContext,
} from '../../internals/field-root-context/FieldRootContext';
import { DEFAULT_FIELD_STATE_ATTRIBUTES } from '../../internals/field-constants/constants';
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext';
import { useComboboxChipsContext } from '../chips/ComboboxChipsContext';
import { stopEvent } from '../../floating-ui-react/utils';
import { useComboboxPositionerContext } from '../positioner/ComboboxPositionerContext';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { Side } from '../../internals/legacyUseAnchorPositioning';
import { useDirection } from '../../internals/direction-context/DirectionContext';
import { mergeProps } from '../../merge-props';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import { ComboboxInternalDismissButton } from '../utils/ComboboxInternalDismissButton';
import {
  clickHighlightedItem,
  getChipNavigationKeys,
  getIndexAfterChipRemoval,
  useListEmpty,
  usePopupSide,
} from '../utils/parts';

/**
 * A text input to search for items in the list.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInput(componentProps: ComboboxInput.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'disabled',
    'id',
    'style',
    'ref',
  );

  const {
    state: fieldState,
    disabled: fieldDisabled,
    setTouched,
    setFocused,
    validationMode,
    validation,
  } = useFieldRootContext();
  const { labelId: fieldLabelId } = useLabelableContext();
  const comboboxChipsContext = useComboboxChipsContext();
  const positioning = useComboboxPositionerContext(true);
  const hasPositionerParent = Boolean(positioning);
  const store = useComboboxRootContext();
  // `inputValue` can't be placed in the store.
  // https://github.com/mui/base-ui/issues/2703
  const inputValue = useComboboxInputValueContext();
  const direction = useDirection();

  const required = store.useState('required');
  const comboboxDisabled = store.useState('disabled');
  const readOnly = store.useState('readOnly');
  const name = store.useState('name');
  const form = store.useState('form');
  const selectionMode = store.useState('selectionMode');
  const autoHighlightMode = store.useState('autoHighlight');
  const inputProps = store.useState('inputProps');
  const triggerProps = store.useState('triggerProps');
  const open = store.useState('open');
  const mounted = store.useState('mounted');
  const selectedValue = store.useState('selectedValue');
  const rootId = store.useState('id');
  const inline = store.useState('inline');
  const modal = store.useState('modal');

  const autoHighlightEnabled = () => Boolean(autoHighlightMode());
  const popupSide = usePopupSide(store);
  const disabled = () =>
    (fieldDisabled() ?? false) || comboboxDisabled() || (componentProps.disabled ?? false);
  const listEmpty = useListEmpty();

  const isInsidePopup = () => hasPositionerParent || inline();
  const focusManagerModal = () => !isInsidePopup() || modal();
  const id = useBaseUiId(
    () => (componentProps.id as string | undefined) ?? (!isInsidePopup() ? rootId() : undefined),
  );
  const fieldStateForInput = hasPositionerParent ? DEFAULT_FIELD_STATE_ATTRIBUTES : fieldState;

  const [composingValue, setComposingValue] = createSignal<string | null>(null, {
    ownedWrite: true,
  });
  const isComposingRef = { current: false };
  const lastActiveIndexRef = { current: null as number | null };
  const shouldRestoreActiveIndexRef = { current: false };

  const inputOwnsFormValue = () => selectionMode() === 'none' && !hasPositionerParent;

  const setInputElement = (element: HTMLInputElement | null) => {
    const nextIsInsidePopup = hasPositionerParent || store.state.inline;

    if (nextIsInsidePopup && !store.state.hasInputValue) {
      store.context.setInputValue('', createChangeEventDetails(REASONS.none));
    }

    store.update({
      inputElement: element,
      inputInsidePopup: nextIsInsidePopup,
      inputOwnsFormValue: untrack(inputOwnsFormValue),
    });
  };

  function clearHighlight() {
    store.context.setIndices({
      activeIndex: null,
      selectedIndex: null,
      type: store.context.keyboardActiveRef.current ? REASONS.keyboard : REASONS.pointer,
    });
  }

  function markPointerActive() {
    store.context.keyboardActiveRef.current = false;
  }

  const state: ComboboxInputState = {
    get touched() {
      return fieldStateForInput.touched;
    },
    get dirty() {
      return fieldStateForInput.dirty;
    },
    get valid() {
      return fieldStateForInput.valid;
    },
    get filled() {
      return fieldStateForInput.filled;
    },
    get focused() {
      return fieldStateForInput.focused;
    },
    get open() {
      return open();
    },
    get disabled() {
      return disabled();
    },
    get readOnly() {
      return readOnly();
    },
    get popupSide() {
      return popupSide();
    },
    get listEmpty() {
      return listEmpty();
    },
  };

  function handleChipsKeyDown(event: KeyboardEvent) {
    if (!comboboxChipsContext) {
      return undefined;
    }

    let nextIndex: number | undefined;

    const highlightedChipIndex = comboboxChipsContext.highlightedChipIndex();
    const renderedChipsCount = comboboxChipsContext.chipsRef.current.length;
    const [previousChipKey, nextChipKey] = getChipNavigationKeys(untrack(direction));

    if (highlightedChipIndex !== undefined) {
      if (event.key === previousChipKey) {
        event.preventDefault();
        if (highlightedChipIndex > 0) {
          nextIndex = highlightedChipIndex - 1;
        } else {
          nextIndex = undefined;
        }
      } else if (event.key === nextChipKey) {
        event.preventDefault();
        if (highlightedChipIndex < renderedChipsCount - 1) {
          nextIndex = highlightedChipIndex + 1;
        } else {
          nextIndex = undefined;
        }
      } else if (event.key === 'Backspace' || event.key === 'Delete') {
        event.preventDefault();
        // Move highlight appropriately after removal.
        nextIndex = getIndexAfterChipRemoval(highlightedChipIndex, untrack(selectedValue).length);
        clearHighlight();
      }
      return nextIndex;
    }

    // Handle navigation when no chip is highlighted
    const input = event.currentTarget as HTMLInputElement;
    if (
      event.key === previousChipKey &&
      (input.selectionStart ?? 0) === 0 &&
      untrack(selectedValue).length > 0
    ) {
      event.preventDefault();
      nextIndex = renderedChipsCount > 0 ? renderedChipsCount - 1 : undefined;
    }

    return nextIndex;
  }

  const defaultProps: HTMLProps<HTMLInputElement> = {
    get value() {
      return composingValue() ?? inputValue();
    },
    get 'aria-readonly'() {
      return readOnly() ? 'true' : undefined;
    },
    get 'aria-required'() {
      return required() ? 'true' : undefined;
    },
    get 'aria-labelledby'() {
      return fieldLabelId();
    },
    get disabled() {
      return disabled();
    },
    get readonly() {
      return readOnly();
    },
    get required() {
      return selectionMode() === 'none' ? required() : undefined;
    },
    get form() {
      return form();
    },
    get name() {
      return inputOwnsFormValue() && name() ? name() : undefined;
    },
    get id() {
      return id();
    },
    onFocus() {
      setFocused(true);

      if (!untrack(inline) || !shouldRestoreActiveIndexRef.current) {
        return;
      }

      shouldRestoreActiveIndexRef.current = false;
      const nextActiveIndex = lastActiveIndexRef.current;

      if (
        nextActiveIndex == null ||
        // `valuesRef` can be sparse, so guard against restoring a removed slot.
        !Object.hasOwn(store.context.valuesRef.current, nextActiveIndex)
      ) {
        return;
      }

      store.context.setIndices({ activeIndex: nextActiveIndex });
    },
    onBlur() {
      setTouched(true);
      setFocused(false);

      const activeIndex = store.state.activeIndex;
      if (untrack(inline) && activeIndex !== null && untrack(autoHighlightMode) !== 'always') {
        lastActiveIndexRef.current = activeIndex;
        shouldRestoreActiveIndexRef.current = true;
        store.context.setIndices({ activeIndex: null });
      }

      if (untrack(validationMode) === 'onBlur') {
        const valueToValidate =
          untrack(selectionMode) === 'none' ? untrack(inputValue) : untrack(selectedValue);
        validation.commit(valueToValidate);
      }
    },
    onCompositionStart(event: CompositionEvent) {
      if (platform.os.android) {
        return;
      }
      isComposingRef.current = true;
      setComposingValue((event.currentTarget as HTMLInputElement).value);
    },
    onCompositionEnd(event: CompositionEvent) {
      isComposingRef.current = false;
      const next = (event.currentTarget as HTMLInputElement).value;
      setComposingValue(null);
      store.context.setInputValue(next, createChangeEventDetails(REASONS.inputChange, event));
    },
    onInput(event: InputEvent) {
      const inputElement = event.currentTarget as HTMLInputElement;
      // Autofill may not provide `inputType` (Chrome) or may report
      // `insertReplacementText` (Firefox).
      const inputType = event.inputType;
      const autofillLikeInput = !inputType || inputType === 'insertReplacementText';
      // During composition the input is always considered typed into.
      const shouldOpenOnInput = isComposingRef.current || !autofillLikeInput;

      function maybeOpenOnInput(trimmed: string) {
        if (untrack(readOnly) || untrack(disabled) || !trimmed || !shouldOpenOnInput) {
          return;
        }

        store.context.setOpen(true, createChangeEventDetails(REASONS.inputChange, event));
        // When autoHighlight is enabled, keep the highlight (will be set to 0 in root).
        if (!untrack(autoHighlightEnabled)) {
          clearHighlight();
        }
      }

      // During IME composition, avoid propagating controlled updates to prevent
      // filtering the options prematurely so `Empty` won't show incorrectly.
      // We can't rely on this check for Android due to how it handles composition
      // events with some keyboards (e.g. Samsung keyboard with predictive text on
      // treats all text as always-composing).
      // https://github.com/mui/base-ui/issues/2942
      if (isComposingRef.current) {
        const nextVal = inputElement.value;
        setComposingValue(nextVal);

        if (nextVal === '' && !store.state.openOnInputClick && !store.state.inputInsidePopup) {
          store.context.setOpen(false, createChangeEventDetails(REASONS.inputClear, event));
        }

        const trimmed = nextVal.trim();
        const shouldMaintainHighlight = untrack(autoHighlightEnabled) && trimmed !== '';

        maybeOpenOnInput(trimmed);

        if (untrack(open) && store.state.activeIndex !== null && !shouldMaintainHighlight) {
          clearHighlight();
        }

        return;
      }

      const typedValue = inputElement.value;
      const inputChangeDetails = createChangeEventDetails(REASONS.inputChange, event);
      store.context.setInputValue(typedValue, inputChangeDetails);

      // Enforce controlled-input semantics: when the write is rejected (canceled, or a
      // controlled `inputValue` the consumer does not update), snap the DOM value back
      // to the committed value, matching React's render-driven reset.
      queueMicrotask(() => {
        flush();
        const expected = String(untrack(() => composingValue() ?? inputValue()) ?? '');
        if (inputElement.value !== expected && !isComposingRef.current) {
          inputElement.value = expected;
        }
      });

      if (inputChangeDetails.isCanceled) {
        return;
      }

      const empty = typedValue === '';
      const clearDetails = createChangeEventDetails(REASONS.inputClear, event);

      if (empty && !store.state.inputInsidePopup) {
        if (untrack(selectionMode) === 'single') {
          store.context.setSelectedValue(null, clearDetails);
        }

        if (!store.state.openOnInputClick) {
          store.context.setOpen(false, clearDetails);
        }
      }

      maybeOpenOnInput(typedValue.trim());

      // When the user types, ensure the list resets its highlight so that
      // virtual focus returns to the input (aria-activedescendant is
      // cleared).
      if (untrack(open) && store.state.activeIndex !== null && !untrack(autoHighlightEnabled)) {
        clearHighlight();
      }
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) {
        return;
      }

      // Tracked before the guards so `readOnly` browsing reports keyboard highlight reasons.
      store.context.keyboardActiveRef.current = true;

      if (untrack(disabled) || untrack(readOnly)) {
        // Browsing can highlight an item, and Enter there must not submit the form.
        if (
          untrack(readOnly) &&
          event.key === 'Enter' &&
          untrack(open) &&
          store.state.activeIndex !== null
        ) {
          stopEvent(event);
        }
        return;
      }

      const input = event.currentTarget as HTMLInputElement;
      const scrollAmount = input.scrollWidth - input.clientWidth;
      const isRTL = untrack(direction) === 'rtl';

      if (event.key === 'Home') {
        stopEvent(event);
        const cursor = platform.engine.gecko && isRTL ? input.value.length : 0;
        input.setSelectionRange(cursor, cursor);
        input.scrollLeft = 0;
        return;
      }

      if (event.key === 'End') {
        stopEvent(event);
        const cursor = platform.engine.gecko && isRTL ? 0 : input.value.length;
        input.setSelectionRange(cursor, cursor);
        input.scrollLeft = isRTL ? -scrollAmount : scrollAmount;
        return;
      }

      if (!untrack(mounted) && event.key === 'Escape') {
        const currentSelectedValue = untrack(selectedValue);
        const isClear =
          untrack(selectionMode) === 'multiple' && Array.isArray(currentSelectedValue)
            ? currentSelectedValue.length === 0
            : currentSelectedValue === null;

        const details = createChangeEventDetails(REASONS.escapeKey, event);
        const value = untrack(selectionMode) === 'multiple' ? [] : null;
        store.context.setInputValue('', details);
        store.context.setSelectedValue(value, details);

        if (!isClear && !store.state.inline && !details.isPropagationAllowed) {
          event.stopPropagation();
        }

        return;
      }

      // Handle deletion when no chip is highlighted and the input is empty.
      const currentSelectedValue = untrack(selectedValue);
      if (
        comboboxChipsContext &&
        event.key === 'Backspace' &&
        input.value === '' &&
        comboboxChipsContext.highlightedChipIndex() === undefined &&
        Array.isArray(currentSelectedValue) &&
        currentSelectedValue.length > 0
      ) {
        const renderedChipsCount = comboboxChipsContext.chipsRef.current.length;
        const removalIndex =
          renderedChipsCount > 0 ? renderedChipsCount - 1 : currentSelectedValue.length - 1;

        const newValue = currentSelectedValue.filter(
          (_: any, index: number) => index !== removalIndex,
        );
        // If the removed item was also the active (highlighted) item, clear highlight
        clearHighlight();
        store.context.setSelectedValue(newValue, createChangeEventDetails(REASONS.none, event));
        return;
      }

      const hadHighlightedChip = comboboxChipsContext?.highlightedChipIndex() !== undefined;
      const nextIndex = handleChipsKeyDown(event);

      comboboxChipsContext?.setHighlightedChipIndex(nextIndex);
      flush();

      if (nextIndex !== undefined) {
        comboboxChipsContext?.chipsRef.current[nextIndex]?.focus();
      } else if (hadHighlightedChip) {
        store.context.inputRef.current?.focus();
      }

      // event.isComposing
      if (event.which === 229) {
        return;
      }

      if (event.key === 'Enter' && untrack(open)) {
        const activeIndex = store.state.activeIndex;

        if (activeIndex === null) {
          if (untrack(inline)) {
            return;
          }

          // Allow form submission when no item is highlighted.
          store.context.setOpen(false, createChangeEventDetails(REASONS.none, event));
          return;
        }

        stopEvent(event);
        clickHighlightedItem(store, activeIndex, event);
      }
    },
    onPointerMove: markPointerActive,
    onPointerDown: markPointerActive,
  };

  const element = useRenderElement('input', componentProps, {
    state,
    ref: [store.context.inputRef, setInputElement],
    props: [
      (merged) => mergeProps(merged as HTMLProps, inputProps(), triggerProps()),
      defaultProps,
      elementProps,
      (merged) =>
        hasPositionerParent
          ? (merged as HTMLProps)
          : validation.getValidationProps(disabled(), merged as HTMLProps),
    ],
    stateAttributesMapping: triggerStateAttributesMapping,
  });

  const renderedInput = hasPositionerParent ? (
    <FieldRootContext value={DEFAULT_FIELD_ROOT_CONTEXT}>{element}</FieldRootContext>
  ) : (
    element
  );

  // Isolated so re-resolutions of surrounding insertion scopes cannot re-create
  // the input element (whose ref writes reactive state).
  return (
    <>
      <Show when={open() && focusManagerModal()}>
        <ComboboxInternalDismissButton ref={store.context.startDismissRef} />
      </Show>
      <IsolateChildren>{renderedInput}</IsolateChildren>
    </>
  );
}

export interface ComboboxInputState extends FieldRootState {
  /**
   * Whether the corresponding popup is open.
   */
  open: boolean;
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null;
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean;
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean;
}

export interface ComboboxInputProps extends BaseUIComponentProps<'input', ComboboxInputState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
}

export namespace ComboboxInput {
  export type State = ComboboxInputState;
  export type Props = ComboboxInputProps;
}
