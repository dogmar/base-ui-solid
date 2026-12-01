import { createRenderEffect, omit, onCleanup, Show, untrack } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { BaseUIComponentProps } from '../../internals/types';
import { useRenderElement } from '../../internals/useRenderElement';
import { useNavigationMenuRootContext } from '../root/NavigationMenuRootContext';
import { FocusGuard } from '../../utils/FocusGuard';
import {
  getNextTabbable,
  getPreviousTabbable,
  isOutsideEvent,
  contains,
} from '../../floating-ui-react/utils';
import { useNavigationMenuPositionerContext } from '../positioner/NavigationMenuPositionerContext';
import { useBaseUiId } from '../../internals/useBaseUiId';
import { useFloatingRootContextState } from '../utils/useNavigationMenuAnchorPositioning';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

function Guards(props: { children: JSX.Element }): JSX.Element {
  const {
    beforeInsideRef,
    beforeOutsideRef,
    afterInsideRef,
    afterOutsideRef,
    positionerElement,
    viewportElement,
    floatingRootContext,
  } = useNavigationMenuRootContext();
  const hasPositioner = Boolean(useNavigationMenuPositionerContext(true));

  const referenceElement = () => positionerElement() || viewportElement();
  const showGuards = () => Boolean(floatingRootContext()) || hasPositioner;

  // Read the children once; toggling the guards must not re-create them.
  const children = untrack(() => props.children);

  return (
    <>
      <Show when={showGuards()}>
        <FocusGuard
          ref={beforeInsideRef}
          onFocus={(event: FocusEvent) => {
            const reference = untrack(referenceElement);
            if (reference && isOutsideEvent(event, reference)) {
              getNextTabbable(reference)?.focus();
            } else {
              beforeOutsideRef.current?.focus();
            }
          }}
        />
      </Show>
      {children}
      <Show when={showGuards()}>
        <FocusGuard
          ref={afterInsideRef}
          onFocus={(event: FocusEvent) => {
            const reference = untrack(referenceElement);
            if (reference && isOutsideEvent(event, reference)) {
              getPreviousTabbable(reference)?.focus();
            } else {
              afterOutsideRef.current?.focus();
            }
          }}
        />
      </Show>
    </>
  );
}

/**
 * The clipping viewport of the navigation menu's current content.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Navigation Menu](https://base-ui.com/react/components/navigation-menu)
 */
export function NavigationMenuViewport(componentProps: NavigationMenuViewport.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'children',
    'id',
    'ref',
  );

  const id = useBaseUiId(() => componentProps.id as string | undefined);

  const {
    setViewportElement,
    setViewportTargetElement,
    floatingRootContext,
    prevTriggerElementRef,
    viewportInert,
    setViewportInert,
  } = useNavigationMenuRootContext();

  const positioning = useNavigationMenuPositionerContext(true);
  const hasPositioner = Boolean(positioning);
  const domReference = useFloatingRootContextState(floatingRootContext, 'domReferenceElement');

  createRenderEffect(
    () => domReference(),
    (element) => {
      if (element) {
        prevTriggerElementRef.current = element;
      }
    },
  );

  onCleanup(() => {
    setViewportTargetElement(null);
  });

  // `hasPositioner` never changes for the lifetime of the component, so the
  // children structure is built once.
  const innerChildren: JSX.Element = hasPositioner
    ? untrack(() => componentProps.children)
    : ((
        <Guards>
          <div
            ref={(el: HTMLDivElement | null) => {
              setViewportTargetElement(el);
            }}
          >
            {untrack(() => componentProps.children)}
          </div>
        </Guards>
      ) as JSX.Element);

  const element = useRenderElement('div', componentProps, {
    ref: [componentProps.ref, setViewportElement],
    props: [
      {
        get id() {
          return id();
        },
        onFocusOut(event: FocusEvent) {
          const relatedTarget = event.relatedTarget as Element | null;
          const currentTarget = event.currentTarget as Element;

          // If focus is leaving the viewport and not going to the trigger, make it inert
          // to prevent a focus loop.
          if (
            relatedTarget &&
            !contains(currentTarget as HTMLElement, relatedTarget) &&
            relatedTarget !== untrack(domReference)
          ) {
            setViewportInert(true);
          }
        },
        get inert() {
          return !hasPositioner && viewportInert() ? true : undefined;
        },
        children: innerChildren,
      },
      elementProps,
    ],
  });

  if (hasPositioner) {
    return (
      <Guards>
        <IsolateChildren>{element}</IsolateChildren>
      </Guards>
    );
  }

  return <IsolateChildren>{element}</IsolateChildren>;
}

export interface NavigationMenuViewportState {}

export interface NavigationMenuViewportProps extends BaseUIComponentProps<
  'div',
  NavigationMenuViewportState
> {}

export namespace NavigationMenuViewport {
  export type State = NavigationMenuViewportState;
  export type Props = NavigationMenuViewportProps;
}
