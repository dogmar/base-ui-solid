import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { FloatingPortal } from '../../utils/popups/portal/FloatingPortal';
import type { BaseUIComponentProps } from '../../internals/types';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import { ComboboxPortalContext } from './ComboboxPortalContext';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPortal(props: ComboboxPortal.Props): JSX.Element {
  const portalProps = omit(props, 'children', 'keepMounted');

  const keepMounted = () => props.keepMounted ?? false;

  const store = useComboboxRootContext();

  const mounted = store.useState('mounted');
  const forceMounted = store.useState('forceMounted');

  const shouldRender = () => mounted() || keepMounted() || forceMounted();

  // The portal stays mounted and the open/close gate lives inside its
  // children. Deviation from React: the (empty) portal element remains in
  // the DOM while the combobox is closed, instead of being removed with the
  // whole portal.
  return (
    <ComboboxPortalContext value={keepMounted}>
      <FloatingPortal {...portalProps}>
        <Show when={shouldRender()}>{props.children}</Show>
      </FloatingPortal>
    </ComboboxPortalContext>
  );
}

export interface ComboboxPortalState {}

export interface ComboboxPortalProps extends BaseUIComponentProps<'div', ComboboxPortalState> {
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

export namespace ComboboxPortal {
  export type State = ComboboxPortalState;
  export type Props = ComboboxPortalProps;
}
