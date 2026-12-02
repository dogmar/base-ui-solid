import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { SliderRoot as SliderRootImpl } from './root/SliderRoot';

/**
 * Groups all parts of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Root<Value extends number | readonly number[]>(
  props: SliderRootImpl.Props<Value>,
): JSX.Element;
export function Root<Tag extends IntrinsicTag, Value extends number | readonly number[]>(
  props: PolymorphicTagProps<SliderRootImpl.Props<Value>, 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return SliderRootImpl(props);
}
export declare namespace Root {
  export import State = SliderRootImpl.State;
  export import Props = SliderRootImpl.Props;
  export import ChangeEventReason = SliderRootImpl.ChangeEventReason;
  export import ChangeEventDetails = SliderRootImpl.ChangeEventDetails;
  export import CommitEventReason = SliderRootImpl.CommitEventReason;
  export import CommitEventDetails = SliderRootImpl.CommitEventDetails;
}
import { SliderLabel as SliderLabelImpl } from './label/SliderLabel';

/**
 * An accessible label that is automatically associated with the slider thumbs.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Label(props: Parameters<typeof SliderLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return SliderLabelImpl(props);
}
export declare namespace Label {
  export import State = SliderLabelImpl.State;
  export import Props = SliderLabelImpl.Props;
}
import { SliderValue as SliderValueImpl } from './value/SliderValue';

/**
 * Displays the current value of the slider as text.
 * Renders an `<output>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Value(props: Parameters<typeof SliderValueImpl>[0]): JSX.Element;
export function Value<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderValueImpl>[0], 'output', Tag>,
): JSX.Element;
export function Value(props: any): JSX.Element {
  return SliderValueImpl(props);
}
export declare namespace Value {
  export import State = SliderValueImpl.State;
  export import Props = SliderValueImpl.Props;
}
import { SliderControl as SliderControlImpl } from './control/SliderControl';

/**
 * The clickable, interactive part of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Control(props: Parameters<typeof SliderControlImpl>[0]): JSX.Element;
export function Control<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderControlImpl>[0], 'div', Tag>,
): JSX.Element;
export function Control(props: any): JSX.Element {
  return SliderControlImpl(props);
}
export declare namespace Control {
  export import State = SliderControlImpl.State;
  export import Props = SliderControlImpl.Props;
}
import { SliderTrack as SliderTrackImpl } from './track/SliderTrack';

/**
 * Contains the slider indicator and represents the entire range of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Track(props: Parameters<typeof SliderTrackImpl>[0]): JSX.Element;
export function Track<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderTrackImpl>[0], 'div', Tag>,
): JSX.Element;
export function Track(props: any): JSX.Element {
  return SliderTrackImpl(props);
}
export declare namespace Track {
  export import State = SliderTrackImpl.State;
  export import Props = SliderTrackImpl.Props;
}
import { SliderThumb as SliderThumbImpl } from './thumb/SliderThumb';

/**
 * The draggable part of the slider at the tip of the indicator.
 * Renders a `<div>` element and a nested `<input type="range">`.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Thumb(props: Parameters<typeof SliderThumbImpl>[0]): JSX.Element;
export function Thumb<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderThumbImpl>[0], 'div', Tag>,
): JSX.Element;
export function Thumb(props: any): JSX.Element {
  return SliderThumbImpl(props);
}
export declare namespace Thumb {
  export import State = SliderThumbImpl.State;
  export import Props = SliderThumbImpl.Props;
}
import { SliderIndicator as SliderIndicatorImpl } from './indicator/SliderIndicator';

/**
 * Visualizes the current value of the slider.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Slider](https://base-ui.com/react/components/slider)
 */
export function Indicator(props: Parameters<typeof SliderIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SliderIndicatorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return SliderIndicatorImpl(props);
}
export declare namespace Indicator {
  export import State = SliderIndicatorImpl.State;
  export import Props = SliderIndicatorImpl.Props;
}
