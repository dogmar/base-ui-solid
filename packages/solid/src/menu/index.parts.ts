import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { MenuArrow as MenuArrowImpl } from './arrow/MenuArrow';

/**
 * Displays an element positioned against the menu anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Arrow(props: Parameters<typeof MenuArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return MenuArrowImpl(props);
}
export declare namespace Arrow {
  export import State = MenuArrowImpl.State;
  export import Props = MenuArrowImpl.Props;
}
import { MenuBackdrop as MenuBackdropImpl } from './backdrop/MenuBackdrop';

/**
 * An overlay displayed beneath the menu popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Backdrop(props: Parameters<typeof MenuBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return MenuBackdropImpl(props);
}
export declare namespace Backdrop {
  export import State = MenuBackdropImpl.State;
  export import Props = MenuBackdropImpl.Props;
}
import { MenuCheckboxItem as MenuCheckboxItemImpl } from './checkbox-item/MenuCheckboxItem';

/**
 * A menu item that toggles a setting on or off.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function CheckboxItem(props: Parameters<typeof MenuCheckboxItemImpl>[0]): JSX.Element;
export function CheckboxItem<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuCheckboxItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function CheckboxItem(props: any): JSX.Element {
  return MenuCheckboxItemImpl(props);
}
export declare namespace CheckboxItem {
  export import State = MenuCheckboxItemImpl.State;
  export import Props = MenuCheckboxItemImpl.Props;
  export import ChangeEventReason = MenuCheckboxItemImpl.ChangeEventReason;
  export import ChangeEventDetails = MenuCheckboxItemImpl.ChangeEventDetails;
}
import { MenuCheckboxItemIndicator as MenuCheckboxItemIndicatorImpl } from './checkbox-item-indicator/MenuCheckboxItemIndicator';

/**
 * Indicates whether the checkbox item is ticked.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function CheckboxItemIndicator(
  props: Parameters<typeof MenuCheckboxItemIndicatorImpl>[0],
): JSX.Element;
export function CheckboxItemIndicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuCheckboxItemIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function CheckboxItemIndicator(props: any): JSX.Element {
  return MenuCheckboxItemIndicatorImpl(props);
}
export declare namespace CheckboxItemIndicator {
  export import Props = MenuCheckboxItemIndicatorImpl.Props;
  export import State = MenuCheckboxItemIndicatorImpl.State;
}
import { MenuGroup as MenuGroupImpl } from './group/MenuGroup';

/**
 * Groups related menu items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Group(props: Parameters<typeof MenuGroupImpl>[0]): JSX.Element;
export function Group<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Group(props: any): JSX.Element {
  return MenuGroupImpl(props);
}
export declare namespace Group {
  export import Props = MenuGroupImpl.Props;
  export import State = MenuGroupImpl.State;
}
import { MenuGroupLabel as MenuGroupLabelImpl } from './group-label/MenuGroupLabel';

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function GroupLabel(props: Parameters<typeof MenuGroupLabelImpl>[0]): JSX.Element;
export function GroupLabel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuGroupLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function GroupLabel(props: any): JSX.Element {
  return MenuGroupLabelImpl(props);
}
export declare namespace GroupLabel {
  export import Props = MenuGroupLabelImpl.Props;
  export import State = MenuGroupLabelImpl.State;
}
import { MenuItem as MenuItemImpl } from './item/MenuItem';

/**
 * An individual interactive item in the menu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Item(props: Parameters<typeof MenuItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return MenuItemImpl(props);
}
export declare namespace Item {
  export import State = MenuItemImpl.State;
  export import Props = MenuItemImpl.Props;
}
import { MenuLinkItem as MenuLinkItemImpl } from './link-item/MenuLinkItem';

/**
 * A link in the menu that can be used to navigate to a different page or section.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function LinkItem(props: Parameters<typeof MenuLinkItemImpl>[0]): JSX.Element;
export function LinkItem<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuLinkItemImpl>[0], 'a', Tag>,
): JSX.Element;
export function LinkItem(props: any): JSX.Element {
  return MenuLinkItemImpl(props);
}
export declare namespace LinkItem {
  export import State = MenuLinkItemImpl.State;
  export import Props = MenuLinkItemImpl.Props;
}
import { MenuPopup as MenuPopupImpl } from './popup/MenuPopup';

/**
 * A container for the menu items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Popup(props: Parameters<typeof MenuPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return MenuPopupImpl(props);
}
export declare namespace Popup {
  export import Props = MenuPopupImpl.Props;
  export import State = MenuPopupImpl.State;
}
import { MenuPortal as MenuPortalImpl } from './portal/MenuPortal';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Portal(props: Parameters<typeof MenuPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return MenuPortalImpl(props);
}
export declare namespace Portal {
  export import State = MenuPortalImpl.State;
  export import Props = MenuPortalImpl.Props;
}
import { MenuPositioner as MenuPositionerImpl } from './positioner/MenuPositioner';

/**
 * Positions the menu popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Positioner(props: Parameters<typeof MenuPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return MenuPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = MenuPositionerImpl.State;
  export import Props = MenuPositionerImpl.Props;
}
import { MenuRadioGroup as MenuRadioGroupImpl } from './radio-group/MenuRadioGroup';

/**
 * Groups related radio items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function RadioGroup<Value = any>(props: MenuRadioGroupImpl.Props<Value>): JSX.Element;
export function RadioGroup<Tag extends IntrinsicTag, Value = any>(
  props: PolymorphicTagProps<MenuRadioGroupImpl.Props<Value>, 'div', Tag>,
): JSX.Element;
export function RadioGroup(props: any): JSX.Element {
  return MenuRadioGroupImpl(props);
}
export declare namespace RadioGroup {
  export import Props = MenuRadioGroupImpl.Props;
  export import State = MenuRadioGroupImpl.State;
  export import ChangeEventReason = MenuRadioGroupImpl.ChangeEventReason;
  export import ChangeEventDetails = MenuRadioGroupImpl.ChangeEventDetails;
}
import { MenuRadioItem as MenuRadioItemImpl } from './radio-item/MenuRadioItem';

/**
 * A menu item that works like a radio button in a given group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function RadioItem(props: Parameters<typeof MenuRadioItemImpl>[0]): JSX.Element;
export function RadioItem<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuRadioItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function RadioItem(props: any): JSX.Element {
  return MenuRadioItemImpl(props);
}
export declare namespace RadioItem {
  export import State = MenuRadioItemImpl.State;
  export import Props = MenuRadioItemImpl.Props;
}
import { MenuRadioItemIndicator as MenuRadioItemIndicatorImpl } from './radio-item-indicator/MenuRadioItemIndicator';

/**
 * Indicates whether the radio item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function RadioItemIndicator(
  props: Parameters<typeof MenuRadioItemIndicatorImpl>[0],
): JSX.Element;
export function RadioItemIndicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuRadioItemIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function RadioItemIndicator(props: any): JSX.Element {
  return MenuRadioItemIndicatorImpl(props);
}
export declare namespace RadioItemIndicator {
  export import Props = MenuRadioItemIndicatorImpl.Props;
  export import State = MenuRadioItemIndicatorImpl.State;
}
export { MenuRoot as Root } from './root/MenuRoot';
export { MenuSubmenuRoot as SubmenuRoot } from './submenu-root/MenuSubmenuRoot';
import { MenuTrigger as MenuTriggerImpl } from './trigger/MenuTrigger';

/**
 * A button that opens the menu.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Trigger<Payload = unknown>(props: MenuTriggerImpl.Props<Payload>): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<MenuTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return MenuTriggerImpl(props);
}
export declare namespace Trigger {
  export import Props = MenuTriggerImpl.Props;
  export import State = MenuTriggerImpl.State;
}
import { MenuViewport as MenuViewportImpl } from './viewport/MenuViewport';

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger, and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function Viewport(props: Parameters<typeof MenuViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return MenuViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = MenuViewportImpl.Props;
  export import State = MenuViewportImpl.State;
}
export { Separator } from '../separator/Separator';
import { MenuSubmenuTrigger as MenuSubmenuTriggerImpl } from './submenu-trigger/MenuSubmenuTrigger';

/**
 * A menu item that opens a submenu.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function SubmenuTrigger(props: Parameters<typeof MenuSubmenuTriggerImpl>[0]): JSX.Element;
export function SubmenuTrigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuSubmenuTriggerImpl>[0], 'div', Tag>,
): JSX.Element;
export function SubmenuTrigger(props: any): JSX.Element {
  return MenuSubmenuTriggerImpl(props);
}
export declare namespace SubmenuTrigger {
  export import Props = MenuSubmenuTriggerImpl.Props;
  export import State = MenuSubmenuTriggerImpl.State;
}
export { MenuHandle as Handle, createMenuHandle as createHandle } from './store/MenuHandle';

// Filtering. The provider is the only part that bundles the filter implementation.
export { MenuFilterProvider as FilterProvider } from './filter-provider/MenuFilterProvider';
export { MenuInput as Input } from './input/MenuInput';
import { MenuList as MenuListImpl } from './list/MenuList';

/**
 * Groups menu items so other content, such as a filter input, can share the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function List(props: Parameters<typeof MenuListImpl>[0]): JSX.Element;
export function List<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenuListImpl>[0], 'div', Tag>,
): JSX.Element;
export function List(props: any): JSX.Element {
  return MenuListImpl(props);
}
export declare namespace List {
  export import Props = MenuListImpl.Props;
  export import State = MenuListImpl.State;
}
export { MenuClear as Clear } from './clear/MenuClear';
export { MenuEmpty as Empty } from './empty/MenuEmpty';
export { getFilter as useFilter } from '../internals/filter';
