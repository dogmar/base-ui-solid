import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { type BaseUIComponentProps } from '../../internals/types';
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext';
import { NavigationMenuPortalContext } from './NavigationMenuPortalContext';
import { IsolatedFloatingPortalLite } from '../../utils/popups/portal/IsolatedFloatingPortalLite';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuPortal(props: NavigationMenuPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children');

  const { mounted } = useNavigationMenuRootContext();

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // The portal stays mounted and the open/close gate lives inside its
  // children, matching the committed `FloatingPortal` usage pattern.
  // Deviation from React: the (empty) portal element remains in the DOM while
  // the menu is closed, instead of being removed with the whole portal.
  return (
    <NavigationMenuPortalContext value={keepMounted}>
      <IsolatedFloatingPortalLite {...portalProps}>
        <Show when={shouldRender()}>{props.children}</Show>
      </IsolatedFloatingPortalLite>
    </NavigationMenuPortalContext>
  );
}

export interface NavigationMenuPortalState {}

export interface NavigationMenuPortalProps extends BaseUIComponentProps<
  'div',
  NavigationMenuPortalState
> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined;
  /**
   * A parent element to render the portal element into.
   */
  container?: HTMLElement | ShadowRoot | RefObject<HTMLElement | ShadowRoot> | null | undefined;
}

export namespace NavigationMenuPortal {
  export type State = NavigationMenuPortalState;
  export type Props = NavigationMenuPortalProps;
}
