import { omit, Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePreviewCardRootContext } from '../root/PreviewCardContext';
import { PreviewCardPortalContext } from './PreviewCardPortalContext';
import { IsolatedFloatingPortalLite } from '../../utils/popups/portal/IsolatedFloatingPortalLite';
import type { BaseUIComponentProps } from '../../internals/types';
import type { RefObject } from '../../solid-utils/refs';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardPortal(props: PreviewCardPortal.Props): JSX.Element {
  const portalProps = omit(props, 'keepMounted', 'children');

  const store = usePreviewCardRootContext();
  const mounted = store.useState('mounted');

  const keepMounted = () => props.keepMounted ?? false;
  const shouldRender = () => mounted() || keepMounted();

  // The portal stays mounted and the open/close gate lives inside its
  // children, matching the committed `FloatingPortal` usage pattern (see the
  // note in `TooltipPortal`). Deviation from React: the (empty) portal element
  // remains in the DOM while the preview card is closed, instead of being
  // removed with the whole portal.
  return (
    <PreviewCardPortalContext value={keepMounted}>
      <IsolatedFloatingPortalLite {...portalProps}>
        <Show when={shouldRender()}>{props.children}</Show>
      </IsolatedFloatingPortalLite>
    </PreviewCardPortalContext>
  );
}

export interface PreviewCardPortalState {}

export interface PreviewCardPortalProps extends BaseUIComponentProps<
  'div',
  PreviewCardPortalState
> {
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

export namespace PreviewCardPortal {
  export type State = PreviewCardPortalState;
  export type Props = PreviewCardPortalProps;
}
