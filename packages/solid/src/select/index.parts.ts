import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { SelectLabel as SelectLabelImpl } from './label/SelectLabel';
import { SelectTrigger as SelectTriggerImpl } from './trigger/SelectTrigger';
import { SelectValue as SelectValueImpl } from './value/SelectValue';
import { SelectIcon as SelectIconImpl } from './icon/SelectIcon';
import { SelectPortal as SelectPortalImpl } from './portal/SelectPortal';
import { SelectBackdrop as SelectBackdropImpl } from './backdrop/SelectBackdrop';
import { SelectPositioner as SelectPositionerImpl } from './positioner/SelectPositioner';
import { SelectPopup as SelectPopupImpl } from './popup/SelectPopup';
import { SelectList as SelectListImpl } from './list/SelectList';
import { SelectItem as SelectItemImpl } from './item/SelectItem';
import { SelectItemIndicator as SelectItemIndicatorImpl } from './item-indicator/SelectItemIndicator';
import { SelectItemText as SelectItemTextImpl } from './item-text/SelectItemText';
import { SelectArrow as SelectArrowImpl } from './arrow/SelectArrow';
import { SelectScrollDownArrow as SelectScrollDownArrowImpl } from './scroll-down-arrow/SelectScrollDownArrow';
import { SelectScrollUpArrow as SelectScrollUpArrowImpl } from './scroll-up-arrow/SelectScrollUpArrow';
import { SelectGroup as SelectGroupImpl } from './group/SelectGroup';
import { SelectGroupLabel as SelectGroupLabelImpl } from './group-label/SelectGroupLabel';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { SelectRoot as Root } from './root/SelectRoot';

/**
 * An accessible label that is automatically associated with the select trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Label(props: Parameters<typeof SelectLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return SelectLabelImpl(props);
}
export declare namespace Label {
  export import State = SelectLabelImpl.State;
  export import Props = SelectLabelImpl.Props;
}

/**
 * A button that opens the select popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Trigger(props: Parameters<typeof SelectTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return SelectTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = SelectTriggerImpl.State;
  export import Props = SelectTriggerImpl.Props;
}

/**
 * A text label of the currently selected item.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Value(props: Parameters<typeof SelectValueImpl>[0]): JSX.Element;
export function Value<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectValueImpl>[0], 'span', Tag>,
): JSX.Element;
export function Value(props: any): JSX.Element {
  return SelectValueImpl(props);
}
export declare namespace Value {
  export import State = SelectValueImpl.State;
  export import Props = SelectValueImpl.Props;
}

/**
 * An icon that indicates that the trigger button opens a select popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Icon(props: Parameters<typeof SelectIconImpl>[0]): JSX.Element;
export function Icon<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectIconImpl>[0], 'span', Tag>,
): JSX.Element;
export function Icon(props: any): JSX.Element {
  return SelectIconImpl(props);
}
export declare namespace Icon {
  export import State = SelectIconImpl.State;
  export import Props = SelectIconImpl.Props;
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Portal(props: Parameters<typeof SelectPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return SelectPortalImpl(props);
}
export declare namespace Portal {
  export import State = SelectPortalImpl.State;
  export import Props = SelectPortalImpl.Props;
}

/**
 * An overlay displayed beneath the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Backdrop(props: Parameters<typeof SelectBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return SelectBackdropImpl(props);
}
export declare namespace Backdrop {
  export import State = SelectBackdropImpl.State;
  export import Props = SelectBackdropImpl.Props;
}

/**
 * Positions the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Positioner(props: Parameters<typeof SelectPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return SelectPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = SelectPositionerImpl.State;
  export import Props = SelectPositionerImpl.Props;
}

/**
 * A container for the select list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Popup(props: Parameters<typeof SelectPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return SelectPopupImpl(props);
}
export declare namespace Popup {
  export import Props = SelectPopupImpl.Props;
  export import State = SelectPopupImpl.State;
}

/**
 * A container for the select items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function List(props: Parameters<typeof SelectListImpl>[0]): JSX.Element;
export function List<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectListImpl>[0], 'div', Tag>,
): JSX.Element;
export function List(props: any): JSX.Element {
  return SelectListImpl(props);
}
export declare namespace List {
  export import Props = SelectListImpl.Props;
  export import State = SelectListImpl.State;
}

/**
 * An individual option in the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Item(props: Parameters<typeof SelectItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return SelectItemImpl(props);
}
export declare namespace Item {
  export import State = SelectItemImpl.State;
  export import Props = SelectItemImpl.Props;
}

/**
 * Indicates whether the select item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function ItemIndicator(props: Parameters<typeof SelectItemIndicatorImpl>[0]): JSX.Element;
export function ItemIndicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectItemIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function ItemIndicator(props: any): JSX.Element {
  return SelectItemIndicatorImpl(props);
}
export declare namespace ItemIndicator {
  export import State = SelectItemIndicatorImpl.State;
  export import Props = SelectItemIndicatorImpl.Props;
}

/**
 * A text label of the select item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function ItemText(props: Parameters<typeof SelectItemTextImpl>[0]): JSX.Element;
export function ItemText<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectItemTextImpl>[0], 'div', Tag>,
): JSX.Element;
export function ItemText(props: any): JSX.Element {
  return SelectItemTextImpl(props);
}
export declare namespace ItemText {
  export import State = SelectItemTextImpl.State;
  export import Props = SelectItemTextImpl.Props;
}

/**
 * Displays an element positioned against the select popup anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Arrow(props: Parameters<typeof SelectArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return SelectArrowImpl(props);
}
export declare namespace Arrow {
  export import State = SelectArrowImpl.State;
  export import Props = SelectArrowImpl.Props;
}

/**
 * An element that scrolls the select popup down when hovered. Does not render when using touch input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function ScrollDownArrow(
  props: Parameters<typeof SelectScrollDownArrowImpl>[0],
): JSX.Element;
export function ScrollDownArrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectScrollDownArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function ScrollDownArrow(props: any): JSX.Element {
  return SelectScrollDownArrowImpl(props);
}
export declare namespace ScrollDownArrow {
  export import State = SelectScrollDownArrowImpl.State;
  export import Props = SelectScrollDownArrowImpl.Props;
}

/**
 * An element that scrolls the select popup up when hovered. Does not render when using touch input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function ScrollUpArrow(props: Parameters<typeof SelectScrollUpArrowImpl>[0]): JSX.Element;
export function ScrollUpArrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectScrollUpArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function ScrollUpArrow(props: any): JSX.Element {
  return SelectScrollUpArrowImpl(props);
}
export declare namespace ScrollUpArrow {
  export import State = SelectScrollUpArrowImpl.State;
  export import Props = SelectScrollUpArrowImpl.Props;
}

/**
 * Groups related select items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function Group(props: Parameters<typeof SelectGroupImpl>[0]): JSX.Element;
export function Group<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Group(props: any): JSX.Element {
  return SelectGroupImpl(props);
}
export declare namespace Group {
  export import State = SelectGroupImpl.State;
  export import Props = SelectGroupImpl.Props;
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function GroupLabel(props: Parameters<typeof SelectGroupLabelImpl>[0]): JSX.Element;
export function GroupLabel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof SelectGroupLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function GroupLabel(props: any): JSX.Element {
  return SelectGroupLabelImpl(props);
}
export declare namespace GroupLabel {
  export import State = SelectGroupLabelImpl.State;
  export import Props = SelectGroupLabelImpl.Props;
}
export { SelectSeparator as Separator } from './separator/SelectSeparator';

// Filtering. The provider is the only part that bundles the filter implementation.
export { SelectFilterProvider as FilterProvider } from './filter-provider/SelectFilterProvider';
export { SelectInput as Input } from './input/SelectInput';
export { SelectClear as Clear } from './clear/SelectClear';
export { SelectEmpty as Empty } from './empty/SelectEmpty';
export { getFilter as useFilter } from '../internals/filter';
