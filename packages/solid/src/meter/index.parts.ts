import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { MeterRoot as MeterRootImpl } from './root/MeterRoot';

/**
 * Groups all parts of the meter and provides the value for screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function Root(props: Parameters<typeof MeterRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MeterRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return MeterRootImpl(props);
}
export declare namespace Root {
  export import State = MeterRootImpl.State;
  export import Props = MeterRootImpl.Props;
}
import { MeterTrack as MeterTrackImpl } from './track/MeterTrack';

/**
 * Contains the meter indicator and represents the entire range of the meter.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function Track(props: Parameters<typeof MeterTrackImpl>[0]): JSX.Element;
export function Track<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MeterTrackImpl>[0], 'div', Tag>,
): JSX.Element;
export function Track(props: any): JSX.Element {
  return MeterTrackImpl(props);
}
export declare namespace Track {
  export import State = MeterTrackImpl.State;
  export import Props = MeterTrackImpl.Props;
}
import { MeterIndicator as MeterIndicatorImpl } from './indicator/MeterIndicator';

/**
 * Visualizes the position of the value along the range.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function Indicator(props: Parameters<typeof MeterIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MeterIndicatorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return MeterIndicatorImpl(props);
}
export declare namespace Indicator {
  export import State = MeterIndicatorImpl.State;
  export import Props = MeterIndicatorImpl.Props;
}
import { MeterValue as MeterValueImpl } from './value/MeterValue';

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function Value(props: Parameters<typeof MeterValueImpl>[0]): JSX.Element;
export function Value<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MeterValueImpl>[0], 'span', Tag>,
): JSX.Element;
export function Value(props: any): JSX.Element {
  return MeterValueImpl(props);
}
export declare namespace Value {
  export import State = MeterValueImpl.State;
  export import Props = MeterValueImpl.Props;
}
import { MeterLabel as MeterLabelImpl } from './label/MeterLabel';

/**
 * An accessible label for the meter.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function Label(props: Parameters<typeof MeterLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MeterLabelImpl>[0], 'span', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return MeterLabelImpl(props);
}
export declare namespace Label {
  export import State = MeterLabelImpl.State;
  export import Props = MeterLabelImpl.Props;
}
