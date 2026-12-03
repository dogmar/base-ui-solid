import { createRenderEffect, onCleanup, untrack } from 'solid-js';
import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { createOptionalContext, useOptionalContext } from '../../../solid-utils/optionalContext';
import { useBaseUiId } from '../../../internals/useBaseUiId';
import { PopupTreeRegistry } from './PopupTreeRegistry';
import type { PopupNodeType } from './PopupTreeRegistry';

const PopupTreeNodeContext = createOptionalContext<Accessor<string | undefined>>();
/**
 * Provides a popup tree the caller owns, such as a menu that moves between trees.
 */
export const PopupTreeContext = createOptionalContext<PopupTreeRegistry | null>();

/**
 * Returns an accessor for the parent node id for nested floating elements, if available.
 * Resolves `null` for top-level floating elements.
 */
export function usePopupParentNodeId(): Accessor<string | null> {
  const nodeId = useOptionalContext(PopupTreeNodeContext);
  return () => nodeId?.() || null;
}

/**
 * Returns the nearest popup tree, if available.
 */
export const usePopupTree = (): PopupTreeRegistry | null =>
  useOptionalContext(PopupTreeContext) ?? null;

/**
 * Registers a node into the `PopupTree`, returning its id.
 * @see https://floating-ui.com/docs/FloatingTree
 */
export function usePopupNodeId(): Accessor<string | undefined> {
  const id = useBaseUiId();
  useRegisterPopupNode(id);
  return id;
}

/**
 * Registers a node with the given id into the `PopupTree`, under the node this hook renders in.
 */
export function useRegisterPopupNode(id: Accessor<string | undefined>): void {
  const tree = usePopupTree();
  const parentId = usePopupParentNodeId();

  let registered: PopupNodeType | undefined;
  createRenderEffect(
    () => ({ id: id(), parentId: parentId() }),
    (current) => {
      if (registered && registered.id === current.id && registered.parentId === current.parentId) {
        return;
      }
      if (registered) {
        tree?.removeNode(registered);
        registered = undefined;
      }
      if (!current.id) {
        return;
      }
      const node: PopupNodeType = { id: current.id, parentId: current.parentId };
      registered = node;
      tree?.addNode(node);
    },
  );
  void onCleanup(() => {
    if (registered) {
      tree?.removeNode(registered);
      registered = undefined;
    }
  });
}

export interface PopupTreeNodeProps {
  children?: JSX.Element | undefined;
  id: string | undefined;
}

/**
 * Provides parent node context for nested floating elements.
 * @see https://floating-ui.com/docs/FloatingTree
 * @internal
 */
export function PopupTreeNode(props: PopupTreeNodeProps): JSX.Element {
  return <PopupTreeNodeContext value={() => props.id}>{props.children}</PopupTreeNodeContext>;
}

export interface PopupTreeProps {
  children?: JSX.Element | undefined;
}

/**
 * Provides context for nested floating elements when they are not children of
 * each other on the DOM.
 * This is not necessary in all cases, except when there must be explicit communication between parent and child floating elements. It is necessary for:
 * - The `bubbles` option in the `useDismiss()` Hook
 * - Nested virtual list navigation
 * - Nested floating elements that each open on hover
 * - Custom communication between parent and child floating elements
 * @see https://floating-ui.com/docs/FloatingTree
 * @internal
 */
export function PopupTree(props: PopupTreeProps): JSX.Element {
  const tree = untrack(() => new PopupTreeRegistry());
  return <PopupTreeContext value={tree}>{props.children}</PopupTreeContext>;
}
