import { createRenderEffect, createSignal, flush, omit, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { platform } from '../../base-utils/platform';
import { ownerDocument } from '../../base-utils/owner';
import { activeElement, closest } from '../../base-utils/shadowDom';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import {
  useFilterDropdownItemContext,
  useFilterDropdownRootContext,
  useFilterDropdownValueContext,
} from '../root/FilterDropdownRootContext';
import { refocusOwner, isRefocusingOwner } from '../utils/refocusOwner';
import { mergeProps } from '../../merge-props';

const NO_FORM_ID = 'base-ui-filter-input-no-form';

/**
 * @internal
 */
export function FilterDropdownInput(componentProps: FilterDropdownInputHostProps): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'id',
    'disabled',
    'activeItemId',
    'navigationProps',
    'hostProps',
    'ref',
  );

  // Browsers flag a form field with neither an id nor a name.
  const id = useBaseUiId(() => componentProps.id as string | undefined);

  const context = useFilterDropdownRootContext();
  const { listRef } = useFilterDropdownItemContext();
  const value = useFilterDropdownValueContext();

  const activeItemId = () => componentProps.activeItemId;

  // IME text isn't committed until the composition ends, so filtering waits for it.
  const [composingValue, setComposingValue] = createSignal<string | null>(null, {
    ownedWrite: true,
  });
  let isComposing = false;

  let arrowKeyPressed = false;
  let previousActiveItemId = untrack(activeItemId);

  // An arrow key that steps off the list back to the input only removes `aria-activedescendant`,
  // which Safari VoiceOver doesn't follow: its cursor stays on the option. Focus passing through
  // the popup, whose focus handler hands it straight back, moves the cursor to the input.
  createRenderEffect(activeItemId, (currentActiveItemId) => {
    const previous = previousActiveItemId;
    previousActiveItemId = currentActiveItemId;
    const pressed = arrowKeyPressed;
    arrowKeyPressed = false;

    const input = context.focusOwnerRef.current;
    if (
      !platform.engine.webkit ||
      !pressed ||
      previous == null ||
      currentActiveItemId != null ||
      input == null ||
      activeElement(ownerDocument(input)) !== input
    ) {
      return;
    }
    closest<HTMLElement>(input.parentNode, '[role="dialog"]')?.focus({ preventScroll: true });
    refocusOwner(input);
  });

  function commitValue(input: HTMLInputElement, nextValue: string, nativeEvent: Event) {
    // The input keeps focus until the popup unmounts. The query is held in place while it
    // animates out, so an edit made then would change the committed value behind it.
    if (untrack(() => context.open)) {
      const reason = nextValue === '' ? REASONS.inputClear : REASONS.inputChange;
      context.onValueChange(nextValue, createChangeEventDetails(reason, nativeEvent));
    }

    // Enforce controlled-input semantics: when the edit is rejected (ignored while closing, or a
    // controlled query the consumer doesn't update), snap the DOM value back to the committed
    // value, matching React's render-driven reset.
    queueMicrotask(() => {
      flush();
      const expected = untrack(() => composingValue() ?? value());
      if (input.value !== expected && !isComposing) {
        input.value = expected;
      }
    });
  }

  const state: FilterDropdownInputState = {
    get highlighted() {
      return context.inputFocusVisible && (!context.keyboardModality || activeItemId() == null);
    },
  };

  return useRenderElement('input', componentProps, {
    state,
    ref: [context.focusOwnerRef],
    props: [
      () => (componentProps.navigationProps ?? EMPTY_OBJECT) as HTMLProps,
      {
        get id() {
          return id();
        },
        type: 'text',
        get disabled() {
          return context.disabled || (componentProps.disabled ?? false);
        },
        get 'aria-activedescendant'() {
          return activeItemId();
        },
        role: 'searchbox',
        inputmode: 'search',
        autocomplete: 'off',
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'none',
        // The aria-autocomplete 'list' value is only valid with `aria-haspopup` so we depend
        // on the searchbox role to communicate affordance, with an input label as fallback
        // https://w3c.github.io/aria/#aria-autocomplete
        'aria-autocomplete': undefined,
        get 'aria-controls'() {
          return context.listId;
        },
        get value() {
          return composingValue() ?? value();
        },
        onCompositionStart(event: CompositionEvent) {
          // Some Android keyboards treat all typing as one composition.
          if (platform.os.android) {
            return;
          }
          isComposing = true;
          setComposingValue((event.currentTarget as HTMLInputElement).value);
        },
        onCompositionEnd(event: CompositionEvent) {
          if (!isComposing) {
            return;
          }
          isComposing = false;
          const input = event.currentTarget as HTMLInputElement;
          setComposingValue(null);
          commitValue(input, input.value, event);
        },
        onInput(event: InputEvent) {
          const input = event.currentTarget as HTMLInputElement;
          if (isComposing) {
            setComposingValue(input.value);
            return;
          }
          commitValue(input, input.value, event);
        },
        onKeyDown(event: KeyboardEvent) {
          context.setKeyboardModality(true);
          arrowKeyPressed = event.key.startsWith('Arrow');
        },
        onPointerDown() {
          context.setKeyboardModality(false);
        },
        onMouseEnter(event: MouseEvent) {
          context.setKeyboardModality(false);
          // Take focus so typing filters immediately.
          if (untrack(() => context.open)) {
            refocusOwner(event.currentTarget as HTMLElement);
          }
        },
        onFocus(event: FocusEvent) {
          context.setInputFocusVisible(true);

          // A screen reader that followed `aria-activedescendant` put real focus on the item, so
          // focus returning from an item means the user moved back to the input on purpose and
          // the highlight no longer reflects where they are. The list's own key replay and
          // pointer refocus also pass through here and keep it.
          if (untrack(() => context.autoHighlight) === 'always' || isRefocusingOwner()) {
            return;
          }
          const from = event.relatedTarget as HTMLElement | null;
          if (from !== null && listRef.current.includes(from)) {
            context.setActiveIndex(null);
          }
        },
        onBlur() {
          context.setInputFocusVisible(false);
        },
      },
      (merged: HTMLProps) => mergeProps(merged, componentProps.hostProps ?? EMPTY_OBJECT),
      elementProps,
      {
        // Safari ignores `autocomplete="off"` for contacts AutoFill and guesses from the page whether
        // this is a contact field. A "search" token in the name is the one signal it respects, and it
        // decides when the input first gets focus, so the name is set from the first render.
        name: 'search',
        // The query is UI state, not a form value. A `form` that names no element takes the input
        // out of any surrounding form, so it's never submitted and Enter never submits that form.
        form: NO_FORM_ID,
      },
    ],
  });
}

export interface FilterDropdownInputState {
  /**
   * Whether the input shows its focus ring.
   * Cleared when keyboard navigation highlights an item.
   */
  highlighted: boolean;
}

// The input always renders its own `name` and `form`.
export interface FilterDropdownInputProps extends Omit<
  BaseUIComponentProps<'input', FilterDropdownInputState>,
  'name' | 'form'
> {}

export interface FilterDropdownInputHostProps extends FilterDropdownInputProps {
  /**
   * The id of the item the host highlights, which the input points at while it holds focus.
   */
  activeItemId?: string | undefined;
  /**
   * The host's list navigation props. The host routes key presses itself, so these exclude a
   * key handler.
   */
  navigationProps?: HTMLProps | undefined;
  /**
   * The host's own props, merged under the consumer's.
   * Solid port note: React merges these into the component props with `mergeProps`, which would
   * snapshot reactive Solid props, so the host passes them separately.
   */
  hostProps?: HTMLProps | undefined;
}

export namespace FilterDropdownInput {
  export type Props = FilterDropdownInputProps;
  export type State = FilterDropdownInputState;
}
