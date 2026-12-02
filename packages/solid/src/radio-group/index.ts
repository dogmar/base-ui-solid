import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { RadioGroup as RadioGroupImpl } from './RadioGroup';

/**
 * Provides shared state to a series of radio buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Radio Group](https://base-ui.com/react/components/radio-group)
 */
export function RadioGroup<Value>(props: RadioGroupImpl.Props<Value>): JSX.Element;
export function RadioGroup<Tag extends IntrinsicTag, Value>(
  props: PolymorphicTagProps<RadioGroupImpl.Props<Value>, 'div', Tag>,
): JSX.Element;
export function RadioGroup(props: any): JSX.Element {
  return RadioGroupImpl(props);
}
export declare namespace RadioGroup {
  export import State = RadioGroupImpl.State;
  export import Props = RadioGroupImpl.Props;
  export import ChangeEventReason = RadioGroupImpl.ChangeEventReason;
  export import ChangeEventDetails = RadioGroupImpl.ChangeEventDetails;
}

export type * from './RadioGroup';

export * as RadioGroupDataAttributes from './RadioGroupDataAttributes';
