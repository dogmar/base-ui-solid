import { createRenderEffect, createSignal, omit, Show } from 'solid-js';
import { isServer, Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps, HTMLProps } from '../../../internals/types';
import { useRenderElement } from '../../../internals/useRenderElement';
import type { UseRenderElementComponentProps } from '../../../internals/useRenderElement';
import { useBaseUiId } from '../../../internals/useBaseUiId';
import { IsolateChildren } from '../../../solid-utils/isolateChildren';
import { createRef } from '../../../solid-utils/refs';
import type { RefObject } from '../../../solid-utils/refs';
import { usePortalContext } from './FloatingPortal';

type PortalContainer = HTMLElement | ShadowRoot | RefObject<HTMLElement | ShadowRoot | null> | null;

const attr = 'data-base-ui-portal';

function isNode(value: unknown): value is Node {
  return typeof Node === 'function' && value instanceof Node;
}

/**
 * A fork of the committed `FloatingPortalLite` whose portalled children are wrapped in
 * `IsolateChildren`.
 *
 * The portal element itself needs no wrapper: `useRenderElement` returns a memo that creates the
 * element once, so `<Portal>`'s insertion effect re-reads it instead of re-creating it. The
 * children are evaluated lazily inside `IsolateChildren`, so a part rendered outside its required
 * context (e.g. `Tooltip.Popup` without `Tooltip.Positioner`) reports its error through the
 * reactive system instead of throwing out of the caller's `render`.
 *
 * Used by popup components in place of `FloatingPortalLite`.
 * @internal
 */
export function IsolatedFloatingPortalLite(
  componentProps: IsolatedFloatingPortalLite.Props<any>,
): JSX.Element {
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

  const uniqueId = useBaseUiId();
  const portalContext = usePortalContext();

  const [containerElement, setContainerElement] = createSignal<HTMLElement | ShadowRoot | null>(
    null,
    { ownedWrite: true },
  );
  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null, { ownedWrite: true });
  const setPortalNodeRef = (node: HTMLElement | null) => {
    if (node !== null) {
      // The render effect below watching `container` sets `setPortalNode(null)`
      // when the container becomes null, so ignoring null here is safe.
      setPortalNode(node);
    }
  };

  const containerRef = createRef<HTMLElement | ShadowRoot>();

  createRenderEffect(
    () => ({
      containerProp: componentProps.container,
      parentPortalNode: portalContext?.portalNode() ?? null,
    }),
    ({ containerProp, parentPortalNode }) => {
      // React resolves the container in `useIsoLayoutEffect`, which never runs on the server.
      // Solid render effects do, so skip it there and render nothing until the client.
      if (isServer) {
        return;
      }

      const clear = () => {
        if (containerRef.current) {
          containerRef.current = null;
          setPortalNode(null);
          setContainerElement(null);
        }
      };

      // Wait for the container to be resolved if explicitly `null`.
      if (containerProp === null) {
        clear();
        return;
      }

      const resolvedContainer =
        (containerProp && (isNode(containerProp) ? containerProp : containerProp.current)) ??
        parentPortalNode ??
        document.body;

      if (resolvedContainer == null) {
        clear();
        return;
      }

      if (containerRef.current !== resolvedContainer) {
        containerRef.current = resolvedContainer as HTMLElement | ShadowRoot;
        setContainerElement(resolvedContainer as HTMLElement | ShadowRoot);
      }
    },
  );

  const portalElement = useRenderElement(
    'div',
    componentProps as UseRenderElementComponentProps<any>,
    {
      ref: [componentProps.ref, setPortalNodeRef],
      props: [
        {
          get id() {
            return uniqueId();
          },
          [attr]: '',
        },
        elementProps as HTMLProps<HTMLDivElement>,
      ],
    },
  );

  return (
    <>
      <Show when={containerElement()}>
        {(container) => <Portal mount={container() as HTMLElement}>{portalElement}</Portal>}
      </Show>
      <Show when={portalNode()}>
        {(node) => (
          <Portal mount={node()}>
            <IsolateChildren>{componentProps.children}</IsolateChildren>
          </Portal>
        )}
      </Show>
    </>
  );
}

export interface IsolatedFloatingPortalLiteState {}

export interface IsolatedFloatingPortalLiteProps<TState> extends BaseUIComponentProps<
  'div',
  TState
> {
  container?: PortalContainer | undefined;
}

export namespace IsolatedFloatingPortalLite {
  export type State = IsolatedFloatingPortalLiteState;
  export type Props<TState> = IsolatedFloatingPortalLiteProps<TState>;
}
