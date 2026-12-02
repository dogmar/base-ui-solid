import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';
import { ContextMenuTrigger as ContextMenuTriggerImpl } from './trigger/ContextMenuTrigger';
import { ContextMenuPositioner as ContextMenuPositionerImpl } from './positioner/ContextMenuPositioner';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

export { ContextMenuRoot as Root } from './root/ContextMenuRoot';

/**
 * An area that opens the menu on right click or long press.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function Trigger(props: Parameters<typeof ContextMenuTriggerImpl>[0]): JSX.Element;
export function Trigger<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ContextMenuTriggerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Trigger(props: any): JSX.Element {
  return ContextMenuTriggerImpl(props);
}
export declare namespace Trigger {
  export import State = ContextMenuTriggerImpl.State;
  export import Props = ContextMenuTriggerImpl.Props;
}

export { Backdrop } from '../menu/index.parts';
export { Portal } from '../menu/index.parts';

/**
 * Positions the context menu popup against the pointer or a custom anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Context Menu](https://base-ui.com/react/components/context-menu)
 */
export function Positioner(props: Parameters<typeof ContextMenuPositionerImpl>[0]): JSX.Element;
export function Positioner<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof ContextMenuPositionerImpl>[0], 'div', Tag>,
): JSX.Element;
export function Positioner(props: any): JSX.Element {
  return ContextMenuPositionerImpl(props);
}
export declare namespace Positioner {
  export import Props = ContextMenuPositionerImpl.Props;
  export import State = ContextMenuPositionerImpl.State;
}
export { Popup } from '../menu/index.parts';
export { Arrow } from '../menu/index.parts';
export { Group } from '../menu/index.parts';
export { GroupLabel } from '../menu/index.parts';
export { Item } from '../menu/index.parts';
export { CheckboxItem } from '../menu/index.parts';
export { CheckboxItemIndicator } from '../menu/index.parts';
export { LinkItem } from '../menu/index.parts';
export { RadioGroup } from '../menu/index.parts';
export { RadioItem } from '../menu/index.parts';
export { RadioItemIndicator } from '../menu/index.parts';
export { SubmenuRoot } from '../menu/index.parts';
export { SubmenuTrigger } from '../menu/index.parts';

export { Separator } from '../separator';
