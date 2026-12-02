import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { ProgressRoot as ProgressRootImpl } from './root/ProgressRoot';
import { ProgressTrack as ProgressTrackImpl } from './track/ProgressTrack';
import { ProgressIndicator as ProgressIndicatorImpl } from './indicator/ProgressIndicator';
import { ProgressValue as ProgressValueImpl } from './value/ProgressValue';
import { ProgressLabel as ProgressLabelImpl } from './label/ProgressLabel';

/**
 * Groups all parts of the progress bar and provides the task completion status to screen readers.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function Root(props: Parameters<typeof ProgressRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ProgressRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return ProgressRootImpl(props);
}
export declare namespace Root {
  export import State = ProgressRootImpl.State;
  export import Props = ProgressRootImpl.Props;
}

/**
 * Contains the progress bar indicator.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function Track(props: Parameters<typeof ProgressTrackImpl>[0]): JSX.Element;
export function Track<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ProgressTrackImpl>[0], 'div', Tag>,
): JSX.Element;
export function Track(props: any): JSX.Element {
  return ProgressTrackImpl(props);
}
export declare namespace Track {
  export import State = ProgressTrackImpl.State;
  export import Props = ProgressTrackImpl.Props;
}

/**
 * Visualizes the completion status of the task.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function Indicator(props: Parameters<typeof ProgressIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ProgressIndicatorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return ProgressIndicatorImpl(props);
}
export declare namespace Indicator {
  export import State = ProgressIndicatorImpl.State;
  export import Props = ProgressIndicatorImpl.Props;
}

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function Value(props: Parameters<typeof ProgressValueImpl>[0]): JSX.Element;
export function Value<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ProgressValueImpl>[0], 'span', Tag>,
): JSX.Element;
export function Value(props: any): JSX.Element {
  return ProgressValueImpl(props);
}
export declare namespace Value {
  export import State = ProgressValueImpl.State;
  export import Props = ProgressValueImpl.Props;
}

/**
 * An accessible label for the progress bar.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function Label(props: Parameters<typeof ProgressLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ProgressLabelImpl>[0], 'span', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return ProgressLabelImpl(props);
}
export declare namespace Label {
  export import State = ProgressLabelImpl.State;
  export import Props = ProgressLabelImpl.Props;
}

export type { ProgressStatus as Status } from './root/ProgressRoot';
