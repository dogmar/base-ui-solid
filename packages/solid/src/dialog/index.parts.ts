import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { DialogBackdrop as DialogBackdropImpl } from './backdrop/DialogBackdrop';
import { DialogClose as DialogCloseImpl } from './close/DialogClose';
import { DialogDescription as DialogDescriptionImpl } from './description/DialogDescription';
import { DialogPopup as DialogPopupImpl } from './popup/DialogPopup';
import { DialogPortal as DialogPortalImpl } from './portal/DialogPortal';
import { DialogViewport as DialogViewportImpl } from './viewport/DialogViewport';
import { DialogTitle as DialogTitleImpl } from './title/DialogTitle';
import { DialogTrigger as DialogTriggerImpl } from './trigger/DialogTrigger';

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Backdrop(props: Parameters<typeof DialogBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return DialogBackdropImpl(props);
}
export declare namespace Backdrop {
  export import Props = DialogBackdropImpl.Props;
  export import State = DialogBackdropImpl.State;
}

/**
 * A button that closes the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Close(props: Parameters<typeof DialogCloseImpl>[0]): JSX.Element;
export function Close<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogCloseImpl>[0], 'button', Tag>,
): JSX.Element;
export function Close(props: any): JSX.Element {
  return DialogCloseImpl(props);
}
export declare namespace Close {
  export import Props = DialogCloseImpl.Props;
  export import State = DialogCloseImpl.State;
}

/**
 * A paragraph with additional information about the dialog.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Description(props: Parameters<typeof DialogDescriptionImpl>[0]): JSX.Element;
export function Description<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogDescriptionImpl>[0], 'p', Tag>,
): JSX.Element;
export function Description(props: any): JSX.Element {
  return DialogDescriptionImpl(props);
}
export declare namespace Description {
  export import Props = DialogDescriptionImpl.Props;
  export import State = DialogDescriptionImpl.State;
}

/**
 * A container for the dialog contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Popup(props: Parameters<typeof DialogPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return DialogPopupImpl(props);
}
export declare namespace Popup {
  export import Props = DialogPopupImpl.Props;
  export import State = DialogPopupImpl.State;
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Portal(props: Parameters<typeof DialogPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return DialogPortalImpl(props);
}
export declare namespace Portal {
  export import State = DialogPortalImpl.State;
  export import Props = DialogPortalImpl.Props;
}
export { DialogRoot as Root } from './root/DialogRoot';

/**
 * A positioning container for the dialog popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Viewport(props: Parameters<typeof DialogViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return DialogViewportImpl(props);
}
export declare namespace Viewport {
  export import State = DialogViewportImpl.State;
  export import Props = DialogViewportImpl.Props;
}

/**
 * A heading that labels the dialog.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Title(props: Parameters<typeof DialogTitleImpl>[0]): JSX.Element;
export function Title<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DialogTitleImpl>[0], 'h2', Tag>,
): JSX.Element;
export function Title(props: any): JSX.Element {
  return DialogTitleImpl(props);
}
export declare namespace Title {
  export import Props = DialogTitleImpl.Props;
  export import State = DialogTitleImpl.State;
}

/**
 * A button that opens the dialog.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Dialog](https://base-ui.com/react/components/dialog)
 */
export function Trigger<Payload = unknown>(props: DialogTriggerImpl.Props<Payload>): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<DialogTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return DialogTriggerImpl(props);
}
export declare namespace Trigger {
  export import Props = DialogTriggerImpl.Props;
  export import State = DialogTriggerImpl.State;
}
export { createDialogHandle as createHandle, DialogHandle as Handle } from './store/DialogHandle';
