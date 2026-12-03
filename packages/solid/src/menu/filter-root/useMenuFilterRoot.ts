import { omit } from 'solid-js';
import { createRef } from '../../solid-utils/refs';
import type { RefObject } from '../../solid-utils/refs';
import type { MenuFilterRootProps } from './MenuFilterRoot';
import type { MenuFilterDropdownProps } from './MenuFilterDropdown';

/**
 * Splits a filterable root's props between the menu root and the filter below it.
 *
 * Solid port note: `rootProps` and `dropdownProps` are reactive views over `props` (getters); the
 * caller passes `children` itself.
 */
export function useMenuFilterRoot<Props extends MenuFilterRootProps<any>>(props: Props) {
  const autoHighlight = () => props.autoHighlight ?? false;

  const virtualFocusRef: RefObject<HTMLElement> = createRef<HTMLElement>();

  const otherProps = omit(
    props,
    'children',
    'value',
    'defaultValue',
    'onValueChange',
    'filter',
    'autoHighlight',
    'locale',
  );

  const filterRootProps = {
    virtualFocus: true,
    virtualFocusRef,
    get allowEscape() {
      return !autoHighlight();
    },
    get resetOnPointerLeave() {
      return autoHighlight() !== 'always';
    },
  };

  const dropdownProps: Omit<MenuFilterDropdownProps, 'children'> = {
    get value() {
      return props.value;
    },
    get defaultValue() {
      return props.defaultValue;
    },
    get onValueChange() {
      return props.onValueChange;
    },
    get filter() {
      return props.filter;
    },
    get autoHighlight() {
      return autoHighlight();
    },
    get locale() {
      return props.locale;
    },
  };

  return { rootProps: otherProps, filterRootProps, dropdownProps };
}
