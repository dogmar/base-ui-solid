import { untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { MenuRootInternal } from '../root/MenuRoot';
import type { MenuRoot } from '../root/MenuRoot';
import type { MenuFilterProviderOptions } from '../filter-provider/MenuFilterProviderOptions';
import type { PayloadChildRenderFunction } from '../../utils/popups/popupRoot';
import { MenuFilterDropdown } from './MenuFilterDropdown';
import { useMenuFilterRoot } from './useMenuFilterRoot';

/**
 * The filterable implementation of `Menu.Root`, rendered in its place when the root sits inside
 * `Menu.FilterProvider`. Reached through the provider only, so a plain menu never bundles it.
 *
 * @internal
 */
export function MenuFilterRoot<Payload>(props: MenuFilterRootProps<Payload>): JSX.Element {
  const { rootProps, filterRootProps, dropdownProps } = useMenuFilterRoot(props);

  // Read `props.children` exactly once (PORTING.md rule 32a).
  const renderChildren = (payloadArg: Parameters<PayloadChildRenderFunction<Payload>>[0]) => {
    const children = untrack(() => props.children);
    return typeof children === 'function' && children.length > 0
      ? (children as PayloadChildRenderFunction<Payload>)(payloadArg)
      : (children as JSX.Element);
  };

  return (
    <MenuRootInternal<Payload> {...(rootProps as MenuRoot.Props<Payload>)} {...filterRootProps}>
      {(payloadArg: Parameters<PayloadChildRenderFunction<Payload>>[0]) => (
        <MenuFilterDropdown {...dropdownProps}>{renderChildren(payloadArg)}</MenuFilterDropdown>
      )}
    </MenuRootInternal>
  );
}

export type MenuFilterRootProps<Payload = unknown> = MenuRoot.Props<Payload> &
  MenuFilterProviderOptions;
