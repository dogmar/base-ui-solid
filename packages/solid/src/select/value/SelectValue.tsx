import { children, createMemo, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useSelectRootContext } from '../root/SelectRootContext';
import { resolveMultipleLabels, resolveSelectedLabel } from '../../internals/resolveValueLabel';
import { StateAttributesMapping } from '../../internals/getStateAttributesProps';

const stateAttributesMapping: StateAttributesMapping<SelectValueState> = {
  value: () => null,
};

/**
 * A text label of the currently selected item.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectValue(componentProps: SelectValue.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'className',
    'class',
    'render',
    'children',
    'placeholder',
    'style',
    'ref',
  );

  const store = useSelectRootContext();

  const value = store.useState('selectedValue');
  const items = store.useState('items');
  const itemToStringLabel = store.useState('itemToStringLabel');
  const hasSelectedValue = store.useState('hasSelectedValue');

  // Resolved once: the children getter builds new nodes on every read, and the label memo below
  // re-runs on every selection change. A render function stays a function (`children()` only
  // calls zero-argument functions).
  // `children()` is typed for JSX; it passes a render function through untouched.
  const childrenProp = children(() => componentProps.children as unknown as JSX.Element);

  const shouldCheckNullItemLabel = () =>
    !hasSelectedValue() && componentProps.placeholder != null && childrenProp() == null;
  const hasNullLabel = store.useState('hasNullItemLabel', shouldCheckNullItemLabel);

  const state: SelectValueState = {
    get value() {
      return value();
    },
    get placeholder() {
      return !hasSelectedValue();
    },
  };

  const label = createMemo((): JSX.Element => {
    const resolvedChildren = childrenProp() as unknown;
    const currentValue = value();
    if (typeof resolvedChildren === 'function') {
      return resolvedChildren(currentValue);
    }
    if (resolvedChildren != null) {
      return resolvedChildren as JSX.Element;
    }
    if (shouldCheckNullItemLabel() && !hasNullLabel()) {
      return componentProps.placeholder;
    }
    if (Array.isArray(currentValue)) {
      return resolveMultipleLabels(currentValue, items(), itemToStringLabel());
    }
    return resolveSelectedLabel(currentValue, items(), itemToStringLabel());
  });

  const element = useRenderElement('span', componentProps, {
    state,
    ref: [store.context.valueRef],
    props: [
      // The children entry is an accessor so the engine's `children()` read keeps it reactive.
      { children: label },
      elementProps,
    ],
    stateAttributesMapping,
  });

  return element;
}

export interface SelectValueState {
  /**
   * The value of the currently selected item.
   */
  value: any;
  /**
   * Whether the placeholder is being displayed.
   */
  placeholder: boolean;
}

export interface SelectValueProps extends Omit<
  BaseUIComponentProps<'span', SelectValueState>,
  'children'
> {
  /**
   * Accepts a function that returns a node to format the selected value.
   * Treat the value as read-only: in `multiple` mode it may be a shared frozen array
   * when nothing is selected.
   * @example
   * ```tsx
   * <Select.Value>
   *   {(value: string | null) => value ? labels[value] : 'No value'}
   * </Select.Value>
   * ```
   */
  children?: JSX.Element | ((value: any) => JSX.Element);
  /**
   * The placeholder value to display when no value is selected.
   * This is overridden by `children` if specified, or by a null item's label in `items`.
   */
  placeholder?: JSX.Element;
}

export namespace SelectValue {
  export type State = SelectValueState;
  export type Props = SelectValueProps;
}
