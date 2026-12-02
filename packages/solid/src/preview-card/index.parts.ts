import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { PreviewCardPortal as PreviewCardPortalImpl } from './portal/PreviewCardPortal';
import { PreviewCardTrigger as PreviewCardTriggerImpl } from './trigger/PreviewCardTrigger';
import { PreviewCardPositioner as PreviewCardPositionerImpl } from './positioner/PreviewCardPositioner';
import { PreviewCardPopup as PreviewCardPopupImpl } from './popup/PreviewCardPopup';
import { PreviewCardArrow as PreviewCardArrowImpl } from './arrow/PreviewCardArrow';
import { PreviewCardBackdrop as PreviewCardBackdropImpl } from './backdrop/PreviewCardBackdrop';
import { PreviewCardViewport as PreviewCardViewportImpl } from './viewport/PreviewCardViewport';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { PreviewCardRoot as Root } from './root/PreviewCardRoot';

/**
 * A portal element that moves the popup to a different part of the DOM.
 * By default, the portal element is appended to `<body>`.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Portal(props: Parameters<typeof PreviewCardPortalImpl>[0]): JSX.Element;
export function Portal<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardPortalImpl>[0], 'div', Tag>,
): JSX.Element;
export function Portal(props: any): JSX.Element {
  return PreviewCardPortalImpl(props);
}
export declare namespace Portal {
  export import State = PreviewCardPortalImpl.State;
  export import Props = PreviewCardPortalImpl.Props;
}

/**
 * A link that opens the preview card.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Trigger<Payload = unknown>(
  props: PreviewCardTriggerImpl.Props<Payload>,
): JSX.Element;
export function Trigger<Tag extends IntrinsicTag, Payload = unknown>(
  props: PolymorphicTagProps<PreviewCardTriggerImpl.Props<Payload>, 'a', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return PreviewCardTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = PreviewCardTriggerImpl.State;
  export import Props = PreviewCardTriggerImpl.Props;
}

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Positioner(props: Parameters<typeof PreviewCardPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return PreviewCardPositionerImpl(props);
}
export declare namespace Positioner {
  export import State = PreviewCardPositionerImpl.State;
  export import Props = PreviewCardPositionerImpl.Props;
}

/**
 * A container for the preview card contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Popup(props: Parameters<typeof PreviewCardPopupImpl>[0]): JSX.Element;
export function Popup<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardPopupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Popup(props: any): JSX.Element {
  return PreviewCardPopupImpl(props);
}
export declare namespace Popup {
  export import State = PreviewCardPopupImpl.State;
  export import Props = PreviewCardPopupImpl.Props;
}

/**
 * Displays an element positioned against the preview card anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Arrow(props: Parameters<typeof PreviewCardArrowImpl>[0]): JSX.Element;
export function Arrow<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardArrowImpl>[0], 'div', Tag>,
): JSX.Element;
export function Arrow(props: any): JSX.Element {
  return PreviewCardArrowImpl(props);
}
export declare namespace Arrow {
  export import State = PreviewCardArrowImpl.State;
  export import Props = PreviewCardArrowImpl.Props;
}

/**
 * A presentational overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Backdrop(props: Parameters<typeof PreviewCardBackdropImpl>[0]): JSX.Element;
export function Backdrop<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardBackdropImpl>[0], 'div', Tag>,
): JSX.Element;
export function Backdrop(props: any): JSX.Element {
  return PreviewCardBackdropImpl(props);
}
export declare namespace Backdrop {
  export import State = PreviewCardBackdropImpl.State;
  export import Props = PreviewCardBackdropImpl.Props;
}

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger, and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function Viewport(props: Parameters<typeof PreviewCardViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof PreviewCardViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return PreviewCardViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = PreviewCardViewportImpl.Props;
  export import State = PreviewCardViewportImpl.State;
}
export {
  createPreviewCardHandle as createHandle,
  PreviewCardHandle as Handle,
} from './store/PreviewCardHandle';
