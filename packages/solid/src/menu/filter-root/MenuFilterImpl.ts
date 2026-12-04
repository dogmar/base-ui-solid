import { MenuFilterPopup } from './MenuFilterPopup';
import { MenuFilterList } from './MenuFilterList';
import { MenuFilterGroup, MenuFilterRadioGroup } from './MenuFilterGroup';
import { useFilterDropdownItem } from '../../filter-dropdown/item/useFilterDropdownItem';
import { renderFilterDropdownItem } from '../../filter-dropdown/item/renderFilterDropdownItem';
import { useMenuFilterSubmenuTrigger } from './useMenuFilterSubmenuTrigger';
import { useVirtualFocusParentHandoff } from './useVirtualFocusParentHandoff';
import type { MenuFilterImpl } from './MenuFilterContext';

export const MENU_FILTER_IMPL: MenuFilterImpl = {
  Popup: MenuFilterPopup,
  List: MenuFilterList,
  Group: MenuFilterGroup,
  RadioGroup: MenuFilterRadioGroup,
  useItem: useFilterDropdownItem,
  renderItem: renderFilterDropdownItem,
  useSubmenuTrigger: useMenuFilterSubmenuTrigger,
  useParentHandoff: useVirtualFocusParentHandoff,
};
