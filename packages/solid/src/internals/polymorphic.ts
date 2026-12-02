import type { JSX } from '@solidjs/web';
import type { WithBaseUIEvent } from './types';

export type IntrinsicTag = keyof JSX.IntrinsicElements;

/** Keys Base UI types itself (state-aware `class`/`style`, any-shaped `ref`) or a part may redefine. */
type ManagedKey = 'class' | 'style' | 'ref' | 'color' | 'children';

/**
 * Each tag's attributes as a part accepts them. A single non-generic mapped type, so TypeScript
 * computes each tag's entry once and reuses it, including when it resolves a lookup with a still
 * generic tag against every tag at once.
 */
type TagAttributes = {
  [Tag in IntrinsicTag]: Omit<WithBaseUIEvent<JSX.IntrinsicElements[Tag]>, ManagedKey>;
};

/** For a default tag, the attributes it shares with each other tag. Cached per default tag. */
type SharedAttributes<DefaultTag extends IntrinsicTag> = {
  [Tag in IntrinsicTag]: Exclude<
    keyof JSX.IntrinsicElements[DefaultTag] & keyof JSX.IntrinsicElements[Tag],
    ManagedKey
  >;
};

type UnionToIntersection<Union> = (Union extends unknown ? (value: Union) => void : never) extends (
  value: infer Intersection,
) => void
  ? Intersection
  : never;

/**
 * The props of a part rendered as another element with `render="tag"`: the part's own props,
 * with the attributes both elements share re-typed for `Tag`, plus `Tag`'s other attributes.
 * Props the part defines that `Tag` lacks (`disabled` on an anchor, say) keep the part's typing.
 *
 * While `Tag` is still the union of every tag (as when TypeScript builds the contextual type of
 * an overloaded JSX element), the props are just `{ render: Tag }`: re-typing the part's props
 * against every tag at once would cost each JSX usage thousands of type instantiations. Distinct
 * tag literals intersect to `never`, which is how a union is detected.
 */
export type PolymorphicTagProps<
  Props,
  DefaultTag extends IntrinsicTag,
  Tag extends IntrinsicTag,
> = [UnionToIntersection<Tag>] extends [never]
  ? { render: Tag }
  : Omit<Props, 'render' | SharedAttributes<DefaultTag>[Tag]> &
      TagAttributes[Tag] & {
        /**
         * The element to render in place of the default one. Attributes, event handlers and the
         * ref apply to it as they would to the default element.
         */
        render: Tag;
      };
