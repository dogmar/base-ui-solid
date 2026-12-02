import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { AlertDialogTrigger as AlertDialogTriggerImpl } from './trigger/AlertDialogTrigger';

export { AlertDialogRoot as Root } from './root/AlertDialogRoot';
export { Backdrop } from '../dialog/index.parts';
export { Close } from '../dialog/index.parts';
export { Description } from '../dialog/index.parts';
export { Popup } from '../dialog/index.parts';
export { Portal } from '../dialog/index.parts';
export { Title } from '../dialog/index.parts';

/**
 * A button that opens the alert dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Alert Dialog](https://base-ui.com/react/components/alert-dialog)
 */
export function Trigger<Payload = unknown>(
  props: AlertDialogTriggerImpl.Props<Payload>,
): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<AlertDialogTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return AlertDialogTriggerImpl(props);
}
export declare namespace Trigger {
  export import Props = AlertDialogTriggerImpl.Props;
  export import State = AlertDialogTriggerImpl.State;
}
export { Viewport } from '../dialog/index.parts';
export { AlertDialogHandle as Handle, createAlertDialogHandle as createHandle } from './handle';
