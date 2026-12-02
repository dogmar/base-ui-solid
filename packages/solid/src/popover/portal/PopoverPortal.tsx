import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { FloatingPortal } from '../../utils/popups/portal/FloatingPortal';
import type { BaseUIComponentProps } from '../../internals/types';
import { usePopoverRootContext } from '../root/PopoverRootContext';
import { PopoverPortalContext } from './PopoverPortalContext';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverPortal(props: PopoverPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children');

  const store = usePopoverRootContext();
  const mounted = store.useState('mounted');

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // The portal stays mounted and the open/close gate lives inside its
  // children (see the note in `TooltipPortal`). Deviation from React: the
  // (empty) portal element remains in the DOM while the popover is closed,
  // instead of being removed with the whole portal. The `keepMounted` context
  // provider sits inside the portal rather than around it: an element-less
  // provider directly wrapping `FloatingPortal` gets deep-resolved in a single
  // isolating memo by the Root's children isolation, which re-creates the
  // portal element on its own insertion signals and loops.
  return (
    <FloatingPortal {...portalProps}>
      <PopoverPortalContext value={keepMounted}>
        <Show when={shouldRender()}>{props.children}</Show>
      </PopoverPortalContext>
    </FloatingPortal>
  );
}

export interface PopoverPortalState {}

export interface PopoverPortalProps extends BaseUIComponentProps<'div', PopoverPortalState> {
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

export namespace PopoverPortal {
  export type State = PopoverPortalState;
  export type Props = PopoverPortalProps;
}
