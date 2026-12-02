import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { DrawerBackdrop as DrawerBackdropImpl } from './backdrop/DrawerBackdrop';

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
export { DrawerClose as Close } from './close/DrawerClose';
import { DrawerContent as DrawerContentImpl } from './content/DrawerContent';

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
export { DrawerDescription as Description } from './description/DrawerDescription';
import { DrawerIndent as DrawerIndentImpl } from './indent/DrawerIndent';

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
import { DrawerIndentBackground as DrawerIndentBackgroundImpl } from './indent-background/DrawerIndentBackground';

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
import { DrawerPopup as DrawerPopupImpl } from './popup/DrawerPopup';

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
export { DrawerPortal as Portal } from './portal/DrawerPortal';
export { DrawerProvider as Provider } from './provider/DrawerProvider';
export { DrawerRoot as Root } from './root/DrawerRoot';
import { DrawerSwipeArea as DrawerSwipeAreaImpl } from './swipe-area/DrawerSwipeArea';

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
export { DrawerTitle as Title } from './title/DrawerTitle';
export { DrawerTrigger as Trigger } from './trigger/DrawerTrigger';
import { DrawerViewport as DrawerViewportImpl } from './viewport/DrawerViewport';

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
