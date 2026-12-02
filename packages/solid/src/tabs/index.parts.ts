import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { TabsRoot as TabsRootImpl } from './root/TabsRoot';

/**
 * Groups the tabs and the corresponding panels.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function Root(props: Parameters<typeof TabsRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TabsRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return TabsRootImpl(props);
}
export declare namespace Root {
  export import State = TabsRootImpl.State;
  export import Props = TabsRootImpl.Props;
  export import Orientation = TabsRootImpl.Orientation;
  export import ChangeEventReason = TabsRootImpl.ChangeEventReason;
  export import ChangeEventDetails = TabsRootImpl.ChangeEventDetails;
}
import { TabsTab as TabsTabImpl } from './tab/TabsTab';

/**
 * An individual interactive tab button that toggles the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function Tab(props: Parameters<typeof TabsTabImpl>[0]): JSX.Element;
export function Tab<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TabsTabImpl>[0], 'button', Tag>,
): JSX.Element;
export function Tab(props: any): JSX.Element {
  return TabsTabImpl(props);
}
export declare namespace Tab {
  export import Value = TabsTabImpl.Value;
  export import ActivationDirection = TabsTabImpl.ActivationDirection;
  export import Position = TabsTabImpl.Position;
  export import Size = TabsTabImpl.Size;
  export import Metadata = TabsTabImpl.Metadata;
  export import State = TabsTabImpl.State;
  export import Props = TabsTabImpl.Props;
}
import { TabsIndicator as TabsIndicatorImpl } from './indicator/TabsIndicator';

/**
 * A visual indicator that can be styled to match the position of the currently active tab.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function Indicator(props: Parameters<typeof TabsIndicatorImpl>[0]): JSX.Element;
export function Indicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TabsIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function Indicator(props: any): JSX.Element {
  return TabsIndicatorImpl(props);
}
export declare namespace Indicator {
  export import State = TabsIndicatorImpl.State;
  export import Props = TabsIndicatorImpl.Props;
}
import { TabsPanel as TabsPanelImpl } from './panel/TabsPanel';

/**
 * A panel displayed when the corresponding tab is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function Panel(props: Parameters<typeof TabsPanelImpl>[0]): JSX.Element;
export function Panel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TabsPanelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Panel(props: any): JSX.Element {
  return TabsPanelImpl(props);
}
export declare namespace Panel {
  export import Metadata = TabsPanelImpl.Metadata;
  export import State = TabsPanelImpl.State;
  export import Props = TabsPanelImpl.Props;
}
import { TabsList as TabsListImpl } from './list/TabsList';

/**
 * Groups the individual tab buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function List(props: Parameters<typeof TabsListImpl>[0]): JSX.Element;
export function List<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TabsListImpl>[0], 'div', Tag>,
): JSX.Element;
export function List(props: any): JSX.Element {
  return TabsListImpl(props);
}
export declare namespace List {
  export import State = TabsListImpl.State;
  export import Props = TabsListImpl.Props;
}
