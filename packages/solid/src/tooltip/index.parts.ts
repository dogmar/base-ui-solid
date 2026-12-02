import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { TooltipRoot as Root } from './root/TooltipRoot';
import { TooltipTrigger as TooltipTriggerImpl } from './trigger/TooltipTrigger';

/**
 * An element to attach the tooltip to.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Trigger<Payload = unknown>(props: TooltipTriggerImpl.Props<Payload>): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<TooltipTriggerImpl.Props<Payload>, 'button', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return TooltipTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = TooltipTriggerImpl.State;
  export import Props = TooltipTriggerImpl.Props;
}
import { TooltipPortal as TooltipPortalImpl } from './portal/TooltipPortal';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Portal(props: Parameters<typeof TooltipPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TooltipPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return TooltipPortalImpl(props);
}
export declare namespace Portal {
  export import State = TooltipPortalImpl.State;
  export import Props = TooltipPortalImpl.Props;
}
import { TooltipPositioner as TooltipPositionerImpl } from './positioner/TooltipPositioner';

/**
 * Positions the tooltip against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Positioner(props: Parameters<typeof TooltipPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TooltipPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return TooltipPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = TooltipPositionerImpl.State;
  export import Props = TooltipPositionerImpl.Props;
}
import { TooltipPopup as TooltipPopupImpl } from './popup/TooltipPopup';

/**
 * A container for the tooltip contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Popup(props: Parameters<typeof TooltipPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TooltipPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return TooltipPopupImpl(props);
}
export declare namespace Popup {
  export import State = TooltipPopupImpl.State;
  export import Props = TooltipPopupImpl.Props;
}
import { TooltipArrow as TooltipArrowImpl } from './arrow/TooltipArrow';

/**
 * Displays an element positioned against the tooltip anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Arrow(props: Parameters<typeof TooltipArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TooltipArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return TooltipArrowImpl(props);
}
export declare namespace Arrow {
  export import State = TooltipArrowImpl.State;
  export import Props = TooltipArrowImpl.Props;
}
export { TooltipProvider as Provider } from './provider/TooltipProvider';
import { TooltipViewport as TooltipViewportImpl } from './viewport/TooltipViewport';

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger, and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tooltip](https://base-ui.com/react/components/tooltip)
 */
export function Viewport(props: Parameters<typeof TooltipViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof TooltipViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return TooltipViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = TooltipViewportImpl.Props;
  export import State = TooltipViewportImpl.State;
}
export {
  createTooltipHandle as createHandle,
  TooltipHandle as Handle,
} from './store/TooltipHandle';
