import { createSignal, omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { ownerVisuallyHidden } from '../../internals/constants';
import { useMenuRootContext } from '../root/MenuRootContext';
import { MenuPortalContext } from './MenuPortalContext';
import { IsolatedFloatingPortalLite } from '../../utils/popups/portal/IsolatedFloatingPortalLite';
import { applyRef } from '../../solid-utils/refs';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuPortal(props: MenuPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children', 'ref');

  const { store, parent } = useMenuRootContext();
  const mounted = store.useState('mounted');
  const open = store.useState('open');

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // The hidden `aria-owns` owner renders here, in the component tree, so the role must be decided
  // by where this portal sits, not by the active trigger. `parent` comes from context (the
  // `Menu.Root` position), unlike the store's `parent`, which a detached trigger overwrites with
  // its own.
  const portalOwnerRole = parent.type === 'menu' || parent.type === 'menubar' ? 'group' : undefined;

  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null, { ownedWrite: true });

  const portalRef = (node: HTMLElement | null) => {
    applyRef(props.ref, node as HTMLDivElement | null);
    setPortalNode(node);
  };

  // Deviations from React, dictated by the Solid port of the floating-ui layer: the committed
  // `FloatingPortal` livelocks when it sits under an element-less provider (see the notes in
  // `IsolatedFloatingPortalLite`), so the hardened portal is used instead and the hidden
  // `aria-owns` owner — which `FloatingPortal` renders itself in React — is rendered here as an
  // always-mounted element whose attributes toggle with the open state. The portal element also
  // stays in the DOM while the menu is closed, with the open/close gate living inside its
  // children (see the note in `TooltipPortal`).
  return (
    <MenuPortalContext value={keepMounted}>
      <IsolatedFloatingPortalLite {...portalProps} ref={portalRef}>
        <Show when={shouldRender()}>{props.children}</Show>
      </IsolatedFloatingPortalLite>
      <span
        role={open() ? portalOwnerRole : undefined}
        aria-owns={open() ? portalNode()?.id || undefined : undefined}
        style={ownerVisuallyHidden}
      />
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
