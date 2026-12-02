import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Separator as SeparatorImpl } from './Separator';

/**
 * A separator element accessible to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Separator](https://base-ui.com/react/components/separator)
 */
export function Separator(props: Parameters<typeof SeparatorImpl>[0]): JSX.Element;
export function Separator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SeparatorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Separator(props: any): JSX.Element {
  return SeparatorImpl(props);
}
export declare namespace Separator {
  export import Props = SeparatorImpl.Props;
  export import State = SeparatorImpl.State;
}
export type { SeparatorProps, SeparatorState } from './Separator';

export * as SeparatorDataAttributes from './SeparatorDataAttributes';
