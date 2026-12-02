import type { JSX } from '@solidjs/web';
import type { IntrinsicTag, PolymorphicTagProps } from '../internals/polymorphic';

// Each part is re-exported through an overloaded wrapper so `render="tag"` re-types its
// attributes for that tag (see `internals/polymorphic.ts`).

import { Menubar as MenubarImpl } from './Menubar';

/**
 * The container for menus.
 *
 * Documentation: [Base UI Menubar](https://base-ui.com/react/components/menubar)
 */
export function Menubar(props: Parameters<typeof MenubarImpl>[0]): JSX.Element;
export function Menubar<Tag extends IntrinsicTag>(
  props: PolymorphicTagProps<Parameters<typeof MenubarImpl>[0], 'div', Tag>,
): JSX.Element;
export function Menubar(props: any): JSX.Element {
  return MenubarImpl(props);
}
export declare namespace Menubar {
  export import State = MenubarImpl.State;
  export import Props = MenubarImpl.Props;
}

export type * from './Menubar';

export * as MenubarDataAttributes from './MenubarDataAttributes';
