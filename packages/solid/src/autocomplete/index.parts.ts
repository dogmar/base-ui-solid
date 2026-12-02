import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { AutocompleteTrigger as AutocompleteTriggerImpl } from './trigger/AutocompleteTrigger';
import { AutocompleteInputGroup as AutocompleteInputGroupImpl } from './input-group/AutocompleteInputGroup';
import { AutocompleteItem as AutocompleteItemImpl } from './item/AutocompleteItem';
import { AutocompleteSeparator as AutocompleteSeparatorImpl } from './separator/AutocompleteSeparator';

export { AutocompleteRoot as Root } from './root/AutocompleteRoot';
export { AutocompleteValue as Value } from './value/AutocompleteValue';

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function Trigger(props: Parameters<typeof AutocompleteTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AutocompleteTriggerImpl>[0], 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return AutocompleteTriggerImpl(props);
}
export declare namespace Trigger {
  export import Props = AutocompleteTriggerImpl.Props;
  export import State = AutocompleteTriggerImpl.State;
}
export { Input } from '../combobox/index.parts';

/**
 * A wrapper for the input and its associated controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function InputGroup(props: Parameters<typeof AutocompleteInputGroupImpl>[0]): JSX.Element;
export function InputGroup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AutocompleteInputGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function InputGroup(props: any): JSX.Element {
  return AutocompleteInputGroupImpl(props);
}
export declare namespace InputGroup {
  export import Props = AutocompleteInputGroupImpl.Props;
  export import State = AutocompleteInputGroupImpl.State;
}
export { Icon } from '../combobox/index.parts';
export { Clear } from '../combobox/index.parts';
export { List } from '../combobox/index.parts';
export { Status } from '../combobox/index.parts';
export { Portal } from '../combobox/index.parts';
export { Backdrop } from '../combobox/index.parts';
export { Positioner } from '../combobox/index.parts';
export { Popup } from '../combobox/index.parts';
export { Arrow } from '../combobox/index.parts';
export { Group } from '../combobox/index.parts';
export { GroupLabel } from '../combobox/index.parts';

/**
 * An individual item in the list.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function Item(props: Parameters<typeof AutocompleteItemImpl>[0]): JSX.Element;
export function Item<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AutocompleteItemImpl>[0], 'div', Tag>,
): JSX.Element;
export function Item(props: any): JSX.Element {
  return AutocompleteItemImpl(props);
}
export declare namespace Item {
  export import Props = AutocompleteItemImpl.Props;
  export import State = AutocompleteItemImpl.State;
}
export { Row } from '../combobox/index.parts';
export { Collection } from '../combobox/index.parts';
export { Empty } from '../combobox/index.parts';

/**
 * A visual separator between items or groups.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function Separator(props: Parameters<typeof AutocompleteSeparatorImpl>[0]): JSX.Element;
export function Separator<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AutocompleteSeparatorImpl>[0], 'div', Tag>,
): JSX.Element;
export function Separator(props: any): JSX.Element {
  return AutocompleteSeparatorImpl(props);
}
export declare namespace Separator {
  export import Props = AutocompleteSeparatorImpl.Props;
  export import State = AutocompleteSeparatorImpl.State;
}

export { useCoreFilter as useFilter } from '../combobox/root/utils/useFilter';
export { useFilteredItems } from '../combobox/root/utils/useFilteredItems';
