import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Toggle as ToggleImpl } from './Toggle';

/**
 * A two-state button that can be on or off.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toggle](https://base-ui.com/react/components/toggle)
 */
export function Toggle<Value extends string>(props: ToggleImpl.Props<Value>): JSX.Element;
export function Toggle<Tag extends IntrinsicTag, Value extends string>(
  props: PolymorphicTagProps<ToggleImpl.Props<Value>, 'button', Tag>,
): JSX.Element;
export function Toggle(props: any): JSX.Element {
  return ToggleImpl(props);
}
export declare namespace Toggle {
  export import State = ToggleImpl.State;
  export import Props = ToggleImpl.Props;
  export import ChangeEventReason = ToggleImpl.ChangeEventReason;
  export import ChangeEventDetails = ToggleImpl.ChangeEventDetails;
}

export type * from './Toggle';

export * as ToggleDataAttributes from './ToggleDataAttributes';
