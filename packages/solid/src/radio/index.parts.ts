import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { RadioRoot as RadioRootImpl } from './root/RadioRoot';
import { RadioIndicator as RadioIndicatorImpl } from './indicator/RadioIndicator';

/**
 * Represents the radio button itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio-group)
 */
export function Root<Value>(props: RadioRootImpl.Props<Value>): JSX.Element;
export function Root<Tag extends IntrinsicTag, Value>(
  props: PolymorphicTagProps<RadioRootImpl.Props<Value>, 'span', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return RadioRootImpl(props);
}
export declare namespace Root {
  export import State = RadioRootImpl.State;
  export import Props = RadioRootImpl.Props;
}

/**
 * Indicates whether the radio button is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio-group)
 */
export function Indicator(props: Parameters<typeof RadioIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof RadioIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return RadioIndicatorImpl(props);
}
export declare namespace Indicator {
  export import Props = RadioIndicatorImpl.Props;
  export import State = RadioIndicatorImpl.State;
}
