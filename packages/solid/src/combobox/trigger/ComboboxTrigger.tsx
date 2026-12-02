import { omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { ownerDocument } from '../../base-utils/owner';
import { BaseUIComponentProps, HTMLProps, NativeButtonProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useButton } from '../../internals/use-button';
import {
  useComboboxFloatingContext,
  useComboboxInputValueContext,
  useComboboxRootContext,
} from '../root/ComboboxRootContext';
import { triggerStateAttributesMapping } from '../utils/stateAttributesMapping';
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext';
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext';
import { stopEvent, contains, getTarget } from '../../floating-ui-react/utils';
import { isMouseWithinBounds } from '../../utils/getPseudoElementBounds';
import type { FieldRootState } from '../../field/root/FieldRoot';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useClick, useTypeahead } from '../../floating-ui-react';
import type { Side } from '../../internals/legacyUseAnchorPositioning';
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId';
import { resolveAriaLabelledBy } from '../../utils/resolveAriaLabelledBy';
import { getComboboxPopupId } from '../root/utils';
import { useListEmpty, usePopupSide } from '../utils/parts';
import { mergeProps } from '../../merge-props';
import { useTimeout } from '../../solid-utils/timers';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxTrigger(componentProps: ComboboxTrigger.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'nativeButton',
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
  const store = useComboboxRootContext();

  const selectionMode = store.useState('selectionMode');
  const comboboxDisabled = store.useState('disabled');
  const readOnly = store.useState('readOnly');
  const required = store.useState('required');
  const positionerElement = store.useState('positionerElement');
  const listElement = store.useState('listElement');
  const storedPopupId = store.useState('popupId');
  const triggerProps = store.useState('triggerProps');
  const inputInsidePopup = store.useState('inputInsidePopup');
  const rootId = store.useState('id');
  const comboboxLabelId = store.useState('labelId');
  const open = store.useState('open');
  const selectedValue = store.useState('selectedValue');
  const activeIndex = store.useState('activeIndex');
  const selectedIndex = store.useState('selectedIndex');
  const hasSelectedValue = store.useState('hasSelectedValue');

  const floatingRootContext = useComboboxFloatingContext();
  const inputValue = useComboboxInputValueContext();

  const focusTimeout = useTimeout();

  const disabled = () =>
    (fieldDisabled() ?? false) || comboboxDisabled() || (componentProps.disabled ?? false);
  const listEmpty = useListEmpty();
  const popupSide = usePopupSide(store);

  useLabelableId({
    get id() {
      return untrack(inputInsidePopup) ? (componentProps.id as string | undefined) : undefined;
    },
  });
  const id = () =>
    inputInsidePopup()
      ? ((componentProps.id as string | undefined) ?? rootId())
      : (componentProps.id as string | undefined);
  const ariaLabelledBy = () => resolveAriaLabelledBy(fieldLabelId(), comboboxLabelId());

  const ariaControls = () => {
    if (open() && inputInsidePopup()) {
      // Fall back to the default id while the popup registers its own (custom ids are stored once
      // the popup mounts), so `aria-controls` is set on the same commit `open` becomes `true`.
      return storedPopupId() ?? getComboboxPopupId(rootId());
    }
    if (open()) {
      return listElement()?.id;
    }
    return undefined;
  };

  const currentPointerTypeRef = { current: '' as PointerEvent['pointerType'] };

  function trackPointerType(event: PointerEvent) {
    currentPointerTypeRef.current = event.pointerType;
  }

  const typeahead = useTypeahead(floatingRootContext, {
    // Typeahead on a closed trigger commits a value rather than moving a highlight, so it stays
    // gated on `readOnly`.
    get enabled() {
      return !open() && !readOnly() && !comboboxDisabled() && selectionMode() === 'single';
    },
    listRef: store.context.labelsRef,
    get activeIndex() {
      return activeIndex();
    },
    get selectedIndex() {
      return selectedIndex();
    },
    onMatch(index) {
      const nextSelectedValue = store.context.valuesRef.current[index];
      if (nextSelectedValue !== undefined) {
        store.context.setSelectedValue(nextSelectedValue, createChangeEventDetails(REASONS.none));
      }
    },
  });

  const click = useClick(floatingRootContext, {
    get enabled() {
      return !comboboxDisabled();
    },
    event: 'mousedown',
  });

  const { buttonRef, getButtonProps } = useButton({
    get native() {
      return componentProps.nativeButton ?? true;
    },
    get disabled() {
      return disabled();
    },
  });

  const state: ComboboxTriggerState = {
    get touched() {
      return fieldState.touched;
    },
    get dirty() {
      return fieldState.dirty;
    },
    get valid() {
      return fieldState.valid;
    },
    get filled() {
      return fieldState.filled;
    },
    get focused() {
      return fieldState.focused;
    },
    get readOnly() {
      return readOnly();
    },
    get open() {
      return open();
    },
    get disabled() {
      return disabled();
    },
    get popupSide() {
      return popupSide();
    },
    get listEmpty() {
      return listEmpty();
    },
    get placeholder() {
      return selectionMode() === 'none' ? false : !hasSelectedValue();
    },
  };

  const setTriggerElement = store.useStateSetter('triggerElement');

  const defaultProps: HTMLProps = {
    get id() {
      return id();
    },
    get tabindex() {
      return inputInsidePopup() ? 0 : -1;
    },
    get role() {
      return inputInsidePopup() ? 'combobox' : undefined;
    },
    get 'aria-expanded'() {
      return open() ? 'true' : 'false';
    },
    get 'aria-haspopup'() {
      return inputInsidePopup() ? 'dialog' : 'listbox';
    },
    get 'aria-controls'() {
      return ariaControls();
    },
    get 'aria-required'() {
      return inputInsidePopup() && required() ? 'true' : undefined;
    },
    // Only valid alongside the `combobox` role; without it the trigger is a plain button, and
    // the `Combobox.Input` outside the popup already carries `aria-readonly`.
    get 'aria-readonly'() {
      return inputInsidePopup() && readOnly() ? 'true' : undefined;
    },
    get 'aria-labelledby'() {
      return ariaLabelledBy();
    },
    onPointerDown: trackPointerType,
    onPointerEnter: trackPointerType,
    onFocus() {
      setFocused(true);

      if (untrack(disabled)) {
        return;
      }

      focusTimeout.start(0, store.context.forceMount);
    },
    onBlur(event: FocusEvent) {
      // If focus is moving into the popup, don't count it as a blur.
      if (contains(untrack(positionerElement), event.relatedTarget as Element | null)) {
        return;
      }

      setTouched(true);
      setFocused(false);

      if (untrack(validationMode) === 'onBlur') {
        const valueToValidate =
          untrack(selectionMode) === 'none' ? untrack(inputValue) : untrack(selectedValue);
        validation.commit(valueToValidate);
      }
    },
    onMouseDown(event: MouseEvent) {
      if (untrack(disabled)) {
        return;
      }

      if (!untrack(inputInsidePopup)) {
        floatingRootContext.set('domReferenceElement', event.currentTarget as Element);
      }

      // Ensure items are registered for initial selection highlight.
      store.context.forceMount();

      if (currentPointerTypeRef.current !== 'touch') {
        store.context.inputRef.current?.focus();

        if (!untrack(inputInsidePopup)) {
          event.preventDefault();
        }
      }

      if (untrack(open)) {
        return;
      }

      const doc = ownerDocument(event.currentTarget as Element | null);

      function handleMouseUp(mouseEvent: MouseEvent) {
        const currentTriggerElement = store.state.triggerElement;
        if (!currentTriggerElement) {
          return;
        }

        const mouseUpTarget = getTarget(mouseEvent) as Element | null;
        const positioner = store.state.positionerElement;
        const list = store.state.listElement;

        if (
          contains(currentTriggerElement, mouseUpTarget) ||
          contains(positioner, mouseUpTarget) ||
          contains(list, mouseUpTarget)
        ) {
          return;
        }

        if (isMouseWithinBounds(mouseEvent, currentTriggerElement as HTMLElement)) {
          return;
        }

        store.context.setOpen(false, createChangeEventDetails(REASONS.cancelOpen, mouseEvent));
      }

      if (untrack(inputInsidePopup)) {
        doc.addEventListener('mouseup', handleMouseUp, { once: true });
      }
    },
    onKeyDown(event: KeyboardEvent) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        stopEvent(event);
        store.context.setOpen(true, createChangeEventDetails(REASONS.listNavigation, event));
        store.context.inputRef.current?.focus();
      }
    },
  };

  const element = useRenderElement('button', componentProps, {
    ref: [buttonRef, setTriggerElement],
    state,
    props: [
      (merged) =>
        mergeProps(merged as HTMLProps, triggerProps(), click.reference, typeahead.reference),
      defaultProps,
      (merged) => validation.getValidationProps(disabled(), mergeProps(merged, elementProps)),
      getButtonProps,
    ],
    stateAttributesMapping: triggerStateAttributesMapping,
  });

  // Isolated so re-resolutions of surrounding insertion scopes cannot re-create
  // the trigger element (whose ref writes reactive state).
  return <IsolateChildren>{element}</IsolateChildren>;
}

export interface ComboboxTriggerState extends FieldRootState {
  /**
   * Whether the popup is open.
   */
  open: boolean;
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean;
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean;
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null;
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean;
  /**
   * Whether the combobox doesn't have a value.
   */
  placeholder: boolean;
}

export interface ComboboxTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
}

export namespace ComboboxTrigger {
  export type State = ComboboxTriggerState;
  export type Props = ComboboxTriggerProps;
}
