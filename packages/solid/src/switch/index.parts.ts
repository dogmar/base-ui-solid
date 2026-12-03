import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { SwitchRoot as SwitchRootImpl } from './root/SwitchRoot';
import { SwitchThumb as SwitchThumbImpl } from './thumb/SwitchThumb';

/**
 * Represents the switch itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export function Root(props: Parameters<typeof SwitchRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SwitchRootImpl>[0], 'span', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return SwitchRootImpl(props);
}
export declare namespace Root {
  export import State = SwitchRootImpl.State;
  export import Props = SwitchRootImpl.Props;
  export import ChangeEventReason = SwitchRootImpl.ChangeEventReason;
  export import ChangeEventDetails = SwitchRootImpl.ChangeEventDetails;
}

/**
 * The movable part of the switch that indicates whether the switch is on or off.
 * Renders a `<span>`.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export function Thumb(props: Parameters<typeof SwitchThumbImpl>[0]): JSX.Element;
export function Thumb<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SwitchThumbImpl>[0], 'span', Tag>,
): JSX.Element;
export function Thumb(props: any): JSX.Element {
  return SwitchThumbImpl(props);
}
export declare namespace Thumb {
  export import Props = SwitchThumbImpl.Props;
  export import State = SwitchThumbImpl.State;
}
