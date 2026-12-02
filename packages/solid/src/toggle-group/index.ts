import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { ToggleGroup as ToggleGroupImpl } from './ToggleGroup';

/**
 * Provides a shared state to a series of toggle buttons.
 *
 * Documentation: [Base UI Toggle Group](https://base-ui.com/react/components/toggle-group)
 */
export function ToggleGroup<Value extends string>(props: ToggleGroupImpl.Props<Value>): JSX.Element;
export function ToggleGroup<Tag extends IntrinsicTag, Value extends string>(
  props: PolymorphicTagProps<ToggleGroupImpl.Props<Value>, 'div', Tag>,
): JSX.Element;
export function ToggleGroup(props: any): JSX.Element {
  return ToggleGroupImpl(props);
}
export declare namespace ToggleGroup {
  export import State = ToggleGroupImpl.State;
  export import Props = ToggleGroupImpl.Props;
  export import ChangeEventReason = ToggleGroupImpl.ChangeEventReason;
  export import ChangeEventDetails = ToggleGroupImpl.ChangeEventDetails;
}

export type * from './ToggleGroup';

export * as ToggleGroupDataAttributes from './ToggleGroupDataAttributes';
