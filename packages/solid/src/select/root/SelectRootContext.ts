import type { Accessor } from 'solid-js';
import type { SelectStore } from '../store';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

export const SelectRootContext = createOptionalContext<SelectStore>();
// When options and a controlled value change together, item reconciliation can run before
// the store syncs and clear the new selection using stale inputs. Context provides
// the current render's value and selection mode. https://github.com/mui/base-ui/issues/5875
//
// Solid port note: the fields are accessors so context consumers stay reactive.
export interface SelectSelectionContextValue {
  value: Accessor<any>;
  multiple: Accessor<boolean>;
}

export const SelectSelectionContext = createOptionalContext<SelectSelectionContextValue>();

export function useSelectRootContext() {
  const store = useOptionalContext(SelectRootContext);
  if (store === undefined) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    );
  }
  return store;
}

export function useSelectSelectionContext() {
  const selection = useOptionalContext(SelectSelectionContext);
  if (selection === undefined) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    );
  }
  return selection;
}
