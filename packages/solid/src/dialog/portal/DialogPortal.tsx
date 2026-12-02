import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { IsolatedFloatingPortalLite } from '../../utils/popups/portal/IsolatedFloatingPortalLite';
import type { BaseUIComponentProps } from '../../internals/types';
import { useDialogRootContext } from '../root/DialogRootContext';
import { DialogPortalContext } from './DialogPortalContext';
import { InternalBackdrop } from '../../utils/popups/InternalBackdrop';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function DialogPortal(props: DialogPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children');

  const store = useDialogRootContext();
  const mounted = store.useState('mounted');
  const modal = store.useState('modal');
  const open = store.useState('open');

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // Deviations from React, dictated by the Solid port of the floating-ui
  // layer: the committed `FloatingPortal` livelocks when it sits under an
  // element-less provider (see the notes in `IsolatedFloatingPortalLite`), so
  // the hardened portal is used instead. The portal element also stays in the
  // DOM while the dialog is closed, with the open/close gate living inside its
  // children (see the note in `TooltipPortal`).
  return (
    <DialogPortalContext value={keepMounted}>
      <IsolatedFloatingPortalLite {...portalProps}>
        <Show when={shouldRender()}>
          <Show when={mounted() && modal() === true}>
            <InternalBackdrop ref={(element) => { store.context.internalBackdropRef.current = element; }} inert={!open()} />
          </Show>
          {props.children}
        </Show>
      </IsolatedFloatingPortalLite>
    </DialogPortalContext>
  );
}

export interface DialogPortalState {}

export interface DialogPortalProps extends BaseUIComponentProps<'div', DialogPortalState> {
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

export namespace DialogPortal {
  export type State = DialogPortalState;
  export type Props = DialogPortalProps;
}
