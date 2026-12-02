import type { JSX } from '@solidjs/web';
import type { WithBaseUIEvent } from './types';

export type IntrinsicTag = keyof JSX.IntrinsicElements;

/** Keys Base UI types itself (state-aware `class`/`style`, any-shaped `ref`) or a part may redefine. */
type ManagedKey = 'class' | 'style' | 'ref' | 'color' | 'children';

/** Attributes both tags define: the part's typing for them is replaced by `Tag`'s. */
type SharedAttribute<DefaultTag extends IntrinsicTag, Tag extends IntrinsicTag> = Exclude<
  keyof JSX.IntrinsicElements[DefaultTag] & keyof JSX.IntrinsicElements[Tag],
  ManagedKey
>;

/**
 * The props of a part rendered as another element with `render="tag"`: the part's own props,
 * with the attributes both elements share re-typed for `Tag`, plus `Tag`'s other attributes.
 * Props the part defines that `Tag` lacks (`disabled` on an anchor, say) keep the part's typing.
 */
export type PolymorphicTagProps<
  Props,
  DefaultTag extends IntrinsicTag,
  Tag extends IntrinsicTag,
> = Omit<Props, 'render' | SharedAttribute<DefaultTag, Tag>> &
  Omit<WithBaseUIEvent<JSX.IntrinsicElements[Tag]>, ManagedKey> & {
    /**
     * The element to render in place of the default one. Attributes, event handlers and the ref
     * apply to it as they would to the default element.
     */
    render: Tag;
  };
