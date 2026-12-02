import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { ScrollAreaRoot as ScrollAreaRootImpl } from './root/ScrollAreaRoot';
import { ScrollAreaViewport as ScrollAreaViewportImpl } from './viewport/ScrollAreaViewport';
import { ScrollAreaScrollbar as ScrollAreaScrollbarImpl } from './scrollbar/ScrollAreaScrollbar';
import { ScrollAreaContent as ScrollAreaContentImpl } from './content/ScrollAreaContent';
import { ScrollAreaThumb as ScrollAreaThumbImpl } from './thumb/ScrollAreaThumb';
import { ScrollAreaCorner as ScrollAreaCornerImpl } from './corner/ScrollAreaCorner';

/**
 * Groups all parts of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Root(props: Parameters<typeof ScrollAreaRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return ScrollAreaRootImpl(props);
}
export declare namespace Root {
  export import State = ScrollAreaRootImpl.State;
  export import Props = ScrollAreaRootImpl.Props;
}

/**
 * The actual scrollable container of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Viewport(props: Parameters<typeof ScrollAreaViewportImpl>[0]): JSX.Element;
export function Viewport<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaViewportImpl>[0], 'div', Tag>,
): JSX.Element;
export function Viewport(props: any): JSX.Element {
  return ScrollAreaViewportImpl(props);
}
export declare namespace Viewport {
  export import Props = ScrollAreaViewportImpl.Props;
  export import State = ScrollAreaViewportImpl.State;
}

/**
 * A vertical or horizontal scrollbar for the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Scrollbar(props: Parameters<typeof ScrollAreaScrollbarImpl>[0]): JSX.Element;
export function Scrollbar<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaScrollbarImpl>[0], 'div', Tag>,
): JSX.Element;
export function Scrollbar(props: any): JSX.Element {
  return ScrollAreaScrollbarImpl(props);
}
export declare namespace Scrollbar {
  export import State = ScrollAreaScrollbarImpl.State;
  export import Props = ScrollAreaScrollbarImpl.Props;
}

/**
 * A container for the content of the scroll area.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Content(props: Parameters<typeof ScrollAreaContentImpl>[0]): JSX.Element;
export function Content<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaContentImpl>[0], 'div', Tag>,
): JSX.Element;
export function Content(props: any): JSX.Element {
  return ScrollAreaContentImpl(props);
}
export declare namespace Content {
  export import State = ScrollAreaContentImpl.State;
  export import Props = ScrollAreaContentImpl.Props;
}

/**
 * The draggable part of the scrollbar that indicates the current scroll position.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Thumb(props: Parameters<typeof ScrollAreaThumbImpl>[0]): JSX.Element;
export function Thumb<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaThumbImpl>[0], 'div', Tag>,
): JSX.Element;
export function Thumb(props: any): JSX.Element {
  return ScrollAreaThumbImpl(props);
}
export declare namespace Thumb {
  export import State = ScrollAreaThumbImpl.State;
  export import Props = ScrollAreaThumbImpl.Props;
}

/**
 * A small rectangular area that appears at the intersection of horizontal and vertical scrollbars.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Scroll Area](https://base-ui.com/react/components/scroll-area)
 */
export function Corner(props: Parameters<typeof ScrollAreaCornerImpl>[0]): JSX.Element;
export function Corner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ScrollAreaCornerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Corner(props: any): JSX.Element {
  return ScrollAreaCornerImpl(props);
}
export declare namespace Corner {
  export import State = ScrollAreaCornerImpl.State;
  export import Props = ScrollAreaCornerImpl.Props;
}
