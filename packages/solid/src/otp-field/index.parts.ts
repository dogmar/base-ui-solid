import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { OTPFieldRoot as OTPFieldRootImpl } from './root/OTPFieldRoot';

/**
 * Groups all OTP field parts and manages their state.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function Root(props: Parameters<typeof OTPFieldRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof OTPFieldRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return OTPFieldRootImpl(props);
}
export declare namespace Root {
  export import State = OTPFieldRootImpl.State;
  export import Props = OTPFieldRootImpl.Props;
  export import ValidationType = OTPFieldRootImpl.ValidationType;
  export import ChangeEventReason = OTPFieldRootImpl.ChangeEventReason;
  export import ChangeEventDetails = OTPFieldRootImpl.ChangeEventDetails;
  export import InvalidEventReason = OTPFieldRootImpl.InvalidEventReason;
  export import InvalidEventDetails = OTPFieldRootImpl.InvalidEventDetails;
  export import CompleteEventReason = OTPFieldRootImpl.CompleteEventReason;
  export import CompleteEventDetails = OTPFieldRootImpl.CompleteEventDetails;
}
import { OTPFieldInput as OTPFieldInputImpl } from './input/OTPFieldInput';

/**
 * An individual OTP character input.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function Input(props: Parameters<typeof OTPFieldInputImpl>[0]): JSX.Element;
export function Input<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof OTPFieldInputImpl>[0], 'input', Tag>,
): JSX.Element;
export function Input(props: any): JSX.Element {
  return OTPFieldInputImpl(props);
}
export declare namespace Input {
  export import State = OTPFieldInputImpl.State;
  export import Props = OTPFieldInputImpl.Props;
}
export { Separator } from '../separator/Separator';
