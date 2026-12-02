import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { ToolbarSeparator as Separator } from './separator/ToolbarSeparator';
import { ToolbarRoot as ToolbarRootImpl } from './root/ToolbarRoot';

/**
 * A container for grouping a set of controls, such as buttons, toggle groups, or menus.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function Root(props: Parameters<typeof ToolbarRootImpl>[0]): JSX.Element;
export function Root<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToolbarRootImpl>[0], 'div', Tag>,
): JSX.Element;
export function Root(props: any): JSX.Element {
  return ToolbarRootImpl(props);
}
export declare namespace Root {
  export import ItemMetadata = ToolbarRootImpl.ItemMetadata;
  export import Orientation = ToolbarRootImpl.Orientation;
  export import State = ToolbarRootImpl.State;
  export import Props = ToolbarRootImpl.Props;
}
import { ToolbarGroup as ToolbarGroupImpl } from './group/ToolbarGroup';

/**
 * Groups several toolbar items or toggles.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function Group(props: Parameters<typeof ToolbarGroupImpl>[0]): JSX.Element;
export function Group<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToolbarGroupImpl>[0], 'div', Tag>,
): JSX.Element;
export function Group(props: any): JSX.Element {
  return ToolbarGroupImpl(props);
}
export declare namespace Group {
  export import State = ToolbarGroupImpl.State;
  export import Props = ToolbarGroupImpl.Props;
}
import { ToolbarButton as ToolbarButtonImpl } from './button/ToolbarButton';

/**
 * A button that can be used as-is or as a trigger for other components.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function Button(props: Parameters<typeof ToolbarButtonImpl>[0]): JSX.Element;
export function Button<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToolbarButtonImpl>[0], 'button', Tag>,
): JSX.Element;
export function Button(props: any): JSX.Element {
  return ToolbarButtonImpl(props);
}
export declare namespace Button {
  export import State = ToolbarButtonImpl.State;
  export import Props = ToolbarButtonImpl.Props;
}
import { ToolbarLink as ToolbarLinkImpl } from './link/ToolbarLink';

/**
 * A link component.
 * Renders an `<a>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function Link(props: Parameters<typeof ToolbarLinkImpl>[0]): JSX.Element;
export function Link<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToolbarLinkImpl>[0], 'a', Tag>,
): JSX.Element;
export function Link(props: any): JSX.Element {
  return ToolbarLinkImpl(props);
}
export declare namespace Link {
  export import State = ToolbarLinkImpl.State;
  export import Props = ToolbarLinkImpl.Props;
}
import { ToolbarInput as ToolbarInputImpl } from './input/ToolbarInput';

/**
 * A native input element that integrates with Toolbar keyboard navigation.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function Input(props: Parameters<typeof ToolbarInputImpl>[0]): JSX.Element;
export function Input<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ToolbarInputImpl>[0], 'input', Tag>,
): JSX.Element;
export function Input(props: any): JSX.Element {
  return ToolbarInputImpl(props);
}
export declare namespace Input {
  export import State = ToolbarInputImpl.State;
  export import Props = ToolbarInputImpl.Props;
}

export { type Orientation } from '../internals/types';
