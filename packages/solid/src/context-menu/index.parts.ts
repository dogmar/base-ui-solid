import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { ContextMenuRoot as Root } from './root/ContextMenuRoot';
import { ContextMenuTrigger as ContextMenuTriggerImpl } from './trigger/ContextMenuTrigger';

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function Trigger(props: Parameters<typeof ContextMenuTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ContextMenuTriggerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return ContextMenuTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = ContextMenuTriggerImpl.State;
  export import Props = ContextMenuTriggerImpl.Props;
}

export { MenuBackdrop as Backdrop } from '../menu/backdrop/MenuBackdrop';
export { MenuPortal as Portal } from '../menu/portal/MenuPortal';
export { ContextMenuPositioner as Positioner } from './positioner/ContextMenuPositioner';
export { MenuPopup as Popup } from '../menu/popup/MenuPopup';
export { MenuArrow as Arrow } from '../menu/arrow/MenuArrow';
export { MenuGroup as Group } from '../menu/group/MenuGroup';
export { MenuGroupLabel as GroupLabel } from '../menu/group-label/MenuGroupLabel';
export { MenuItem as Item } from '../menu/item/MenuItem';
export { MenuCheckboxItem as CheckboxItem } from '../menu/checkbox-item/MenuCheckboxItem';
export { MenuCheckboxItemIndicator as CheckboxItemIndicator } from '../menu/checkbox-item-indicator/MenuCheckboxItemIndicator';
export { MenuLinkItem as LinkItem } from '../menu/link-item/MenuLinkItem';
export { MenuRadioGroup as RadioGroup } from '../menu/radio-group/MenuRadioGroup';
export { MenuRadioItem as RadioItem } from '../menu/radio-item/MenuRadioItem';
export { MenuRadioItemIndicator as RadioItemIndicator } from '../menu/radio-item-indicator/MenuRadioItemIndicator';
export { MenuSubmenuRoot as SubmenuRoot } from '../menu/submenu-root/MenuSubmenuRoot';
export { MenuSubmenuTrigger as SubmenuTrigger } from '../menu/submenu-trigger/MenuSubmenuTrigger';

export { Separator } from '../separator/Separator';
