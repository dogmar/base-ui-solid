import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useMenuRootContext } from '../root/MenuRootContext';
import { MenuPortalContext } from './MenuPortalContext';
import { FloatingPortal } from '../../utils/popups/portal/FloatingPortal';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPortal(props: MenuPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children');

  const { store, parent } = useMenuRootContext();
  const mounted = store.useState('mounted');

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // The hidden `aria-owns` owner renders here, in the component tree, so the role must be decided
  // by where this portal sits, not by the active trigger. `parent` comes from context (the
  // `Menu.Root` position), unlike the store's `parent`, which a detached trigger overwrites with
  // its own.
  const portalOwnerRole = parent.type === 'menu' || parent.type === 'menubar' ? 'group' : undefined;

  // Isolate the portal's reactive focus guards from the surrounding provider's child resolution.
  // The full portal supplies the focus-manager context needed to tab across a portalled menu.
  return (
    <MenuPortalContext value={keepMounted}>
      <IsolateChildren>
        <FloatingPortal {...portalProps} portalOwnerRole={portalOwnerRole}>
          <Show when={shouldRender()}>{props.children}</Show>
        </FloatingPortal>
      </IsolateChildren>
    </MenuPortalContext>
  );
}

export interface MenuPortalState {}

export interface MenuPortalProps extends BaseUIComponentProps<'div', MenuPortalState> {
  /**
   * Whether to keep the portal mounted in the DOM while the popup is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined;
  /**
   * A parent element to render the portal element into.
   */
  container?:
    HTMLElement | ShadowRoot | RefObject<HTMLElement | ShadowRoot | null> | null | undefined;
}

export namespace MenuPortal {
  export type State = MenuPortalState;
  export type Props = MenuPortalProps;
}
