import { children, createMemo } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useComboboxInputValueContext } from '../../combobox/root/ComboboxRootContext';

/**
 * The current value of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteValue(props: AutocompleteValue.Props): JSX.Element {
  const inputValue = useComboboxInputValueContext();

  // Resolved once, like `Combobox.Value` and `Select.Value`: each read of the children getter
  // builds new nodes, so the memo below must not read it again whenever it re-runs. A render
  // function stays a function (`children()` only calls zero-argument functions). `children()` is
  // typed for JSX; it passes a render function through.
  const childrenProp = children(() => props.children as unknown as JSX.Element);

  const returnValue = createMemo((): JSX.Element => {
    const resolvedChildren = childrenProp() as unknown;
    if (typeof resolvedChildren === 'function') {
      return resolvedChildren(String(inputValue()));
    }
    if (resolvedChildren != null) {
      return resolvedChildren as JSX.Element;
    }
    return inputValue() as JSX.Element;
  });

  return <>{returnValue()}</>;
}

export interface AutocompleteValueState {}

export interface AutocompleteValueProps {
  children?: JSX.Element | ((value: string) => JSX.Element);
}

export namespace AutocompleteValue {
  export type State = AutocompleteValueState;
  export type Props = AutocompleteValueProps;
}
