import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Form as FormImpl } from './Form';

/**
 * A native form element with consolidated error handling.
 * Renders a `<form>` element.
 *
 * Documentation: [Base UI Form](https://base-ui.com/react/components/form)
 */
export function Form<FormValues extends Record<string, any> = Record<string, any>>(
  props: FormImpl.Props<FormValues>,
): JSX.Element;
export function Form<
  Tag extends IntrinsicTag,
  FormValues extends Record<string, any> = Record<string, any>,
>(props: PolymorphicTagProps<FormImpl.Props<FormValues>, 'form', Tag>): JSX.Element;
export function Form(props: any): JSX.Element {
  return FormImpl(props);
}
export declare namespace Form {
  export import Props = FormImpl.Props;
  export import State = FormImpl.State;
  export import Actions = FormImpl.Actions;
  export import ValidationMode = FormImpl.ValidationMode;
  export import SubmitEventReason = FormImpl.SubmitEventReason;
  export import SubmitEventDetails = FormImpl.SubmitEventDetails;
  export import Values = FormImpl.Values;
}

export type * from './Form';
