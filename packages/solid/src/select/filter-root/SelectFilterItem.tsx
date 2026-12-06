import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useFilterDropdownItem } from '../../filter-dropdown/item/useFilterDropdownItem';
import { renderFilterDropdownItem } from '../../filter-dropdown/item/renderFilterDropdownItem';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { applyRef } from '../../solid-utils/refs';
import type { RefInput } from '../../solid-utils/refs';
import type { HTMLProps } from '../../internals/types';
import { SelectItemPlain } from '../item/SelectItem';
import type { SelectItemProps } from '../item/SelectItem';

function preventDefault(event: MouseEvent) {
  event.preventDefault();
}

/**
 * An option of a filterable select. The input holds real focus, so the option is never in the tab
 * order, a press on it must not move focus, and it needs an id for the input's
 * `aria-activedescendant`.
 */
export function SelectFilterItem(props: SelectItemProps): JSX.Element {
  const { ref: filterRef, ...visibility } = useFilterDropdownItem({
    get label() {
      return props.label;
    },
  });
  const id = useBaseUiId();

  const ref = (element: HTMLElement | null) => {
    applyRef(props.ref as RefInput<HTMLElement> | undefined, element);
    filterRef(element);
  };

  const filterProps: HTMLProps = {
    get id() {
      return id();
    },
    tabindex: -1,
    onMouseDown: preventDefault,
  };

  const plainProps = omit(props, 'ref');

  return renderFilterDropdownItem(visibility, () => (
    <SelectItemPlain {...plainProps} filterProps={filterProps} ref={ref} />
  ));
}
