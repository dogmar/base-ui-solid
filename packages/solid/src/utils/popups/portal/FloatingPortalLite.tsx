import { children, omit, Show } from 'solid-js';
import { Portal, type JSX } from '@solidjs/web';
import { type BaseUIComponentProps, type HTMLProps } from '../../../internals/types';
import type { RefObject } from '../../../solid-utils/refs';
import { useFloatingPortalNode } from './FloatingPortal';

type PortalContainer = HTMLElement | ShadowRoot | RefObject<HTMLElement | ShadowRoot | null> | null;

/**
 * `FloatingPortal` includes tabbable logic handling for focus management.
 * For components that don't need tabbable logic, use `FloatingPortalLite`.
 * @internal
 */
export function FloatingPortalLite(componentProps: FloatingPortalLite.Props<any>): JSX.Element {
  const elementProps = omit(
    componentProps,
    'children',
    'container',
    'className',
    'class',
    'render',
    'style',
    'ref',
  );

  const { node: portalNode, subtree: portalSubtree } = useFloatingPortalNode({
    get container() {
      return componentProps.container;
    },
    get ref() {
      return componentProps.ref;
    },
    componentProps,
    elementProps: elementProps as HTMLProps<HTMLDivElement>,
  });

  return (
    <>
      {portalSubtree}
      <Show when={portalNode()}>
        {(node) => {
          // Read through `children()` so the first evaluation happens inside `Portal`'s content
          // memo, a compute phase. If a child throws there (a part outside its required context),
          // `Portal` never inserts anything; read lazily by `Portal`'s insert instead, the error
          // would leave `Portal` with a cleanup that removes nodes it never inserted.
          // Solid bug; the upstream canary in `FloatingPortal.test.tsx` fails once it is fixed.
          const portalChildren = children(() => componentProps.children);
          return <Portal mount={node()}>{portalChildren()}</Portal>;
        }}
      </Show>
    </>
  );
}

export interface FloatingPortalLiteState {}

export interface FloatingPortalLiteProps<TState> extends BaseUIComponentProps<'div', TState> {
  container?: PortalContainer | undefined;
}

export namespace FloatingPortalLite {
  export type State = FloatingPortalLiteState;
  export type Props<TState> = FloatingPortalLiteProps<TState>;
}
