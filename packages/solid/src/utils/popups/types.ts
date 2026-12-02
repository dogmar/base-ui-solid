import type { Accessor } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type {
  Middleware,
  MiddlewareData,
  Placement,
  Platform,
  Strategy,
  VirtualElement,
} from '@floating-ui/dom';
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import type { FloatingUIOpenChangeDetails, HTMLProps } from '../../internals/types';
import type { RefObject } from '../../solid-utils/refs';

import type { PopupTreeRegistry } from './tree/PopupTreeRegistry';
import type { EventEmitter } from './createEventEmitter';
import type { TransitionStatus } from '../../internals/useTransitionStatus';
import type { PopupTriggerMap } from './popupTriggerMap';

type Prettify<T> = {
  [K in keyof T]: T[K];
} & {};

export type Delay = number | Partial<{ open: number; close: number }>;

export type NarrowedElement<T> = T extends Element ? T : Element;

export interface ExtendedRefs {
  reference: RefObject<ReferenceType>;
  floating: RefObject<HTMLElement>;
  domReference: RefObject<NarrowedElement<ReferenceType>>;
  setReference(node: ReferenceType | null): void;
  setFloating(node: HTMLElement | null): void;
  setPositionReference(node: ReferenceType | null): void;
}

export interface ExtendedElements {
  reference: Accessor<ReferenceType | null>;
  floating: Accessor<HTMLElement | null>;
  domReference: Accessor<NarrowedElement<ReferenceType> | null>;
}

/**
 * The events of one popup's interaction hooks.
 */
export interface PopupEventMap {
  /**
   * An accepted open change, emitted by `dispatchOpenChange`.
   */
  openChange: FloatingUIOpenChangeDetails;
  /**
   * A close request dropped because the popup was already closed, emitted by the popup store so a
   * pending hover open is cancelled.
   */
  droppedClose: undefined;
}

export type PopupEvents = EventEmitter<PopupEventMap>;

/**
 * What `useFloating()` publishes about a positioned popup for the interaction hooks: its placement
 * and elements. Written in a render effect after every change.
 */
export interface FloatingPositioningData {
  placement: Accessor<Placement>;
  elements: ExtendedElements;
  refs: { floating: RefObject<HTMLElement> };
}

/**
 * Reads the interaction state of a popup by key, without subscribing.
 */
export interface PopupInteractionReader {
  (key: 'open'): boolean;
  (key: 'transitionStatus'): TransitionStatus | undefined;
  /**
   * The active trigger's element. Popup stores keep it after the popup unmounts;
   * `FloatingRootStore` clears it while the popup isn't mounted.
   */
  (key: 'anchorElement'): Element | null;
  /**
   * The anchor the interaction hooks see: the anchor override, such as the cursor position from
   * `useClientPoint`, or else the owner's anchor (usually the active trigger). A Positioner's
   * `anchor` prop isn't included; positioning applies it on its own.
   */
  (key: 'anchor'): ReferenceType | null;
  /**
   * The popup's positioner element, or the popup itself when it has no positioner.
   */
  (key: 'positionerElement'): HTMLElement | null;
  /**
   * The popup's id unless its element sets one.
   */
  (key: 'defaultPopupId'): string | undefined;
  /**
   * The popup tree the popup belongs to or reads, if any.
   */
  (key: 'popupTree'): PopupTreeRegistry | null;
  /**
   * The id of the popup's own node in its popup tree. Only tree members have one.
   */
  (key: 'popupNodeId'): string | undefined;
  /**
   * The id of the node the popup is nested in, if any.
   */
  (key: 'popupParentNodeId'): string | null;
}

/**
 * Reads the interaction state of a popup by key as a subscribed accessor.
 * Solid equivalent of the reactive half of React's `PopupInteractionReader`.
 */
export interface PopupInteractionReactiveReader {
  (key: 'open'): Accessor<boolean>;
  (key: 'transitionStatus'): Accessor<TransitionStatus | undefined>;
  (key: 'anchorElement'): Accessor<Element | null>;
  (key: 'anchor'): Accessor<ReferenceType | null>;
  (key: 'positionerElement'): Accessor<HTMLElement | null>;
  /**
   * The registered popup element, when the store tracks it. `FloatingRootStore` doesn't, and
   * returns `null`.
   */
  (key: 'popupElement'): Accessor<HTMLElement | null>;
  (key: 'defaultPopupId'): Accessor<string | undefined>;
  (key: 'popupTree'): Accessor<PopupTreeRegistry | null>;
  (key: 'popupNodeId'): Accessor<string | undefined>;
  (key: 'popupParentNodeId'): Accessor<string | null>;
}

/**
 * Non-reactive values shared by the interaction hooks of one popup.
 * The inert stores that detached triggers use before a Root attaches freeze their context, so
 * code that can run against them only reads these fields.
 */
export interface PopupInteractionContext {
  readonly events: PopupEvents;
  readonly triggerElements: PopupTriggerMap;
  /**
   * The event that opened the popup. Written by `dispatchOpenChange`; NavigationMenu clears it.
   */
  openEvent?: Event | undefined;
  /**
   * The popup's positioning. Written by `useFloating()`.
   */
  positioning?: FloatingPositioningData | undefined;
  /**
   * The popup's list navigation orientation, which nested lists read from their parent. Written by
   * `useListNavigation`.
   */
  orientation?: 'vertical' | 'horizontal' | 'both' | undefined;
  /**
   * Whether the current event passed through the popup's own tree, such as from a portaled
   * child, so native listeners that see it as outside ignore it. Set by `useDismiss` and the focus
   * manager, and cleared on the next tick.
   */
  insideReactTree?: boolean | undefined;
  /**
   * Whether an Escape key press bubbles to the parent popup. Written by `useDismiss` and never
   * cleared.
   */
  escapeKeyBubbles?: boolean | undefined;
  /**
   * Whether an outside press bubbles to the parent popup. Written by `useDismiss` and never
   * cleared.
   */
  outsidePressBubbles?: boolean | undefined;
}

/**
 * The store that interaction hooks, the focus manager and positioning read and write.
 * Popup stores implement it directly. Navigation Menu and Toast, which keep their open state
 * outside a store, use `FloatingRootStore`.
 */
export interface PopupInteractionStore {
  select: PopupInteractionReader;
  useState: PopupInteractionReactiveReader;
  set(key: 'anchorOverride', value: ReferenceType | null): void;
  set(key: 'anchorElement', value: Element | null): void;
  setOpen(open: boolean, eventDetails: BaseUIChangeEventDetails<string>): void;
  readonly context: PopupInteractionContext;
}

/**
 * The store anchor positioning reads and clears. Popup stores and `FloatingRootStore` implement it;
 * the narrower handle stores that triggers use don't need to.
 */
export interface PositioningInteractionStore extends PopupInteractionStore {
  /**
   * Forgets the elements positioning reads while the popup isn't mounted, so positioning doesn't
   * run for a `keepMounted` popup that is closed.
   */
  clearPositioning(): void;
}

export type PopupPositioningContext = Omit<UsePositionFloatingReturn, 'refs' | 'elements'> & {
  open: Accessor<boolean>;
  defaultPopupId: Accessor<string | undefined>;
  refs: ExtendedRefs;
  elements: ExtendedElements;
  rootStore: PopupInteractionStore;
};

export interface ElementProps {
  reference?: HTMLProps | undefined;
  floating?: HTMLProps | undefined;
  item?: HTMLProps | undefined;
  trigger?: HTMLProps | undefined;
}

export type ReferenceType = Element | VirtualElement;

export type UseFloatingData = Prettify<UseFloatingReturn>;

export type UseFloatingReturn = Prettify<
  UsePositionFloatingReturn & {
    /**
     * `PopupPositioningContext`
     */
    context: Prettify<PopupPositioningContext>;
    /**
     * Object containing the reference and floating refs and reactive setters.
     */
    refs: ExtendedRefs;
    elements: ExtendedElements;
  }
>;

/**
 * Options accepted by the position engine (`useFloating`'s positioning layer).
 * Solid equivalent of `UseFloatingOptions` from `@floating-ui/react-dom`; the
 * options object should be reactive (use getters for reactive values).
 */
export interface UsePositionOptions {
  /**
   * Where to place the floating element relative to the reference element.
   * @default 'bottom'
   */
  placement?: Placement | undefined;
  /**
   * The strategy to use when positioning the floating element.
   * @default 'absolute'
   */
  strategy?: Strategy | undefined;
  /**
   * Array of middleware objects to modify the positioning or provide data for
   * rendering.
   */
  middleware?: Array<Middleware | null | undefined | false> | undefined;
  /**
   * Custom or extended platform object.
   */
  platform?: Platform | undefined;
  /**
   * Whether to use `transform` for positioning instead of `top` and `left`
   * (layout) in the `floatingStyles` object.
   * @default true
   */
  transform?: boolean | undefined;
  /**
   * Callback to handle mounting/unmounting of the elements.
   * @default undefined
   */
  whileElementsMounted?:
    | ((reference: ReferenceType, floating: HTMLElement, update: () => void) => () => void)
    | undefined;
  /**
   * Whether the floating element is open, so `isPositioned` resets while closed.
   */
  open?: boolean | undefined;
}

export interface UsePositionRefs {
  reference: RefObject<ReferenceType>;
  floating: RefObject<HTMLElement>;
  setReference(node: ReferenceType | null): void;
  setFloating(node: HTMLElement | null): void;
}

export interface UsePositionElements {
  reference: Accessor<ReferenceType | null>;
  floating: Accessor<HTMLElement | null>;
}

/**
 * Return value of the position engine. Solid equivalent of
 * `UseFloatingReturn` from `@floating-ui/react-dom`; reactive values are
 * accessors.
 */
export interface UsePositionFloatingReturn {
  x: Accessor<number>;
  y: Accessor<number>;
  placement: Accessor<Placement>;
  strategy: Accessor<Strategy>;
  middlewareData: Accessor<MiddlewareData>;
  /**
   * Whether the floating element has been positioned yet when used inside an
   * effect (not during render).
   */
  isPositioned: Accessor<boolean>;
  /**
   * Update the position of the floating element manually.
   */
  update: () => void;
  /**
   * Pre-computed positioning styles to apply to the floating element.
   */
  floatingStyles: Accessor<JSX.CSSProperties>;
  refs: UsePositionRefs;
  elements: UsePositionElements;
}

export interface UseFloatingOptions extends UsePositionOptions {
  rootStore?: PopupInteractionStore | undefined;
  /**
   * An event callback that is invoked when the floating element is opened or
   * closed.
   */
  onOpenChange?(open: boolean, eventDetails: BaseUIChangeEventDetails<string>): void;
}
