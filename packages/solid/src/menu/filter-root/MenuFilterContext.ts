import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { FilterDropdownItemVisibility } from '../../filter-dropdown/item/renderFilterDropdownItem';
import { useMenuRootContext } from '../root/MenuRootContext';
import type { HTMLProps } from '../../internals/types';
import type { MenuFilterPopup } from './MenuFilterPopup';
import type { MenuFilterGroup, MenuFilterRadioGroup } from './MenuFilterGroup';
import type { MenuFilterList } from './MenuFilterList';
import type { MenuParent } from '../root/MenuRoot';
import type { MenuStore } from '../store/MenuStore';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import { applyRef } from '../../solid-utils/refs';
import type { RefCallback, RefInput, RefObject } from '../../solid-utils/refs';

/**
 * Solid port note: a reactive object (use a getter for `label`).
 */
export interface MenuFilterItemParams {
  label?: string | undefined;
}

export interface MenuFilterItemResult {
  /** Whether the item matches the query. A hidden item is left out of the list. */
  visible: Accessor<boolean>;
  /** The same, read synchronously, for setup and refs (PORTING.md rule 52). */
  isVisible: () => boolean;
  /** Registers the element with the filter. */
  ref: RefCallback<HTMLElement> | null;
  /** Props the filter needs on the element, merged under the consumer's. */
  props?: HTMLProps | undefined;
}

/**
 * The filter implementation that a filterable root hands to the parts below it. Only the roots
 * `Menu.FilterProvider` renders import it, so a plain menu never bundles it. Parts whose whole
 * structure differs are swapped as components; parts that only register with the filter call an
 * injected hook, so a menu that never renders them doesn't bundle a second implementation.
 */
export interface MenuFilterImpl {
  Popup: typeof MenuFilterPopup;
  List: typeof MenuFilterList;
  Group: typeof MenuFilterGroup;
  RadioGroup: typeof MenuFilterRadioGroup;
  /** Registers an item with the filter and reports whether it matches the query. */
  useItem: (params: MenuFilterItemParams) => MenuFilterItemResult;
  /**
   * Creates the item once and inserts it into the list while it's visible. A hidden item stays
   * alive, detached from the list, so the query matches its current text.
   */
  renderItem: (
    visibility: FilterDropdownItemVisibility,
    createItem: () => JSX.Element,
  ) => JSX.Element;
  /** Like `useItem` for a submenu trigger, which is an item of the parent list. */
  useSubmenuTrigger: (params: MenuFilterItemParams) => MenuFilterItemResult;
  /** Hands focus and the highlight back to a filterable parent when a plain submenu closes. */
  useParentHandoff: (
    store: MenuStore<unknown>,
    parent: MenuParent,
    open: Accessor<boolean>,
    virtualFocus: boolean,
  ) => MenuFilterParentHandoff;
}

export interface MenuFilterParentHandoff {
  /** The filterable parent's input, which the closing submenu returns focus to. */
  parentVirtualFocusRef: RefObject<HTMLElement> | undefined;
  handleFocus: ((event: FocusEvent) => void) | undefined;
}

/** Static below a filter root: the implementation never changes. */
export const MenuFilterImplContext = createOptionalContext<MenuFilterImpl>();

export function useMenuFilterImplContext(): MenuFilterImpl | undefined {
  return useOptionalContext(MenuFilterImplContext);
}

export type MenuFilterPartScope =
  /** The part belongs to the nearest root. */
  | 'root'
  /** The part is an item of the parent list but renders inside its own submenu root. */
  | 'submenu-trigger';

/**
 * The filter implementation when the menu this part belongs to is filterable, otherwise `null`.
 * `virtualFocus` marks a filter root; a plain `Menu.Root` never sets it. The result is fixed for
 * a mounted part: a filter root can't appear above it without remounting it.
 */
export function useMenuFilterImpl(scope: MenuFilterPartScope = 'root'): MenuFilterImpl | null {
  const impl = useOptionalContext(MenuFilterImplContext);
  const root = useMenuRootContext(true);

  if (impl === undefined || root === undefined) {
    return null;
  }

  const filterable =
    scope === 'submenu-trigger' ? root.virtualFocus || root.parentVirtualFocus : root.virtualFocus;
  return filterable ? impl : null;
}

/**
 * Throws unless the menu this part renders in is filterable, naming the part and the provider.
 */
export function useMenuFilterPart(part: string) {
  if (useMenuFilterImpl() === null) {
    throw new Error(
      `Base UI: <Menu.${part}> must be placed in a menu wrapped in <Menu.FilterProvider>. ` +
        'It reads the filter query and the matching items from the provider, which a plain menu ' +
        'does not have. Wrap the <Menu.Root> or <Menu.SubmenuRoot> it belongs to in ' +
        '<Menu.FilterProvider>. See https://base-ui.com/react/components/menu#filtering',
    );
  }
}

export interface MenuFilterItem {
  visible: Accessor<boolean>;
  /** The consumer's ref merged with the filter's. */
  ref: RefCallback<HTMLElement>;
  props: HTMLProps | undefined;
  /** Renders the item, inserting it into the list only while it matches the query. */
  render: (createItem: () => JSX.Element) => JSX.Element;
}

/**
 * Registers an item part with the filter of the menu it belongs to.
 *
 * Solid port note: returns `null` in a plain menu, whose items render the plain implementation
 * directly and are always visible (React returns an always-visible result instead).
 */
export function useMenuFilterItem(
  props: { label?: string | undefined; ref?: unknown },
  scope: MenuFilterPartScope = 'root',
): MenuFilterItem | null {
  const impl = useMenuFilterImpl(scope);
  if (impl === null) {
    return null;
  }

  const useItem = scope === 'submenu-trigger' ? impl.useSubmenuTrigger : impl.useItem;
  const item = useItem({
    get label() {
      return props.label;
    },
  });

  const ref: RefCallback<HTMLElement> = (element) => {
    applyRef(props.ref as RefInput<HTMLElement> | undefined, element);
    item.ref?.(element);
  };

  return {
    visible: item.visible,
    ref,
    props: item.props,
    render: (createItem) => impl.renderItem(item, createItem),
  };
}
