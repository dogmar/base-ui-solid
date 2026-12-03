import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { NavigationMenuRoot as NavigationMenuRootImpl } from './root/NavigationMenuRoot';
import { NavigationMenuList as NavigationMenuListImpl } from './list/NavigationMenuList';
import { NavigationMenuItem as NavigationMenuItemImpl } from './item/NavigationMenuItem';
import { NavigationMenuContent as NavigationMenuContentImpl } from './content/NavigationMenuContent';
import { NavigationMenuTrigger as NavigationMenuTriggerImpl } from './trigger/NavigationMenuTrigger';
import { NavigationMenuPortal as NavigationMenuPortalImpl } from './portal/NavigationMenuPortal';
import { NavigationMenuPositioner as NavigationMenuPositionerImpl } from './positioner/NavigationMenuPositioner';
import { NavigationMenuViewport as NavigationMenuViewportImpl } from './viewport/NavigationMenuViewport';
import { NavigationMenuBackdrop as NavigationMenuBackdropImpl } from './backdrop/NavigationMenuBackdrop';
import { NavigationMenuPopup as NavigationMenuPopupImpl } from './popup/NavigationMenuPopup';
import { NavigationMenuArrow as NavigationMenuArrowImpl } from './arrow/NavigationMenuArrow';
import { NavigationMenuLink as NavigationMenuLinkImpl } from './link/NavigationMenuLink';
import { NavigationMenuIcon as NavigationMenuIconImpl } from './icon/NavigationMenuIcon';

/**
 * Groups all parts of the navigation menu.
 * Renders a `<nav>` element at the root, or `<div>` element when nested.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Root<Value = any>(props: NavigationMenuRootImpl.Props<Value>): JSX.Element;
export function Root<Tag extends IntrinsicTag, Value = any>(
  props: PolymorphicTagProps<NavigationMenuRootImpl.Props<Value>, 'nav', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return NavigationMenuRootImpl(props);
}
export declare namespace Root {
  export import State = NavigationMenuRootImpl.State;
  export import Props = NavigationMenuRootImpl.Props;
  export import Value = NavigationMenuRootImpl.Value;
  export import Actions = NavigationMenuRootImpl.Actions;
  export import ChangeEventReason = NavigationMenuRootImpl.ChangeEventReason;
  export import ChangeEventDetails = NavigationMenuRootImpl.ChangeEventDetails;
}

/**
 * Contains a list of navigation menu items.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function List(props: Parameters<typeof NavigationMenuListImpl>[0]): JSX.Element;
export function List<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuListImpl>[0], 'ul', Tag>,
): JSX.Element;
export function List(props: any): JSX.Element {
  return NavigationMenuListImpl(props);
}
export declare namespace List {
  export import State = NavigationMenuListImpl.State;
  export import Props = NavigationMenuListImpl.Props;
}

/**
 * An individual navigation menu item.
 * Renders a `<li>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Item(props: Parameters<typeof NavigationMenuItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuItemImpl>[0], 'li', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return NavigationMenuItemImpl(props);
}
export declare namespace Item {
  export import State = NavigationMenuItemImpl.State;
  export import Props = NavigationMenuItemImpl.Props;
}

/**
 * A container for the content of the navigation menu item that is moved into the popup
 * when the item is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Content(props: Parameters<typeof NavigationMenuContentImpl>[0]): JSX.Element;
export function Content<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuContentImpl>[0], 'div', Tag>,
): JSX.Element;
export function Content(props: any): JSX.Element {
  return NavigationMenuContentImpl(props);
}
export declare namespace Content {
  export import State = NavigationMenuContentImpl.State;
  export import Props = NavigationMenuContentImpl.Props;
}

/**
 * Opens the navigation menu popup when hovered or clicked, revealing the
 * associated content.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Trigger(props: Parameters<typeof NavigationMenuTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return NavigationMenuTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = NavigationMenuTriggerImpl.State;
  export import Props = NavigationMenuTriggerImpl.Props;
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Portal(props: Parameters<typeof NavigationMenuPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return NavigationMenuPortalImpl(props);
}
export declare namespace Portal {
  export import State = NavigationMenuPortalImpl.State;
  export import Props = NavigationMenuPortalImpl.Props;
}

/**
 * Positions the navigation menu against the currently active trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Positioner(props: Parameters<typeof NavigationMenuPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return NavigationMenuPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = NavigationMenuPositionerImpl.State;
  export import Props = NavigationMenuPositionerImpl.Props;
}

/**
 * The clipping viewport of the navigation menu's current content.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Viewport(props: Parameters<typeof NavigationMenuViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return NavigationMenuViewportImpl(props);
}
export declare namespace Viewport {
  export import State = NavigationMenuViewportImpl.State;
  export import Props = NavigationMenuViewportImpl.Props;
}

/**
 * A backdrop for the navigation menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Backdrop(props: Parameters<typeof NavigationMenuBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return NavigationMenuBackdropImpl(props);
}
export declare namespace Backdrop {
  export import State = NavigationMenuBackdropImpl.State;
  export import Props = NavigationMenuBackdropImpl.Props;
}

/**
 * A container for the navigation menu contents.
 * Renders a `<nav>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Popup(props: Parameters<typeof NavigationMenuPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuPopupImpl>[0], 'nav', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return NavigationMenuPopupImpl(props);
}
export declare namespace Popup {
  export import State = NavigationMenuPopupImpl.State;
  export import Props = NavigationMenuPopupImpl.Props;
}

/**
 * Displays an element pointing toward the navigation menu's current anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Arrow(props: Parameters<typeof NavigationMenuArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return NavigationMenuArrowImpl(props);
}
export declare namespace Arrow {
  export import State = NavigationMenuArrowImpl.State;
  export import Props = NavigationMenuArrowImpl.Props;
}

/**
 * A link in the navigation menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Link(props: Parameters<typeof NavigationMenuLinkImpl>[0]): JSX.Element;
export function Link<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuLinkImpl>[0], 'a', Tag>,
): JSX.Element;
export function Link(props: any): JSX.Element {
  return NavigationMenuLinkImpl(props);
}
export declare namespace Link {
  export import State = NavigationMenuLinkImpl.State;
  export import Props = NavigationMenuLinkImpl.Props;
}

/**
 * An icon that indicates that the trigger button opens a menu.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function Icon(props: Parameters<typeof NavigationMenuIconImpl>[0]): JSX.Element;
export function Icon<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof NavigationMenuIconImpl>[0], 'span', Tag>,
): JSX.Element;
export function Icon(props: any): JSX.Element {
  return NavigationMenuIconImpl(props);
}
export declare namespace Icon {
  export import State = NavigationMenuIconImpl.State;
  export import Props = NavigationMenuIconImpl.Props;
}
