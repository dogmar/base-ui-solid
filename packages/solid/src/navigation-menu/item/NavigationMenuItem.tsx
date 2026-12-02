import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import {
  NavigationMenuItemContext,
  type NavigationMenuItemContextValue,
} from './NavigationMenuItemContext';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * An individual navigation menu item.
 * Renders a `<li>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuItem(componentProps: NavigationMenuItem.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'value',
    'ref',
  );

  const fallbackValue = useBaseUiId();
  const value = () => componentProps.value ?? fallbackValue();

  const contextValue: NavigationMenuItemContextValue = { value };

  // `useRenderElement` is invoked inside the JSX children position so the
  // user's children are created under the context provider.
  return (
    <NavigationMenuItemContext value={contextValue}>
      <IsolateChildren>
        {useRenderElement('li', componentProps, {
          ref: componentProps.ref,
          props: [elementProps],
        })}
      </IsolateChildren>
    </NavigationMenuItemContext>
  );
}

export interface NavigationMenuItemState {}

export interface NavigationMenuItemProps extends BaseUIComponentProps<
  'li',
  NavigationMenuItemState
> {
  /**
   * A unique value that identifies this navigation menu item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the navigation menu programmatically.
   */
  value?: any;
}

export namespace NavigationMenuItem {
  export type State = NavigationMenuItemState;
  export type Props = NavigationMenuItemProps;
}
