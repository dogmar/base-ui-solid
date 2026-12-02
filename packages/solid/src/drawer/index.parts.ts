import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { DrawerBackdrop as DrawerBackdropImpl } from './backdrop/DrawerBackdrop';
import { DrawerClose as DrawerCloseImpl } from './close/DrawerClose';
import { DrawerContent as DrawerContentImpl } from './content/DrawerContent';
import { DrawerDescription as DrawerDescriptionImpl } from './description/DrawerDescription';
import { DrawerIndent as DrawerIndentImpl } from './indent/DrawerIndent';
import { DrawerIndentBackground as DrawerIndentBackgroundImpl } from './indent-background/DrawerIndentBackground';
import { DrawerPopup as DrawerPopupImpl } from './popup/DrawerPopup';
import { DrawerPortal as DrawerPortalImpl } from './portal/DrawerPortal';
import { DrawerSwipeArea as DrawerSwipeAreaImpl } from './swipe-area/DrawerSwipeArea';
import { DrawerTitle as DrawerTitleImpl } from './title/DrawerTitle';
import { DrawerTrigger as DrawerTriggerImpl } from './trigger/DrawerTrigger';
import { DrawerViewport as DrawerViewportImpl } from './viewport/DrawerViewport';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Backdrop(props: Parameters<typeof DrawerBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return DrawerBackdropImpl(props);
}
export declare namespace Backdrop {
  export import Props = DrawerBackdropImpl.Props;
  export import State = DrawerBackdropImpl.State;
}

/**
 * A button that closes the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Close(props: Parameters<typeof DrawerCloseImpl>[0]): JSX.Element;
export function Close<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerCloseImpl>[0], 'button', Tag>,
): JSX.Element;
export function Close(props: any): JSX.Element {
  return DrawerCloseImpl(props);
}
export declare namespace Close {
  export import Props = DrawerCloseImpl.Props;
  export import State = DrawerCloseImpl.State;
}

/**
 * A container for the drawer contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Content(props: Parameters<typeof DrawerContentImpl>[0]): JSX.Element;
export function Content<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerContentImpl>[0], 'div', Tag>,
): JSX.Element;
export function Content(props: any): JSX.Element {
  return DrawerContentImpl(props);
}
export declare namespace Content {
  export import Props = DrawerContentImpl.Props;
  export import State = DrawerContentImpl.State;
}

/**
 * A paragraph with additional information about the drawer.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Description(props: Parameters<typeof DrawerDescriptionImpl>[0]): JSX.Element;
export function Description<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerDescriptionImpl>[0], 'p', Tag>,
): JSX.Element;
export function Description(props: any): JSX.Element {
  return DrawerDescriptionImpl(props);
}
export declare namespace Description {
  export import Props = DrawerDescriptionImpl.Props;
  export import State = DrawerDescriptionImpl.State;
}

/**
 * A wrapper element intended to contain your app's main UI.
 * Applies `data-active` when any drawer within the nearest `<Drawer.Provider>` is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Indent(props: Parameters<typeof DrawerIndentImpl>[0]): JSX.Element;
export function Indent<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerIndentImpl>[0], 'div', Tag>,
): JSX.Element;
export function Indent(props: any): JSX.Element {
  return DrawerIndentImpl(props);
}
export declare namespace Indent {
  export import State = DrawerIndentImpl.State;
  export import Props = DrawerIndentImpl.Props;
}

/**
 * An element placed before `<Drawer.Indent>` to render a background layer that can be styled based on whether any drawer is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function IndentBackground(
  props: Parameters<typeof DrawerIndentBackgroundImpl>[0],
): JSX.Element;
export function IndentBackground<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerIndentBackgroundImpl>[0], 'div', Tag>,
): JSX.Element;
export function IndentBackground(props: any): JSX.Element {
  return DrawerIndentBackgroundImpl(props);
}
export declare namespace IndentBackground {
  export import State = DrawerIndentBackgroundImpl.State;
  export import Props = DrawerIndentBackgroundImpl.Props;
}

/**
 * A container for the drawer contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Popup(props: Parameters<typeof DrawerPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return DrawerPopupImpl(props);
}
export declare namespace Popup {
  export import Props = DrawerPopupImpl.Props;
  export import State = DrawerPopupImpl.State;
}

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Portal(props: Parameters<typeof DrawerPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return DrawerPortalImpl(props);
}
export declare namespace Portal {
  export import Props = DrawerPortalImpl.Props;
  export import State = DrawerPortalImpl.State;
}
export { DrawerProvider as Provider } from './provider/DrawerProvider';
export { DrawerRoot as Root } from './root/DrawerRoot';

/**
 * An invisible area that listens for swipe gestures to open the drawer.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function SwipeArea(props: Parameters<typeof DrawerSwipeAreaImpl>[0]): JSX.Element;
export function SwipeArea<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerSwipeAreaImpl>[0], 'div', Tag>,
): JSX.Element;
export function SwipeArea(props: any): JSX.Element {
  return DrawerSwipeAreaImpl(props);
}
export declare namespace SwipeArea {
  export import Props = DrawerSwipeAreaImpl.Props;
  export import State = DrawerSwipeAreaImpl.State;
}

/**
 * A heading that labels the drawer.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Title(props: Parameters<typeof DrawerTitleImpl>[0]): JSX.Element;
export function Title<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerTitleImpl>[0], 'h2', Tag>,
): JSX.Element;
export function Title(props: any): JSX.Element {
  return DrawerTitleImpl(props);
}
export declare namespace Title {
  export import Props = DrawerTitleImpl.Props;
  export import State = DrawerTitleImpl.State;
}

/**
 * A button that opens the drawer.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Trigger<Payload = unknown>(props: DrawerTriggerImpl.Props<Payload>): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<DrawerTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return DrawerTriggerImpl(props);
}
export declare namespace Trigger {
  export import Props = DrawerTriggerImpl.Props;
  export import State = DrawerTriggerImpl.State;
}

/**
 * A positioning container for the drawer popup that can be made scrollable.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Drawer](https://base-ui.com/react/components/drawer)
 */
export function Viewport(props: Parameters<typeof DrawerViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof DrawerViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return DrawerViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = DrawerViewportImpl.Props;
  export import State = DrawerViewportImpl.State;
}
export { DrawerVirtualKeyboardProvider as VirtualKeyboardProvider } from './virtual-keyboard-provider/DrawerVirtualKeyboardProvider';
export { createDrawerHandle as createHandle, DrawerHandle as Handle } from './handle';
