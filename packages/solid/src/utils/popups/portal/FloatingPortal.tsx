import { children, createEffect, createRenderEffect, createSignal, omit, Show } from 'solid-js';
import type { Accessor } from 'solid-js';
import { isServer, Portal } from '@solidjs/web';
import type { JSX } from '@solidjs/web';
import { isNode } from '@floating-ui/utils/dom';
import { IsolateChildren } from '../../../solid-utils/isolateChildren';
import { addEventListener } from '../../../base-utils/addEventListener';
import { mergeCleanups } from '../../../base-utils/mergeCleanups';
import { EMPTY_OBJECT } from '../../../base-utils/empty';
import { FocusGuard } from '../focus/FocusGuard';
import {
  enableFocusInside,
  disableFocusInside,
  getPreviousTabbable,
  getNextTabbable,
  isOutsideEvent,
} from '../focus/tabbable';
import { createChangeEventDetails } from '../../../internals/createBaseUIEventDetails';
import { REASONS } from '../../../internals/reasons';
import { createAttribute } from '../createAttribute';
import { useRenderElement } from '../../../internals/useRenderElement';
import type { UseRenderElementComponentProps } from '../../../internals/useRenderElement';
import { ownerVisuallyHidden } from '../../../internals/constants';
import { useBaseUiId } from '../../../internals/useBaseUiId';
import { createOptionalContext, useOptionalContext } from '../../../solid-utils/optionalContext';
import { createRef } from '../../../solid-utils/refs';
import type { RefInput, RefObject } from '../../../solid-utils/refs';
import type { BaseUIComponentProps, HTMLProps } from '../../../internals/types';

type FocusManagerState = null | {
  modal: boolean;
  open: boolean;
  onOpenChange(
    open: boolean,
    data?: { reason?: string | undefined; event?: Event | undefined },
  ): void;
  domReference: Element | null;
  closeOnFocusOut: boolean;
};

interface PortalContextValue {
  portalNode: Accessor<HTMLElement | null>;
  setFocusManagerState: (state: FocusManagerState) => void;
  beforeInsideRef: RefObject<HTMLSpanElement>;
  afterInsideRef: RefObject<HTMLSpanElement>;
  beforeOutsideRef: RefObject<HTMLSpanElement>;
  afterOutsideRef: RefObject<HTMLSpanElement>;
}

const PortalContext = createOptionalContext<PortalContextValue>();

export const usePortalContext = (): PortalContextValue | null =>
  useOptionalContext(PortalContext) ?? null;

const attr = createAttribute('portal');

export interface UseFloatingPortalNodeProps {
  ref?: RefInput<HTMLDivElement> | undefined;
  container?:
    HTMLElement | ShadowRoot | null | RefObject<HTMLElement | ShadowRoot | null> | undefined;
  componentProps?: UseRenderElementComponentProps<any> | undefined;
  elementProps?: HTMLProps<HTMLDivElement> | undefined;
}

export interface UseFloatingPortalNodeResult {
  /**
   * The portal element once it has been mounted.
   */
  node: Accessor<HTMLElement | null>;
  /**
   * The `id` attribute of the portal node, read from the rendered DOM node so
   * `aria-owns` never points at an ID absent from the DOM.
   */
  nodeId: Accessor<string | undefined>;
  /**
   * The JSX subtree that renders the portal element into its container. Must
   * be included in the caller's returned JSX.
   */
  subtree: JSX.Element;
}

export function useFloatingPortalNode(
  props: UseFloatingPortalNodeProps = {},
): UseFloatingPortalNodeResult {
  const uniqueId = useBaseUiId();
  const portalContext = usePortalContext();

  const [containerElement, setContainerElement] = createSignal<HTMLElement | ShadowRoot | null>(
    null,
    { ownedWrite: true },
  );
  const [portalNode, setPortalNode] = createSignal<HTMLElement | null>(null, { ownedWrite: true });
  const containerRef = createRef<HTMLElement | ShadowRoot>();

  createRenderEffect(
    () => ({
      containerProp: props.container,
      parentPortalNode: portalContext?.portalNode() ?? null,
    }),
    ({ containerProp, parentPortalNode }) => {
      // React runs this in `useIsoLayoutEffect`, which never runs on the server. Solid render
      // effects do, so skip resolving there: the container stays `null` and the portal renders
      // nothing until the client resolves it.
      if (isServer) {
        return undefined;
      }

      const clear = () => {
        if (containerRef.current) {
          containerRef.current = null;
          setContainerElement(null);
        }
      };

      // Wait for the container to be resolved if explicitly `null`.
      if (containerProp === null) {
        clear();
        return undefined;
      }

      let cancelled = false;
      function resolveContainer() {
        if (cancelled) {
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
          // Don't clear `portalNode` here: the portal element is cached, so moving it into the
          // new container never re-runs its ref, and clearing would never be undone.
          setContainerElement(resolvedContainer as HTMLElement | ShadowRoot);
        }
      }

      if (containerProp && !isNode(containerProp)) {
        // Sibling refs can attach, move, or clear during this flush. Read the final
        // target before paint, once cascading render effects have settled.
        queueMicrotask(resolveContainer);
      } else {
        resolveContainer();
      }

      return () => {
        cancelled = true;
      };
    },
  );

  const portalElement = useRenderElement(
    'div',
    props.componentProps ?? (EMPTY_OBJECT as UseRenderElementComponentProps<any>),
    {
      ref: [props.ref, setPortalNode],
      props: [
        {
          get id() {
            return uniqueId();
          },
          [attr]: '',
        },
        props.elementProps,
      ],
    },
  );

  // This `Portal` injects `portalElement` into the container. Another `Portal`
  // inside `FloatingPortal`/`FloatingPortalLite` then injects the children
  // into `portalElement`.
  const portalSubtree = (
    <Show when={containerElement()}>
      {(container) => <Portal mount={container() as HTMLElement}>{portalElement}</Portal>}
    </Show>
  );

  const node = () => containerElement() && portalNode();
  return {
    node,
    nodeId: () => node()?.id || undefined,
    subtree: portalSubtree,
  };
}

/**
 * Portals the floating element into a given container element — by default,
 * outside of the app root and into the body.
 * This is necessary to ensure the floating element can appear outside any
 * potential parent containers that cause clipping (such as `overflow: hidden`),
 * while retaining its location in the component tree.
 * @see https://floating-ui.com/docs/FloatingPortal
 *
 * Child resolution is isolated so focus-guard updates do not recreate the portal
 * when it is rendered beneath an element-less context provider.
 * @internal
 */
export function FloatingPortal(componentProps: FloatingPortal.Props<any>): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'children',
    'container',
    'portalOwnerRole',
    'ref',
  );

  const {
    node: portalNode,
    nodeId: portalNodeId,
    subtree: portalSubtree,
  } = useFloatingPortalNode({
    get container() {
      return componentProps.container;
    },
    get ref() {
      return componentProps.ref;
    },
    componentProps,
    elementProps: elementProps as HTMLProps<HTMLDivElement>,
  });

  const beforeOutsideRef = createRef<HTMLSpanElement>();
  const afterOutsideRef = createRef<HTMLSpanElement>();
  const beforeInsideRef = createRef<HTMLSpanElement>();
  const afterInsideRef = createRef<HTMLSpanElement>();

  const [focusManagerState, setFocusManagerState] = createSignal<FocusManagerState>(null, {
    ownedWrite: true,
  });
  let focusInsideDisabled = false;

  const shouldRenderGuards = () => {
    const state = focusManagerState();
    return !!state && !state.modal && state.open && !!portalNode();
  };

  // https://codesandbox.io/s/tabbable-portal-f4tng?file=/src/TabbablePortal.tsx
  createEffect(
    () => ({ portalNode: portalNode(), modal: focusManagerState()?.modal }),
    ({ portalNode: node, modal }) => {
      if (!node || modal) {
        return undefined;
      }

      // Make sure elements inside the portal element are tabbable only when the
      // portal has already been focused, either by tabbing into a focus trap
      // element outside or using the mouse.
      function onFocus(event: FocusEvent) {
        if (!node || !isOutsideEvent(event)) {
          return;
        }

        if (event.type === 'focus') {
          // Focus can also arrive without a related target, such as when a popup in a sibling
          // portal returns focus after its focused element was removed.
          if (focusInsideDisabled) {
            enableFocusInside(node);
            focusInsideDisabled = false;
          }
        } else if (event.relatedTarget) {
          disableFocusInside(node);
          focusInsideDisabled = true;
        }
      }

      // Solid's onFocus runs on native focus, before focusin. Restore tab stops during
      // capture so the focus guards can select the next tabbable element.
      return mergeCleanups(
        addEventListener(node, 'focus', onFocus, true),
        addEventListener(node, 'blur', onFocus, true),
      );
    },
  );

  createRenderEffect(
    () => ({ open: focusManagerState()?.open, portalNode: portalNode() }),
    ({ open, portalNode: node }) => {
      if (!node || open !== true || !focusInsideDisabled) {
        return;
      }

      // Restore tabbability before the focus manager's queued focus-on-open step runs.
      enableFocusInside(node);
      focusInsideDisabled = false;
    },
  );

  const portalContextValue: PortalContextValue = {
    beforeOutsideRef,
    afterOutsideRef,
    beforeInsideRef,
    afterInsideRef,
    portalNode,
    setFocusManagerState,
  };

  return (
    <>
      {portalSubtree}
      <PortalContext value={portalContextValue}>
        {/* Keeps each guard and the portal in its own memo. Without it, focusing a
            click-opened filterable submenu's input hangs the page (MenuFilterRoot tests). */}
        <IsolateChildren>
          <Show when={shouldRenderGuards() && portalNode()}>
            {(node) => (
              <FocusGuard
                data-type="outside"
                ref={beforeOutsideRef}
                onFocus={(event: FocusEvent) => {
                  if (isOutsideEvent(event, node())) {
                    beforeInsideRef.current?.focus();
                  } else {
                    const state = focusManagerState();
                    const domReference = state ? state.domReference : null;
                    const prevTabbable = getPreviousTabbable(domReference);
                    prevTabbable?.focus();
                  }
                }}
              />
            )}
          </Show>
          <Show when={shouldRenderGuards() && portalNode()}>
            <span
              role={componentProps.portalOwnerRole}
              aria-owns={portalNodeId()}
              style={ownerVisuallyHidden}
            />
          </Show>
          <Show when={portalNode()}>
            {(node) => {
              // Resolving the children here makes `<Portal>`'s content memo create them, so a part
              // that throws while mounting fails that memo before `<Portal>` inserts its markers.
              // Created lazily inside `<Portal>`'s insertion instead, a throw caught by an
              // `<Errored>` boundary leaves the markers uninserted, and `<Portal>`'s cleanup throws
              // `NotFoundError` on unmount (#19).
              const resolved = children(() => componentProps.children);
              return <Portal mount={node()}>{resolved()}</Portal>;
            }}
          </Show>
          <Show when={shouldRenderGuards() && portalNode()}>
            {(node) => (
              <FocusGuard
                data-type="outside"
                ref={afterOutsideRef}
                onFocus={(event: FocusEvent) => {
                  if (isOutsideEvent(event, node())) {
                    afterInsideRef.current?.focus();
                  } else {
                    const state = focusManagerState();
                    const domReference = state ? state.domReference : null;
                    const nextTabbable = getNextTabbable(domReference);
                    nextTabbable?.focus();

                    if (state?.closeOnFocusOut) {
                      state?.onOpenChange(false, createChangeEventDetails(REASONS.focusOut, event));
                    }
                  }
                }}
              />
            )}
          </Show>
        </IsolateChildren>
      </PortalContext>
    </>
  );
}

export interface FloatingPortalState {}

export namespace FloatingPortal {
  export type State = FloatingPortalState;
  export interface Props<TState> extends BaseUIComponentProps<'div', TState> {
    /**
     * A parent element to render the portal element into.
     */
    container?: UseFloatingPortalNodeProps['container'] | undefined;
    /**
     * @ignore
     * The role for the hidden `aria-owns` owner element.
     */
    portalOwnerRole?: JSX.AriaAttributes['role'] | undefined;
  }
}
