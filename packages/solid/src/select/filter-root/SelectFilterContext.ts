import { EMPTY_OBJECT } from '../../base-utils/empty';
import type { HTMLProps } from '../../internals/types';
import type { SelectFilterPopup } from './SelectFilterPopup';
import type { SelectFilterList } from './SelectFilterList';
import type { SelectFilterGroup } from './SelectFilterGroup';
import type { SelectFilterItem } from './SelectFilterItem';
import { SelectRootContext } from '../root/SelectRootContext';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * The filter implementation that the filterable root hands to the parts below it. Only the root
 * that `Select.FilterProvider` renders imports it, so a plain select never bundles it.
 */
export interface SelectFilterImpl {
  Popup: typeof SelectFilterPopup;
  List: typeof SelectFilterList;
  Group: typeof SelectFilterGroup;
  Item: typeof SelectFilterItem;
  /** The props the filter adds to the trigger. */
  useTriggerProps: () => HTMLProps;
}

/** Static below a filter root: the implementation never changes. */
export const SelectFilterImplContext = createOptionalContext<SelectFilterImpl>();

/** The filter implementation when the select is filterable, otherwise `null`. */
export function useSelectFilterImpl(): SelectFilterImpl | null {
  const impl = useOptionalContext(SelectFilterImplContext);
  // A plain select nested inside a filterable one keeps its own parts.
  return impl !== undefined && useOptionalContext(SelectRootContext)?.context.filterable
    ? impl
    : null;
}

/** Throws when a filter part renders in a select that isn't wrapped in `Select.FilterProvider`. */
export function useSelectFilterPart(part: string) {
  if (useSelectFilterImpl() === null) {
    throw new Error(
      `Base UI: <Select.${part}> must be placed in a select wrapped in <Select.FilterProvider>. ` +
        'It reads the filter query and the matching items from the provider, which a plain ' +
        'select does not have. Wrap the <Select.Root> it belongs to in <Select.FilterProvider>. ' +
        'See https://base-ui.com/react/components/select#filtering',
    );
  }
}

/** The hook a plain select's trigger calls in place of the injected one. */
export function useUnfilteredTriggerProps(): HTMLProps {
  return EMPTY_OBJECT as HTMLProps;
}

export interface SelectFilterNavigationContext {
  /** Whether the trigger was last pressed by a screen reader. */
  virtualPressRef: { current: boolean };
}

const DEFAULT_NAVIGATION_CONTEXT: SelectFilterNavigationContext = {
  virtualPressRef: { current: false },
};

// The engine's own context check fires first when a part renders outside the provider.
export const SelectFilterNavigationContext = createOptionalContext<SelectFilterNavigationContext>();

export function useSelectFilterNavigationContext(): SelectFilterNavigationContext {
  return useOptionalContext(SelectFilterNavigationContext) ?? DEFAULT_NAVIGATION_CONTEXT;
}
