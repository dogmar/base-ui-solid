import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { NumberFieldRoot as NumberFieldRootImpl } from './root/NumberFieldRoot';

/**
 * Groups all parts of the number field and manages its state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function Root(props: Parameters<typeof NumberFieldRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return NumberFieldRootImpl(props);
}
export declare namespace Root {
  export import State = NumberFieldRootImpl.State;
  export import Props = NumberFieldRootImpl.Props;
  export import ChangeEventReason = NumberFieldRootImpl.ChangeEventReason;
  export import ChangeEventDetails = NumberFieldRootImpl.ChangeEventDetails;
  export import CommitEventReason = NumberFieldRootImpl.CommitEventReason;
  export import CommitEventDetails = NumberFieldRootImpl.CommitEventDetails;
}
import { NumberFieldGroup as NumberFieldGroupImpl } from './group/NumberFieldGroup';

/**
 * Groups the input with the increment and decrement buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function Group(props: Parameters<typeof NumberFieldGroupImpl>[0]): JSX.Element;
export function Group<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Group(props: any): JSX.Element {
  return NumberFieldGroupImpl(props);
}
export declare namespace Group {
  export import State = NumberFieldGroupImpl.State;
  export import Props = NumberFieldGroupImpl.Props;
}
import { NumberFieldIncrement as NumberFieldIncrementImpl } from './increment/NumberFieldIncrement';

/**
 * A stepper button that increases the field value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function Increment(props: Parameters<typeof NumberFieldIncrementImpl>[0]): JSX.Element;
export function Increment<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldIncrementImpl>[0], 'button', Tag>,
): JSX.Element;
export function Increment(props: any): JSX.Element {
  return NumberFieldIncrementImpl(props);
}
export declare namespace Increment {
  export import State = NumberFieldIncrementImpl.State;
  export import Props = NumberFieldIncrementImpl.Props;
}
import { NumberFieldDecrement as NumberFieldDecrementImpl } from './decrement/NumberFieldDecrement';

/**
 * A stepper button that decreases the field value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function Decrement(props: Parameters<typeof NumberFieldDecrementImpl>[0]): JSX.Element;
export function Decrement<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldDecrementImpl>[0], 'button', Tag>,
): JSX.Element;
export function Decrement(props: any): JSX.Element {
  return NumberFieldDecrementImpl(props);
}
export declare namespace Decrement {
  export import State = NumberFieldDecrementImpl.State;
  export import Props = NumberFieldDecrementImpl.Props;
}
import { NumberFieldInput as NumberFieldInputImpl } from './input/NumberFieldInput';

/**
 * The native input control in the number field.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function Input(props: Parameters<typeof NumberFieldInputImpl>[0]): JSX.Element;
export function Input<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldInputImpl>[0], 'input', Tag>,
): JSX.Element;
export function Input(props: any): JSX.Element {
  return NumberFieldInputImpl(props);
}
export declare namespace Input {
  export import State = NumberFieldInputImpl.State;
  export import Props = NumberFieldInputImpl.Props;
}
import { NumberFieldScrubArea as NumberFieldScrubAreaImpl } from './scrub-area/NumberFieldScrubArea';

/**
 * An interactive area where the user can click and drag to change the field value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function ScrubArea(props: Parameters<typeof NumberFieldScrubAreaImpl>[0]): JSX.Element;
export function ScrubArea<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldScrubAreaImpl>[0], 'span', Tag>,
): JSX.Element;
export function ScrubArea(props: any): JSX.Element {
  return NumberFieldScrubAreaImpl(props);
}
export declare namespace ScrubArea {
  export import State = NumberFieldScrubAreaImpl.State;
  export import Props = NumberFieldScrubAreaImpl.Props;
}
import { NumberFieldScrubAreaCursor as NumberFieldScrubAreaCursorImpl } from './scrub-area-cursor/NumberFieldScrubAreaCursor';

/**
 * A custom element to display instead of the native cursor while using the scrub area.
 * Renders a `<span>` element.
 *
 * This component uses the [Pointer Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Pointer_Lock_API), which may prompt the browser to display a related notification. It is disabled
 * in Safari to avoid a layout shift that this notification causes there.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function ScrubAreaCursor(
  props: Parameters<typeof NumberFieldScrubAreaCursorImpl>[0],
): JSX.Element;
export function ScrubAreaCursor<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NumberFieldScrubAreaCursorImpl>[0], 'span', Tag>,
): JSX.Element;
export function ScrubAreaCursor(props: any): JSX.Element {
  return NumberFieldScrubAreaCursorImpl(props);
}
export declare namespace ScrubAreaCursor {
  export import State = NumberFieldScrubAreaCursorImpl.State;
  export import Props = NumberFieldScrubAreaCursorImpl.Props;
}
