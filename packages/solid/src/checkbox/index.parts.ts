import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { CheckboxRoot as CheckboxRootImpl } from './root/CheckboxRoot';
import { CheckboxIndicator as CheckboxIndicatorImpl } from './indicator/CheckboxIndicator';

/**
 * Represents the checkbox itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export function Root(props: Parameters<typeof CheckboxRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CheckboxRootImpl>[0], 'span', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return CheckboxRootImpl(props);
}
export declare namespace Root {
  export import State = CheckboxRootImpl.State;
  export import Props = CheckboxRootImpl.Props;
  export import ChangeEventReason = CheckboxRootImpl.ChangeEventReason;
  export import ChangeEventDetails = CheckboxRootImpl.ChangeEventDetails;
}

/**
 * Indicates whether the checkbox is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export function Indicator(props: Parameters<typeof CheckboxIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CheckboxIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return CheckboxIndicatorImpl(props);
}
export declare namespace Indicator {
  export import State = CheckboxIndicatorImpl.State;
  export import Props = CheckboxIndicatorImpl.Props;
}
