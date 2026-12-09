import { createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import { resolveMultipleLabels, resolveSelectedLabel } from '../../internals/resolveValueLabel';

/**
 * The current value of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxValue(props: ComboboxValue.Props): JSX.Element {
  const store = useComboboxRootContext();

  const itemToStringLabel = store.useState('itemToStringLabel');
  const selectedValue = store.useState('selectedValue');
  const items = store.useState('items');
  const selectionMode = store.useState('selectionMode');
  const multiple = () => selectionMode() === 'multiple';
  const hasSelectedValue = store.useState('hasSelectedValue');

  // Read once: each read of the children getter builds new nodes, and the label memo below
  // re-runs on every selection change. Not `children()`, which would call a render function that
  // declares no parameters as a thunk.
  const childrenProp = createMemo(() => props.children as unknown);

  const shouldCheckNullItemLabel = () =>
    !hasSelectedValue() && props.placeholder != null && childrenProp() == null;
  const hasNullLabel = store.useState('hasNullItemLabel', shouldCheckNullItemLabel);

  const label = createMemo((): JSX.Element => {
    const resolvedChildren = childrenProp();
    const currentSelectedValue = selectedValue();
    if (typeof resolvedChildren === 'function') {
      return resolvedChildren(currentSelectedValue);
    }
    if (resolvedChildren != null) {
      return resolvedChildren as JSX.Element;
    }
    if (!hasSelectedValue() && props.placeholder != null && !hasNullLabel()) {
      return props.placeholder;
    }
    if (multiple() && Array.isArray(currentSelectedValue)) {
      return resolveMultipleLabels(currentSelectedValue, items(), itemToStringLabel());
    }
    return resolveSelectedLabel(currentSelectedValue, items(), itemToStringLabel());
  });

  return <>{label()}</>;
}

export interface ComboboxValueState {}

export interface ComboboxValueProps {
  /**
   * Accepts a function that returns a node to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   */
  children?: JSX.Element | ((selectedValue: any) => JSX.Element) | undefined;
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: JSX.Element | undefined;
}

export namespace ComboboxValue {
  export type State = ComboboxValueState;
  export type Props = ComboboxValueProps;
}
