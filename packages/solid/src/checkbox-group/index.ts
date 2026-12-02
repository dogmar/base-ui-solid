import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { CheckboxGroup as CheckboxGroupImpl } from './CheckboxGroup';

/**
 * Provides a shared state to a series of checkboxes.
 *
 * Documentation: [Base UI Checkbox Group](https://base-ui.com/react/components/checkbox-group)
 */
export function CheckboxGroup(props: Parameters<typeof CheckboxGroupImpl>[0]): JSX.Element;
export function CheckboxGroup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CheckboxGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function CheckboxGroup(props: any): JSX.Element {
  return CheckboxGroupImpl(props);
}
export declare namespace CheckboxGroup {
  export import State = CheckboxGroupImpl.State;
  export import Props = CheckboxGroupImpl.Props;
  export import ChangeEventReason = CheckboxGroupImpl.ChangeEventReason;
  export import ChangeEventDetails = CheckboxGroupImpl.ChangeEventDetails;
}
export type * from './CheckboxGroup';

export * as CheckboxGroupDataAttributes from './CheckboxGroupDataAttributes';
