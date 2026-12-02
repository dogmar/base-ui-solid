import type { Accessor, Context } from 'solid-js';
import type { FloatingRootStore } from '../../utils/popups/floating-root/FloatingRootStore';
import type { TransitionStatus } from '../../internals/useTransitionStatus';
import type { RefObject } from '../../solid-utils/refs';
import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import type { NavigationMenuRoot } from './NavigationMenuRoot';

export type NavigationMenuPopupAutoSizeResetState = {
  abortController: AbortController | null;
  owner: any;
};

export interface NavigationMenuRootContext<Value = any> {
  open: Accessor<boolean>;
  value: Accessor<NavigationMenuRoot.Value<Value>>;
  setValue: (
    value: NavigationMenuRoot.Value<Value>,
    eventDetails: Omit<NavigationMenuRoot.ChangeEventDetails, 'preventUnmountOnClose'>,
  ) => void;
  transitionStatus: Accessor<TransitionStatus>;
  mounted: Accessor<boolean>;
  popupElement: Accessor<HTMLElement | null>;
  setPopupElement: (element: HTMLElement | null) => void;
  positionerElement: Accessor<HTMLElement | null>;
  setPositionerElement: (element: HTMLElement | null) => void;
  viewportElement: Accessor<HTMLElement | null>;
  setViewportElement: (element: HTMLElement | null) => void;
  viewportTargetElement: Accessor<HTMLElement | null>;
  setViewportTargetElement: (element: HTMLElement | null) => void;
  activationDirection: Accessor<'left' | 'right' | 'up' | 'down' | null>;
  setActivationDirection: (direction: 'left' | 'right' | 'up' | 'down' | null) => void;
  floatingRootStore: Accessor<FloatingRootStore | undefined>;
  setFloatingRootStore: (store: FloatingRootStore | undefined) => void;
  currentContentRef: RefObject<HTMLDivElement>;
  nested: boolean;
  rootRef: RefObject<HTMLDivElement>;
  beforeInsideRef: RefObject<HTMLSpanElement>;
  afterInsideRef: RefObject<HTMLSpanElement>;
  beforeOutsideRef: RefObject<HTMLSpanElement>;
  afterOutsideRef: RefObject<HTMLSpanElement>;
  prevTriggerElementRef: { current: Element | null | undefined };
  popupAutoSizeResetRef: { current: NavigationMenuPopupAutoSizeResetState };
  delay: Accessor<number>;
  closeDelay: Accessor<number>;
  orientation: Accessor<'horizontal' | 'vertical'>;
  viewportInert: Accessor<boolean>;
  setViewportInert: (inert: boolean) => void;
}

export const NavigationMenuRootContext = createOptionalContext<NavigationMenuRootContext<any>>();

function useNavigationMenuRootContext<Value = any>(
  optional?: false,
): NavigationMenuRootContext<Value>;
function useNavigationMenuRootContext<Value = any>(
  optional: true,
): NavigationMenuRootContext<Value> | undefined;
function useNavigationMenuRootContext<Value = any>(optional?: boolean) {
  const context = useOptionalContext(
    NavigationMenuRootContext as Context<NavigationMenuRootContext<Value> | undefined>,
  );
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: NavigationMenuRootContext is missing. Navigation Menu parts must be placed within <NavigationMenu.Root>.',
    );
  }
  return context;
}

export const NavigationMenuTreeContext = createOptionalContext<string | undefined>();

function useNavigationMenuTreeContext() {
  return useOptionalContext(NavigationMenuTreeContext);
}

export { useNavigationMenuRootContext, useNavigationMenuTreeContext };
