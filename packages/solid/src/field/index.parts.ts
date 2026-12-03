import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { FieldRoot as FieldRootImpl } from './root/FieldRoot';
import { FieldLabel as FieldLabelImpl } from './label/FieldLabel';
import { FieldError as FieldErrorImpl } from './error/FieldError';
import { FieldDescription as FieldDescriptionImpl } from './description/FieldDescription';
import { FieldControl as FieldControlImpl } from './control/FieldControl';
import { FieldItem as FieldItemImpl } from './item/FieldItem';

/**
 * Groups all parts of the field.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Root(props: Parameters<typeof FieldRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return FieldRootImpl(props);
}
export declare namespace Root {
  export import State = FieldRootImpl.State;
  export import Props = FieldRootImpl.Props;
  export import Actions = FieldRootImpl.Actions;
}

/**
 * An accessible label that is automatically associated with the field control.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Label(props: Parameters<typeof FieldLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldLabelImpl>[0], 'label', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return FieldLabelImpl(props);
}
export declare namespace Label {
  export import State = FieldLabelImpl.State;
  export import Props = FieldLabelImpl.Props;
}

/**
 * An error message displayed if the field control fails validation.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Error(props: Parameters<typeof FieldErrorImpl>[0]): JSX.Element;
export function Error<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldErrorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Error(props: any): JSX.Element {
  return FieldErrorImpl(props);
}
export declare namespace Error {
  export import State = FieldErrorImpl.State;
  export import Props = FieldErrorImpl.Props;
}

/**
 * A paragraph with additional information about the field.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Description(props: Parameters<typeof FieldDescriptionImpl>[0]): JSX.Element;
export function Description<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldDescriptionImpl>[0], 'p', Tag>,
): JSX.Element;
export function Description(props: any): JSX.Element {
  return FieldDescriptionImpl(props);
}
export declare namespace Description {
  export import State = FieldDescriptionImpl.State;
  export import Props = FieldDescriptionImpl.Props;
}

/**
 * The form control to label and validate.
 * Renders an `<input>` element.
 *
 * You can omit this part and use any Base UI input component instead. For example,
 * [Input](https://base-ui.com/react/components/input), [Checkbox](https://base-ui.com/react/components/checkbox),
 * or [Select](https://base-ui.com/react/components/select), among others, will work with Field out of the box.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Control(props: Parameters<typeof FieldControlImpl>[0]): JSX.Element;
export function Control<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldControlImpl>[0], 'input', Tag>,
): JSX.Element;
export function Control(props: any): JSX.Element {
  return FieldControlImpl(props);
}
export declare namespace Control {
  export import State = FieldControlImpl.State;
  export import Props = FieldControlImpl.Props;
  export import ChangeEventReason = FieldControlImpl.ChangeEventReason;
  export import ChangeEventDetails = FieldControlImpl.ChangeEventDetails;
}
export { FieldValidity as Validity } from './validity/FieldValidity';

/**
 * Groups individual items in a checkbox group or radio group with a label and description.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function Item(props: Parameters<typeof FieldItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return FieldItemImpl(props);
}
export declare namespace Item {
  export import State = FieldItemImpl.State;
  export import Props = FieldItemImpl.Props;
}

export type { FieldValidityData as ValidityData } from './root/FieldRoot';
