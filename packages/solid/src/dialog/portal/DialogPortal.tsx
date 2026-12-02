import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { FloatingPortal } from '../../utils/popups/portal/FloatingPortal';
import { IsolateChildren } from '../../solid-utils/isolateChildren';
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

  return (
    <FloatingPortal {...portalProps}>
      <DialogPortalContext value={keepMounted}>
        <Show when={shouldRender()}>
          <IsolateChildren>
            <Show when={mounted() && modal() === true}>
              <InternalBackdrop
                ref={(element) => {
                  store.context.internalBackdropRef.current = element;
                }}
                inert={!open()}
              />
            </Show>
            {props.children}
          </IsolateChildren>
        </Show>
      </DialogPortalContext>
    </FloatingPortal>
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
