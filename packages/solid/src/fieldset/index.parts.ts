import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { FieldsetRoot as FieldsetRootImpl } from './root/FieldsetRoot';

/**
 * Groups a shared legend with related controls.
 * Renders a `<fieldset>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function Root(props: Parameters<typeof FieldsetRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldsetRootImpl>[0], 'fieldset', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return FieldsetRootImpl(props);
}
export declare namespace Root {
  export import State = FieldsetRootImpl.State;
  export import Props = FieldsetRootImpl.Props;
}
import { FieldsetLegend as FieldsetLegendImpl } from './legend/FieldsetLegend';

/**
 * An accessible label that is automatically associated with the fieldset.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Fieldset](https://base-ui.com/react/components/fieldset)
 */
export function Legend(props: Parameters<typeof FieldsetLegendImpl>[0]): JSX.Element;
export function Legend<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof FieldsetLegendImpl>[0], 'div', Tag>,
): JSX.Element;
export function Legend(props: any): JSX.Element {
  return FieldsetLegendImpl(props);
}
export declare namespace Legend {
  export import State = FieldsetLegendImpl.State;
  export import Props = FieldsetLegendImpl.Props;
}
