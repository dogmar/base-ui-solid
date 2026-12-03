import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { CollapsibleRoot as CollapsibleRootImpl } from './root/CollapsibleRoot';
import { CollapsibleTrigger as CollapsibleTriggerImpl } from './trigger/CollapsibleTrigger';
import { CollapsiblePanel as CollapsiblePanelImpl } from './panel/CollapsiblePanel';

/**
 * Groups all parts of the collapsible.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function Root(props: Parameters<typeof CollapsibleRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CollapsibleRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return CollapsibleRootImpl(props);
}
export declare namespace Root {
  export import State = CollapsibleRootImpl.State;
  export import Props = CollapsibleRootImpl.Props;
  export import ChangeEventReason = CollapsibleRootImpl.ChangeEventReason;
  export import ChangeEventDetails = CollapsibleRootImpl.ChangeEventDetails;
}

/**
 * A button that opens and closes the collapsible panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function Trigger(props: Parameters<typeof CollapsibleTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CollapsibleTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return CollapsibleTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = CollapsibleTriggerImpl.State;
  export import Props = CollapsibleTriggerImpl.Props;
}

/**
 * A panel with the collapsible contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function Panel(props: Parameters<typeof CollapsiblePanelImpl>[0]): JSX.Element;
export function Panel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof CollapsiblePanelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Panel(props: any): JSX.Element {
  return CollapsiblePanelImpl(props);
}
export declare namespace Panel {
  export import State = CollapsiblePanelImpl.State;
  export import Props = CollapsiblePanelImpl.Props;
}
