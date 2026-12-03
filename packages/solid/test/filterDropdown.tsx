import { omit } from 'solid-js';
import type { ComponentProps } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useBaseUiId } from '../src/internals/useBaseUiId';
import { resolvePopupLabel } from '../src/internals/resolvePopupLabel';
import { mergeProps } from '../src/merge-props';
import { useFilterDropdownPopup } from '../src/filter-dropdown/popup/useFilterDropdownPopup';
import { useFilterDropdownRootContext } from '../src/filter-dropdown/root/FilterDropdownRootContext';
import { FilterDropdownList } from '../src/filter-dropdown/list/FilterDropdownList';

export { FilterDropdownRoot as Root } from '../src/filter-dropdown/root/FilterDropdownRoot';
export { FilterDropdownInput as Input } from '../src/filter-dropdown/input/FilterDropdownInput';
export { FilterDropdownClear as Clear } from '../src/filter-dropdown/clear/FilterDropdownClear';
export { FilterDropdownEmpty as Empty } from '../src/filter-dropdown/empty/FilterDropdownEmpty';

// Menu-shaped hosts matching React's fixture, without floating positioning or navigation.
export function Popup(props: JSX.IntrinsicElements['div']) {
  const id = useBaseUiId(() => (typeof props.id === 'string' ? props.id : undefined));
  const context = useFilterDropdownRootContext();
  const interactionProps = useFilterDropdownPopup(() => 'vertical', 'Menu');
  return (
    <div
      {...mergeProps(
        { id: id(), role: 'dialog', 'aria-labelledby': context.triggerId },
        interactionProps,
        omit(props, 'id', 'children'),
      )}
    >
      {props.children}
    </div>
  );
}

export function List(props: ComponentProps<typeof FilterDropdownList>) {
  const context = useFilterDropdownRootContext();
  return (
    <FilterDropdownList
      {...props}
      role="menu"
      aria-labelledby={resolvePopupLabel(props, null, context.triggerId ?? null)}
    />
  );
}
