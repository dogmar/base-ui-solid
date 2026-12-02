import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { ToastProvider as Provider } from './provider/ToastProvider';
import { ToastViewport as ToastViewportImpl } from './viewport/ToastViewport';

/**
 * A container viewport for toasts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Viewport(props: Parameters<typeof ToastViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return ToastViewportImpl(props);
}
export declare namespace Viewport {
  export import State = ToastViewportImpl.State;
  export import Props = ToastViewportImpl.Props;
}
import { ToastRoot as ToastRootImpl } from './root/ToastRoot';

/**
 * Groups all parts of an individual toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Root(props: Parameters<typeof ToastRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return ToastRootImpl(props);
}
export declare namespace Root {
  export import ToastObject = ToastRootImpl.ToastObject;
  export import State = ToastRootImpl.State;
  export import Props = ToastRootImpl.Props;
}
import { ToastContent as ToastContentImpl } from './content/ToastContent';

/**
 * A container for the contents of a toast.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Content(props: Parameters<typeof ToastContentImpl>[0]): JSX.Element;
export function Content<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastContentImpl>[0], 'div', Tag>,
): JSX.Element;
export function Content(props: any): JSX.Element {
  return ToastContentImpl(props);
}
export declare namespace Content {
  export import State = ToastContentImpl.State;
  export import Props = ToastContentImpl.Props;
}
import { ToastDescription as ToastDescriptionImpl } from './description/ToastDescription';

/**
 * A description that describes the toast.
 * Can be used as the default message for the toast when no title is provided.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Description(props: Parameters<typeof ToastDescriptionImpl>[0]): JSX.Element;
export function Description<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastDescriptionImpl>[0], 'p', Tag>,
): JSX.Element;
export function Description(props: any): JSX.Element {
  return ToastDescriptionImpl(props);
}
export declare namespace Description {
  export import State = ToastDescriptionImpl.State;
  export import Props = ToastDescriptionImpl.Props;
}
import { ToastTitle as ToastTitleImpl } from './title/ToastTitle';

/**
 * A title that labels the toast.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Title(props: Parameters<typeof ToastTitleImpl>[0]): JSX.Element;
export function Title<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastTitleImpl>[0], 'h2', Tag>,
): JSX.Element;
export function Title(props: any): JSX.Element {
  return ToastTitleImpl(props);
}
export declare namespace Title {
  export import State = ToastTitleImpl.State;
  export import Props = ToastTitleImpl.Props;
}
import { ToastClose as ToastCloseImpl } from './close/ToastClose';

/**
 * Closes the toast when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Close(props: Parameters<typeof ToastCloseImpl>[0]): JSX.Element;
export function Close<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastCloseImpl>[0], 'button', Tag>,
): JSX.Element;
export function Close(props: any): JSX.Element {
  return ToastCloseImpl(props);
}
export declare namespace Close {
  export import State = ToastCloseImpl.State;
  export import Props = ToastCloseImpl.Props;
}
import { ToastAction as ToastActionImpl } from './action/ToastAction';

/**
 * Performs an action when clicked.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Action(props: Parameters<typeof ToastActionImpl>[0]): JSX.Element;
export function Action<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastActionImpl>[0], 'button', Tag>,
): JSX.Element;
export function Action(props: any): JSX.Element {
  return ToastActionImpl(props);
}
export declare namespace Action {
  export import State = ToastActionImpl.State;
  export import Props = ToastActionImpl.Props;
}
import { ToastPortal as ToastPortalImpl } from './portal/ToastPortal';

/**
 * A portal element that moves the viewport to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Portal(props: Parameters<typeof ToastPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return ToastPortalImpl(props);
}
export declare namespace Portal {
  export import State = ToastPortalImpl.State;
  export import Props = ToastPortalImpl.Props;
}
import { ToastPositioner as ToastPositionerImpl } from './positioner/ToastPositioner';

/**
 * Positions the toast against the anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Positioner(props: Parameters<typeof ToastPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return ToastPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = ToastPositionerImpl.State;
  export import Props = ToastPositionerImpl.Props;
}
import { ToastArrow as ToastArrowImpl } from './arrow/ToastArrow';

/**
 * Displays an element positioned against the toast anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function Arrow(props: Parameters<typeof ToastArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToastArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return ToastArrowImpl(props);
}
export declare namespace Arrow {
  export import State = ToastArrowImpl.State;
  export import Props = ToastArrowImpl.Props;
}

export { useToastManager } from './useToastManager';
export { createToastManager } from './createToastManager';
