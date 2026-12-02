import { createRenderEffect, createSignal, omit, Show, untrack } from 'solid-js';
import { Portal, type JSX } from '@solidjs/web';
import { EMPTY_OBJECT } from '../../base-utils/empty';
import { FloatingNode } from '../../floating-ui-react';
import { contains, getTarget } from '../../floating-ui-react/utils';
import type { BaseUIComponentProps, HTMLProps } from '../../internals/types';
import {
  useNavigationMenuRootContext,
  useNavigationMenuTreeContext,
} from '../root/NavigationMenuRootContext';
import { useNavigationMenuItemContext } from '../item/NavigationMenuItemContext';
import { useTransitionStatus, type TransitionStatus } from '../../internals/useTransitionStatus';
import { useOpenChangeComplete } from '../../internals/useOpenChangeComplete';
import { transitionStatusMapping } from '../../internals/stateAttributesMapping';
import type { StateAttributesMapping } from '../../internals/getStateAttributesProps';
import { CompositeRoot } from '../../internals/composite/root/CompositeRoot';
import { popupStateMapping } from '../../utils/popups/popupStateMapping';
import { createRef, applyRef } from '../../solid-utils/refs';
import * as NavigationMenuContentDataAttributes from './NavigationMenuContentDataAttributes';

const stateAttributesMapping: StateAttributesMapping<NavigationMenuContentState> = {
  ...popupStateMapping,
  ...transitionStatusMapping,
  activationDirection(value) {
    if (!value) {
      return null;
    }
    return {
      [NavigationMenuContentDataAttributes.activationDirection]: value,
    };
  },
};

/**
 * A container for the content of the navigation menu item that is moved into the popup
 * when the item is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuContent(componentProps: NavigationMenuContent.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'keepMounted',
    'ref',
  );

  const keepMounted = () => componentProps.keepMounted ?? false;

  const {
    mounted: popupMounted,
    viewportElement,
    value,
    activationDirection,
    currentContentRef,
    viewportTargetElement,
  } = useNavigationMenuRootContext();
  const { value: itemValue } = useNavigationMenuItemContext();
  const nodeId = useNavigationMenuTreeContext();

  const open = () => popupMounted() && value() === itemValue();

  const ref = createRef<HTMLDivElement>();

  const [hasMountedInPortal, setHasMountedInPortal] = createSignal(false, { ownedWrite: true });
  const [focusInside, setFocusInside] = createSignal(false, { ownedWrite: true });

  const { mounted, setMounted, transitionStatus } = useTransitionStatus(open);

  // If the popup unmounts before the content's exit animation completes, reset the internal
  // mounted state so the next open can re-enter via `transitionStatus="starting"`.
  createRenderEffect(
    () => ({ mounted: mounted(), popupMounted: popupMounted() }),
    (current) => {
      if (current.mounted && !current.popupMounted) {
        setMounted(false);
      }
    },
  );

  useOpenChangeComplete({
    ref,
    get open() {
      return open();
    },
    onComplete() {
      if (!untrack(open)) {
        setMounted(false);
      }
    },
  });

  // When a content re-enters while still mounted (e.g. switching top-level triggers
  // back before the exit animation completes), the DOM element hasn't changed so the
  // callback ref won't fire again. Ensure the shared ref is updated so the
  // MutationObserver in the trigger watches the correct content element.
  createRenderEffect(
    () => open(),
    (isOpen) => {
      if (isOpen && ref.current) {
        currentContentRef.current = ref.current;
      }
    },
  );

  const state: NavigationMenuContentState = {
    get open() {
      return open();
    },
    get transitionStatus() {
      return transitionStatus();
    },
    get activationDirection() {
      return activationDirection();
    },
  };

  const handleCurrentContentRef = (node: HTMLElement | null) => {
    // Inactive `keepMounted` content also mounts in the viewport; only the
    // active content can own the shared sizing observer target.
    if (node && untrack(open)) {
      currentContentRef.current = node as HTMLDivElement;
    }
  };

  const defaultProps: HTMLProps<HTMLDivElement> = {
    get style(): JSX.CSSProperties | undefined {
      return !open() && mounted() ? { position: 'absolute', top: '0', left: '0' } : undefined;
    },
    get inert() {
      return !open() && mounted() ? !focusInside() : undefined;
    },
    onFocusIn(event: FocusEvent) {
      const target = getTarget(event) as Element | null;
      if (target?.hasAttribute('data-base-ui-focus-guard')) {
        return;
      }
      setFocusInside(true);
    },
    onFocusOut(event: FocusEvent) {
      if (!contains(event.currentTarget as HTMLElement, event.relatedTarget as Element | null)) {
        setFocusInside(false);
      }
    },
  };

  const portalContainer = () => viewportTargetElement() || viewportElement();
  const hidden = () => keepMounted() && !mounted();
  const shouldRenderInline = () => keepMounted() && !portalContainer() && !hasMountedInPortal();

  createRenderEffect(
    () => ({ keepMounted: keepMounted(), portalContainer: portalContainer() }),
    (current) => {
      if (current.keepMounted && current.portalContainer && !untrack(hasMountedInPortal)) {
        setHasMountedInPortal(true);
      }
    },
  );

  return (
    <>
      <Show when={shouldRenderInline()}>
        <CompositeRoot
          render={componentProps.render}
          className={componentProps.className}
          class={componentProps.class}
          style={componentProps.style}
          state={state}
          refs={[(el: HTMLElement | null) => applyRef(componentProps.ref, el)]}
          props={[defaultProps, { hidden: true }, elementProps]}
          stateAttributesMapping={stateAttributesMapping}
        />
      </Show>
      <Show
        when={portalContainer() && (mounted() || keepMounted()) ? portalContainer() : null}
        keyed
      >
        {(container) => (
          <Portal mount={container as HTMLElement}>
            <FloatingNode id={nodeId}>
              <CompositeRoot
                render={componentProps.render}
                className={componentProps.className}
                class={componentProps.class}
                style={componentProps.style}
                state={state}
                refs={[
                  (el: HTMLElement | null) => applyRef(componentProps.ref, el),
                  ref,
                  handleCurrentContentRef,
                ]}
                props={[
                  defaultProps,
                  {
                    get hidden() {
                      return hidden() ? true : undefined;
                    },
                  },
                  elementProps,
                ]}
                stateAttributesMapping={stateAttributesMapping}
              />
            </FloatingNode>
          </Portal>
        )}
      </Show>
    </>
  );
}

export interface NavigationMenuContentState {
  /**
   * If `true`, the component is open.
   */
  open: boolean;
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus;
  /**
   * The direction of the activation.
   */
  activationDirection: 'left' | 'right' | 'up' | 'down' | null;
}

export interface NavigationMenuContentProps extends BaseUIComponentProps<
  'div',
  NavigationMenuContentState
> {
  /**
   * Whether to keep the content mounted in the DOM while the popup is closed.
   * Ensures the content is present during server-side rendering for web crawlers.
   * @default false
   */
  keepMounted?: boolean | undefined;
}

export namespace NavigationMenuContent {
  export type State = NavigationMenuContentState;
  export type Props = NavigationMenuContentProps;
}
