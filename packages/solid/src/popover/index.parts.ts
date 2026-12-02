import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { PopoverRoot as Root } from './root/PopoverRoot';
import { PopoverTrigger as PopoverTriggerImpl } from './trigger/PopoverTrigger';

/**
 * A button that opens the popover.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Trigger<Payload = unknown>(props: PopoverTriggerImpl.Props<Payload>): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<PopoverTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return PopoverTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = PopoverTriggerImpl.State;
  export import Props = PopoverTriggerImpl.Props;
}
import { PopoverPortal as PopoverPortalImpl } from './portal/PopoverPortal';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Portal(props: Parameters<typeof PopoverPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return PopoverPortalImpl(props);
}
export declare namespace Portal {
  export import State = PopoverPortalImpl.State;
  export import Props = PopoverPortalImpl.Props;
}
import { PopoverPositioner as PopoverPositionerImpl } from './positioner/PopoverPositioner';

/**
 * Positions the popover against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Positioner(props: Parameters<typeof PopoverPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return PopoverPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = PopoverPositionerImpl.State;
  export import Props = PopoverPositionerImpl.Props;
}
import { PopoverPopup as PopoverPopupImpl } from './popup/PopoverPopup';

/**
 * A container for the popover contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Popup(props: Parameters<typeof PopoverPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return PopoverPopupImpl(props);
}
export declare namespace Popup {
  export import State = PopoverPopupImpl.State;
  export import Props = PopoverPopupImpl.Props;
}
import { PopoverArrow as PopoverArrowImpl } from './arrow/PopoverArrow';

/**
 * Displays an element positioned against the popover anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Arrow(props: Parameters<typeof PopoverArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return PopoverArrowImpl(props);
}
export declare namespace Arrow {
  export import State = PopoverArrowImpl.State;
  export import Props = PopoverArrowImpl.Props;
}
import { PopoverBackdrop as PopoverBackdropImpl } from './backdrop/PopoverBackdrop';

/**
 * An overlay displayed beneath the popover.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Backdrop(props: Parameters<typeof PopoverBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return PopoverBackdropImpl(props);
}
export declare namespace Backdrop {
  export import State = PopoverBackdropImpl.State;
  export import Props = PopoverBackdropImpl.Props;
}
import { PopoverTitle as PopoverTitleImpl } from './title/PopoverTitle';

/**
 * A heading that labels the popover.
 * Renders an `<h2>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Title(props: Parameters<typeof PopoverTitleImpl>[0]): JSX.Element;
export function Title<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverTitleImpl>[0], 'h1', Tag>,
): JSX.Element;
export function Title(props: any): JSX.Element {
  return PopoverTitleImpl(props);
}
export declare namespace Title {
  export import State = PopoverTitleImpl.State;
  export import Props = PopoverTitleImpl.Props;
}
import { PopoverDescription as PopoverDescriptionImpl } from './description/PopoverDescription';

/**
 * A paragraph with additional information about the popover.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Description(props: Parameters<typeof PopoverDescriptionImpl>[0]): JSX.Element;
export function Description<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverDescriptionImpl>[0], 'p', Tag>,
): JSX.Element;
export function Description(props: any): JSX.Element {
  return PopoverDescriptionImpl(props);
}
export declare namespace Description {
  export import State = PopoverDescriptionImpl.State;
  export import Props = PopoverDescriptionImpl.Props;
}
import { PopoverClose as PopoverCloseImpl } from './close/PopoverClose';

/**
 * A button that closes the popover.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Close(props: Parameters<typeof PopoverCloseImpl>[0]): JSX.Element;
export function Close<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverCloseImpl>[0], 'button', Tag>,
): JSX.Element;
export function Close(props: any): JSX.Element {
  return PopoverCloseImpl(props);
}
export declare namespace Close {
  export import State = PopoverCloseImpl.State;
  export import Props = PopoverCloseImpl.Props;
}
import { PopoverViewport as PopoverViewportImpl } from './viewport/PopoverViewport';

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger, and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function Viewport(props: Parameters<typeof PopoverViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PopoverViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return PopoverViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = PopoverViewportImpl.Props;
  export import State = PopoverViewportImpl.State;
}
export {
  createPopoverHandle as createHandle,
  PopoverHandle as Handle,
} from './store/PopoverHandle';
