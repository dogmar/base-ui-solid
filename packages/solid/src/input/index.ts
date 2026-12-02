import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Input as InputImpl } from './Input';

/**
 * A native input element that automatically works with [Field](https://base-ui.com/react/components/field).
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Input](https://base-ui.com/react/components/input)
 */
export function Input(props: Parameters<typeof InputImpl>[0]): JSX.Element;
export function Input<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof InputImpl>[0], 'input', Tag>,
): JSX.Element;
export function Input(props: any): JSX.Element {
  return InputImpl(props);
}
export declare namespace Input {
  export import Props = InputImpl.Props;
  export import State = InputImpl.State;
  export import ChangeEventReason = InputImpl.ChangeEventReason;
  export import ChangeEventDetails = InputImpl.ChangeEventDetails;
}

export type * from './Input';

export * as InputDataAttributes from './InputDataAttributes';
