import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { AvatarRoot as AvatarRootImpl } from './root/AvatarRoot';
import { AvatarImage as AvatarImageImpl } from './image/AvatarImage';
import { AvatarFallback as AvatarFallbackImpl } from './fallback/AvatarFallback';

/**
 * Displays a user's profile picture, initials, or fallback icon.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function Root(props: Parameters<typeof AvatarRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AvatarRootImpl>[0], 'span', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return AvatarRootImpl(props);
}
export declare namespace Root {
  export import State = AvatarRootImpl.State;
  export import Props = AvatarRootImpl.Props;
}

/**
 * The image to be displayed in the avatar.
 * Renders an `<img>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function Image(props: Parameters<typeof AvatarImageImpl>[0]): JSX.Element;
export function Image<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AvatarImageImpl>[0], 'img', Tag>,
): JSX.Element;
export function Image(props: any): JSX.Element {
  return AvatarImageImpl(props);
}
export declare namespace Image {
  export import State = AvatarImageImpl.State;
  export import Props = AvatarImageImpl.Props;
}

/**
 * Rendered when the image fails to load or when no image is provided.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Avatar](https://base-ui.com/react/components/avatar)
 */
export function Fallback(props: Parameters<typeof AvatarFallbackImpl>[0]): JSX.Element;
export function Fallback<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof AvatarFallbackImpl>[0], 'span', Tag>,
): JSX.Element;
export function Fallback(props: any): JSX.Element {
  return AvatarFallbackImpl(props);
}
export declare namespace Fallback {
  export import State = AvatarFallbackImpl.State;
  export import Props = AvatarFallbackImpl.Props;
}
