import { createRenderEffect, createSignal, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import type { FilterDropdownRoot } from './FilterDropdownRootContext';

interface UseFilterDropdownCloseQueryParameters {
  open: boolean;
  mounted: boolean;
  value: string;
  onValueChange: (value: string, details: FilterDropdownRoot.ChangeEventDetails) => void;
}

/**
 * Retains the displayed query and filtered items while a filter popup closes, and clears the
 * committed value once it has unmounted. The input lives inside the popup, so the value stays in
 * use until then: clearing it earlier would change whatever the consumer renders from it, such
 * as externally filtered items, while the popup animates out.
 *
 * Solid port note: `parameters` should be a reactive object (getters for `open`, `mounted` and
 * `value`); the returned query is an accessor.
 */
export function useFilterDropdownCloseQuery(
  parameters: UseFilterDropdownCloseQueryParameters,
): Accessor<string> {
  const [closeQuery, setCloseQuery] = createSignal<string | null>(null, { ownedWrite: true });

  let previousOpen = untrack(() => parameters.open);
  let pendingReset = false;

  const settlePendingReset = () => {
    pendingReset = false;
    if (untrack(() => parameters.value) !== '') {
      parameters.onValueChange('', createChangeEventDetails(REASONS.popupClose));
    }
  };

  createRenderEffect(
    () => ({
      open: parameters.open,
      mounted: parameters.mounted,
      value: parameters.value,
      closeQuery: closeQuery(),
    }),
    (current) => {
      const wasOpen = previousOpen;
      previousOpen = current.open;
      if (wasOpen && !current.open && current.value !== '') {
        pendingReset = true;
        setCloseQuery(current.value);
      } else if ((current.open || !current.mounted) && current.closeQuery !== null) {
        // A reopen that interrupts the exit never unmounts, so it settles the pending reset too.
        setCloseQuery(null);
        settlePendingReset();
      }
    },
  );

  void onCleanup(() => {
    if (pendingReset) {
      settlePendingReset();
    }
  });

  return () => {
    const query = closeQuery();
    return !parameters.open && query !== null ? query : parameters.value;
  };
}
