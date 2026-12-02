import type { SelectFilterRoot } from '../filter-root/SelectFilterRoot';
import type { SelectFilterProviderOptions } from './SelectFilterProviderOptions';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';

/**
 * What `Select.FilterProvider` hands to the root directly inside it: the filterable root
 * implementation (the provider is its only importer) and the filter props.
 *
 * Solid port note: `options` reads the provider's props through getters.
 */
export interface SelectFilterProviderContext {
  Root: typeof SelectFilterRoot;
  options: SelectFilterProviderOptions;
}

/**
 * Set only directly below a provider. The root that consumes it resets it.
 * Solid port note: a reset provides `null`, since Solid throws on reading an `undefined` value.
 */
export const SelectFilterProviderContext =
  createOptionalContext<SelectFilterProviderContext | null>();

export function useSelectFilterProviderContext(): SelectFilterProviderContext | undefined {
  return useOptionalContext(SelectFilterProviderContext) ?? undefined;
}
