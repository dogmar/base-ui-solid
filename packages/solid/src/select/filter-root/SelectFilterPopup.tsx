import type { JSX } from '@solidjs/web';
import { useFilterDropdownPopup } from '../../filter-dropdown/popup/useFilterDropdownPopup';
import { useFilterDropdownRootContext } from '../../filter-dropdown/root/FilterDropdownRootContext';
import { SelectPopupPlain } from '../popup/SelectPopup';
import type { SelectPopupProps } from '../popup/SelectPopup';
import { useSelectRootContext } from '../root/SelectRootContext';
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext';
import { resolveAriaLabelledBy } from '../../utils/resolveAriaLabelledBy';
import { resolvePopupLabel } from '../../internals/resolvePopupLabel';
import type { HTMLProps } from '../../internals/types';
import { useSelectFilterNavigationContext } from './SelectFilterContext';

/**
 * A container for the filter input and the option list.
 * Renders a `<div>` element with a `dialog` role.
 */
export function SelectFilterPopup(props: SelectPopupProps): JSX.Element {
  const store = useSelectRootContext();
  const { focusOwnerRef } = useFilterDropdownRootContext();
  const { virtualPressRef } = useSelectFilterNavigationContext();
  const { labelId: fieldLabelId } = useLabelableContext();

  const id = store.useState('id');
  const labelId = store.useState('labelId');
  const triggerElement = store.useState('triggerElement');
  const openMethod = store.useState('openMethod');

  // A select's list is always vertical.
  const interactionProps = useFilterDropdownPopup(() => 'vertical', 'Select');

  // The input holds real focus; the popup is never the focus target. A tap would raise the
  // on-screen keyboard, but a screen reader press (such as an iOS VoiceOver double-tap) still
  // reports a touch and needs the input focused.
  const initialFocus = () => {
    const currentOpenMethod = openMethod();
    return () => {
      const touchOpen =
        (currentOpenMethod === 'touch' || currentOpenMethod === 'pen') && !virtualPressRef.current;
      return touchOpen ? false : (focusOwnerRef.current ?? false);
    };
  };

  // `interactionProps` holds no getters, so spreading it keeps nothing stale; the getters below are
  // read when the popup merges these props.
  const filterProps: HTMLProps = {
    ...interactionProps,
    get id() {
      const currentId = id();
      return currentId === undefined ? undefined : `${currentId}-popup`;
    },
    get 'aria-labelledby'() {
      return resolvePopupLabel(
        props,
        null,
        resolveAriaLabelledBy(fieldLabelId(), labelId()) ?? triggerElement()?.id ?? null,
      );
    },
    // `Select.List` carries the listbox semantics.
    'aria-multiselectable': undefined,
    'aria-readonly': undefined,
  };

  return (
    <SelectPopupPlain
      {...props}
      filterProps={filterProps}
      filterRole="dialog"
      initialFocus={initialFocus()}
    />
  );
}
