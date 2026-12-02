import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { ComboboxRoot as Root } from './root/ComboboxRoot';
import { ComboboxLabel as ComboboxLabelImpl } from './label/ComboboxLabel';

/**
 * An accessible label that is automatically associated with the combobox trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Label(props: Parameters<typeof ComboboxLabelImpl>[0]): JSX.Element;
export function Label<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function Label(props: any): JSX.Element {
  return ComboboxLabelImpl(props);
}
export declare namespace Label {
  export import State = ComboboxLabelImpl.State;
  export import Props = ComboboxLabelImpl.Props;
}
export { ComboboxValue as Value } from './value/ComboboxValue';
import { ComboboxInput as ComboboxInputImpl } from './input/ComboboxInput';

/**
 * A text input to search for items in the list.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Input(props: Parameters<typeof ComboboxInputImpl>[0]): JSX.Element;
export function Input<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxInputImpl>[0], 'input', Tag>,
): JSX.Element;
export function Input(props: any): JSX.Element {
  return ComboboxInputImpl(props);
}
export declare namespace Input {
  export import State = ComboboxInputImpl.State;
  export import Props = ComboboxInputImpl.Props;
}
import { ComboboxInputGroup as ComboboxInputGroupImpl } from './input-group/ComboboxInputGroup';

/**
 * A wrapper for the input and its associated controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function InputGroup(props: Parameters<typeof ComboboxInputGroupImpl>[0]): JSX.Element;
export function InputGroup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxInputGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function InputGroup(props: any): JSX.Element {
  return ComboboxInputGroupImpl(props);
}
export declare namespace InputGroup {
  export import State = ComboboxInputGroupImpl.State;
  export import Props = ComboboxInputGroupImpl.Props;
}
import { ComboboxTrigger as ComboboxTriggerImpl } from './trigger/ComboboxTrigger';

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Trigger(props: Parameters<typeof ComboboxTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return ComboboxTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = ComboboxTriggerImpl.State;
  export import Props = ComboboxTriggerImpl.Props;
}
import { ComboboxList as ComboboxListImpl } from './list/ComboboxList';

/**
 * A list container for the items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function List(props: Parameters<typeof ComboboxListImpl>[0]): JSX.Element;
export function List<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxListImpl>[0], 'div', Tag>,
): JSX.Element;
export function List(props: any): JSX.Element {
  return ComboboxListImpl(props);
}
export declare namespace List {
  export import State = ComboboxListImpl.State;
  export import Props = ComboboxListImpl.Props;
}
import { ComboboxStatus as ComboboxStatusImpl } from './status/ComboboxStatus';

/**
 * Displays a status message whose content changes are announced politely to screen readers.
 * Useful for conveying the status of an asynchronously loaded list.
 * This component's root element must remain mounted in the DOM to announce
 * changes consistently across screen readers. Avoid hiding or removing the
 * component itself with `display: none`, `hidden`, `aria-hidden`, or conditional
 * rendering. Prefer updating or conditionally rendering its children instead.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Status(props: Parameters<typeof ComboboxStatusImpl>[0]): JSX.Element;
export function Status<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxStatusImpl>[0], 'div', Tag>,
): JSX.Element;
export function Status(props: any): JSX.Element {
  return ComboboxStatusImpl(props);
}
export declare namespace Status {
  export import State = ComboboxStatusImpl.State;
  export import Props = ComboboxStatusImpl.Props;
}
import { ComboboxPortal as ComboboxPortalImpl } from './portal/ComboboxPortal';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Portal(props: Parameters<typeof ComboboxPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return ComboboxPortalImpl(props);
}
export declare namespace Portal {
  export import State = ComboboxPortalImpl.State;
  export import Props = ComboboxPortalImpl.Props;
}
import { ComboboxBackdrop as ComboboxBackdropImpl } from './backdrop/ComboboxBackdrop';

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Backdrop(props: Parameters<typeof ComboboxBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return ComboboxBackdropImpl(props);
}
export declare namespace Backdrop {
  export import Props = ComboboxBackdropImpl.Props;
  export import State = ComboboxBackdropImpl.State;
}
import { ComboboxPositioner as ComboboxPositionerImpl } from './positioner/ComboboxPositioner';

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Positioner(props: Parameters<typeof ComboboxPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return ComboboxPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = ComboboxPositionerImpl.State;
  export import Props = ComboboxPositionerImpl.Props;
}
import { ComboboxPopup as ComboboxPopupImpl } from './popup/ComboboxPopup';

/**
 * A container for the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Popup(props: Parameters<typeof ComboboxPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return ComboboxPopupImpl(props);
}
export declare namespace Popup {
  export import State = ComboboxPopupImpl.State;
  export import Props = ComboboxPopupImpl.Props;
}
import { ComboboxArrow as ComboboxArrowImpl } from './arrow/ComboboxArrow';

/**
 * Displays an element positioned against the anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Arrow(props: Parameters<typeof ComboboxArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return ComboboxArrowImpl(props);
}
export declare namespace Arrow {
  export import State = ComboboxArrowImpl.State;
  export import Props = ComboboxArrowImpl.Props;
}
import { ComboboxIcon as ComboboxIconImpl } from './icon/ComboboxIcon';

/**
 * An icon that indicates that the trigger button opens the popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Icon(props: Parameters<typeof ComboboxIconImpl>[0]): JSX.Element;
export function Icon<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxIconImpl>[0], 'span', Tag>,
): JSX.Element;
export function Icon(props: any): JSX.Element {
  return ComboboxIconImpl(props);
}
export declare namespace Icon {
  export import State = ComboboxIconImpl.State;
  export import Props = ComboboxIconImpl.Props;
}
import { ComboboxGroup as ComboboxGroupImpl } from './group/ComboboxGroup';

/**
 * Groups related items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Group(props: Parameters<typeof ComboboxGroupImpl>[0]): JSX.Element;
export function Group<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Group(props: any): JSX.Element {
  return ComboboxGroupImpl(props);
}
export declare namespace Group {
  export import State = ComboboxGroupImpl.State;
  export import Props = ComboboxGroupImpl.Props;
}
import { ComboboxGroupLabel as ComboboxGroupLabelImpl } from './group-label/ComboboxGroupLabel';

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function GroupLabel(props: Parameters<typeof ComboboxGroupLabelImpl>[0]): JSX.Element;
export function GroupLabel<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxGroupLabelImpl>[0], 'div', Tag>,
): JSX.Element;
export function GroupLabel(props: any): JSX.Element {
  return ComboboxGroupLabelImpl(props);
}
export declare namespace GroupLabel {
  export import State = ComboboxGroupLabelImpl.State;
  export import Props = ComboboxGroupLabelImpl.Props;
}
import { ComboboxItem as ComboboxItemImpl } from './item/ComboboxItem';

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Item(props: Parameters<typeof ComboboxItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return ComboboxItemImpl(props);
}
export declare namespace Item {
  export import State = ComboboxItemImpl.State;
  export import Props = ComboboxItemImpl.Props;
}
import { ComboboxItemIndicator as ComboboxItemIndicatorImpl } from './item-indicator/ComboboxItemIndicator';

/**
 * Indicates whether the item is selected.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ItemIndicator(props: Parameters<typeof ComboboxItemIndicatorImpl>[0]): JSX.Element;
export function ItemIndicator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxItemIndicatorImpl>[0], 'span', Tag>,
): JSX.Element;
export function ItemIndicator(props: any): JSX.Element {
  return ComboboxItemIndicatorImpl(props);
}
export declare namespace ItemIndicator {
  export import Props = ComboboxItemIndicatorImpl.Props;
  export import State = ComboboxItemIndicatorImpl.State;
}
import { ComboboxChips as ComboboxChipsImpl } from './chips/ComboboxChips';

/**
 * A container for the chips in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Chips(props: Parameters<typeof ComboboxChipsImpl>[0]): JSX.Element;
export function Chips<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxChipsImpl>[0], 'div', Tag>,
): JSX.Element;
export function Chips(props: any): JSX.Element {
  return ComboboxChipsImpl(props);
}
export declare namespace Chips {
  export import State = ComboboxChipsImpl.State;
  export import Props = ComboboxChipsImpl.Props;
}
import { ComboboxChip as ComboboxChipImpl } from './chip/ComboboxChip';

/**
 * An individual chip that represents a value in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Chip(props: Parameters<typeof ComboboxChipImpl>[0]): JSX.Element;
export function Chip<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxChipImpl>[0], 'div', Tag>,
): JSX.Element;
export function Chip(props: any): JSX.Element {
  return ComboboxChipImpl(props);
}
export declare namespace Chip {
  export import State = ComboboxChipImpl.State;
  export import Props = ComboboxChipImpl.Props;
}
import { ComboboxChipRemove as ComboboxChipRemoveImpl } from './chip-remove/ComboboxChipRemove';

/**
 * A button to remove a chip.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ChipRemove(props: Parameters<typeof ComboboxChipRemoveImpl>[0]): JSX.Element;
export function ChipRemove<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxChipRemoveImpl>[0], 'button', Tag>,
): JSX.Element;
export function ChipRemove(props: any): JSX.Element {
  return ComboboxChipRemoveImpl(props);
}
export declare namespace ChipRemove {
  export import State = ComboboxChipRemoveImpl.State;
  export import Props = ComboboxChipRemoveImpl.Props;
}
import { ComboboxRow as ComboboxRowImpl } from './row/ComboboxRow';

/**
 * Displays a single row of items in a grid list.
 * Enable `grid` on the root component to turn the listbox into a grid.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Row(props: Parameters<typeof ComboboxRowImpl>[0]): JSX.Element;
export function Row<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxRowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Row(props: any): JSX.Element {
  return ComboboxRowImpl(props);
}
export declare namespace Row {
  export import State = ComboboxRowImpl.State;
  export import Props = ComboboxRowImpl.Props;
}
export { ComboboxCollection as Collection } from './collection/ComboboxCollection';
import { ComboboxEmpty as ComboboxEmptyImpl } from './empty/ComboboxEmpty';

/**
 * Renders its children only when the list is empty.
 * Requires the `items` prop on the root component.
 * Announces changes politely to screen readers.
 * This component's root element must remain mounted in the DOM to announce
 * changes consistently across screen readers. Avoid hiding or removing the
 * component itself with `display: none`, `hidden`, `aria-hidden`, or conditional
 * rendering. Prefer updating or conditionally rendering its children instead.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Empty(props: Parameters<typeof ComboboxEmptyImpl>[0]): JSX.Element;
export function Empty<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxEmptyImpl>[0], 'div', Tag>,
): JSX.Element;
export function Empty(props: any): JSX.Element {
  return ComboboxEmptyImpl(props);
}
export declare namespace Empty {
  export import State = ComboboxEmptyImpl.State;
  export import Props = ComboboxEmptyImpl.Props;
}
import { ComboboxClear as ComboboxClearImpl } from './clear/ComboboxClear';

/**
 * Clears the value when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function Clear(props: Parameters<typeof ComboboxClearImpl>[0]): JSX.Element;
export function Clear<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ComboboxClearImpl>[0], 'button', Tag>,
): JSX.Element;
export function Clear(props: any): JSX.Element {
  return ComboboxClearImpl(props);
}
export declare namespace Clear {
  export import State = ComboboxClearImpl.State;
  export import Props = ComboboxClearImpl.Props;
}

export { ComboboxSeparator as Separator } from './separator/ComboboxSeparator';

export { useComboboxFilter as useFilter } from './root/utils/useFilter';
export { useFilteredItems } from './root/utils/useFilteredItems';
export { createComboboxItems as createItems } from './items/createItems';
