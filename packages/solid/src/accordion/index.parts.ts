import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { AccordionRoot as AccordionRootImpl } from './root/AccordionRoot';
import { AccordionItem as AccordionItemImpl } from './item/AccordionItem';
import { AccordionHeader as AccordionHeaderImpl } from './header/AccordionHeader';
import { AccordionTrigger as AccordionTriggerImpl } from './trigger/AccordionTrigger';
import { AccordionPanel as AccordionPanelImpl } from './panel/AccordionPanel';

/**
 * Groups all parts of the accordion.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function Root<Value = any>(props: AccordionRootImpl.Props<Value>): JSX.Element;
export function Root<Tag extends IntrinsicTag, Value = any>(
  props: PolymorphicTagProps<AccordionRootImpl.Props<Value>, 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return AccordionRootImpl(props);
}
export declare namespace Root {
  export import Value = AccordionRootImpl.Value;
  export import State = AccordionRootImpl.State;
  export import Props = AccordionRootImpl.Props;
  export import ChangeEventReason = AccordionRootImpl.ChangeEventReason;
  export import ChangeEventDetails = AccordionRootImpl.ChangeEventDetails;
}

/**
 * Groups an accordion header with the corresponding panel.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function Item(props: Parameters<typeof AccordionItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AccordionItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return AccordionItemImpl(props);
}
export declare namespace Item {
  export import State = AccordionItemImpl.State;
  export import Props = AccordionItemImpl.Props;
  export import ChangeEventReason = AccordionItemImpl.ChangeEventReason;
  export import ChangeEventDetails = AccordionItemImpl.ChangeEventDetails;
}

/**
 * A heading that labels the corresponding panel.
 * Renders an `<h3>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function Header(props: Parameters<typeof AccordionHeaderImpl>[0]): JSX.Element;
export function Header<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AccordionHeaderImpl>[0], 'h3', Tag>,
): JSX.Element;
export function Header(props: any): JSX.Element {
  return AccordionHeaderImpl(props);
}
export declare namespace Header {
  export import State = AccordionHeaderImpl.State;
  export import Props = AccordionHeaderImpl.Props;
}

/**
 * A button that opens and closes the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function Trigger(props: Parameters<typeof AccordionTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AccordionTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return AccordionTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = AccordionTriggerImpl.State;
  export import Props = AccordionTriggerImpl.Props;
}

/**
 * A collapsible panel with the accordion item contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function Panel(props: Parameters<typeof AccordionPanelImpl>[0]): JSX.Element;
export function Panel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AccordionPanelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Panel(props: any): JSX.Element {
  return AccordionPanelImpl(props);
}
export declare namespace Panel {
  export import State = AccordionPanelImpl.State;
  export import Props = AccordionPanelImpl.Props;
}
