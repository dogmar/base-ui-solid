import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Button as ButtonImpl } from './Button';

/**
 * A button component that can be used to trigger actions.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Button](https://base-ui.com/react/components/button)
 */
export function Button(props: Parameters<typeof ButtonImpl>[0]): JSX.Element;
export function Button<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ButtonImpl>[0], 'button', Tag>,
): JSX.Element;
export function Button(props: any): JSX.Element {
  return ButtonImpl(props);
}
export declare namespace Button {
  export import State = ButtonImpl.State;
  export import Props = ButtonImpl.Props;
}

export type * from './Button';

export * as ButtonDataAttributes from './ButtonDataAttributes';
