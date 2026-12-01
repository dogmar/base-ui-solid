import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { ComboboxStore } from '../store';
import type { FloatingRootContext } from '../../floating-ui-react';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * Solid port note: the fields are accessors so context consumers stay reactive.
 */
export interface ComboboxDerivedItemsContext {
  query: Accessor<string>;
  hasItems: Accessor<boolean>;
  filteredItems: Accessor<any[]>;
  /**
   * `filteredItems` flattened across groups and projected to selection values. Identical to the
   * items themselves unless `items` is a `createItems()` collection.
   */
  flatFilteredValues: Accessor<any[]>;
}

export const ComboboxRootContext = createOptionalContext<ComboboxStore>();
export const ComboboxFloatingContext = createOptionalContext<FloatingRootContext>();
export const ComboboxDerivedItemsContext = createOptionalContext<ComboboxDerivedItemsContext>();
export const ComboboxHasItemsContext = createOptionalContext<Accessor<boolean>>();
// `inputValue` can't be placed in the store.
// https://github.com/mui/base-ui/issues/2703
export const ComboboxInputValueContext =
  createOptionalContext<Accessor<JSX.InputHTMLAttributes<HTMLInputElement>['value']>>();

export function useComboboxRootContext() {
  const context = useOptionalContext(ComboboxRootContext);
  if (!context) {
    throw new Error(
      'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    );
  }
  return context;
}

export function useComboboxFloatingContext() {
  const context = useOptionalContext(ComboboxFloatingContext);
  if (!context) {
    throw new Error(
      'Base UI: ComboboxFloatingContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    );
  }
  return context;
}

export function useComboboxDerivedItemsContext() {
  const context = useOptionalContext(ComboboxDerivedItemsContext);
  if (!context) {
    throw new Error(
      'Base UI: ComboboxItemsContext is missing. Combobox parts must be placed within <Combobox.Root>.',
    );
  }
  return context;
}

export function useComboboxInputValueContext(): Accessor<
  JSX.InputHTMLAttributes<HTMLInputElement>['value']
> {
  const context = useOptionalContext(ComboboxInputValueContext);
  return context ?? (() => '');
}

export function useComboboxHasItemsContext(): Accessor<boolean> {
  const context = useOptionalContext(ComboboxHasItemsContext);
  return context ?? (() => false);
}
