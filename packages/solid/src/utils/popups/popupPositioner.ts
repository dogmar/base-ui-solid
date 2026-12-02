import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useAnchorPositioning } from '../../internals/useAnchorPositioning';
import { POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import type {
  Align,
  Side,
  UseAnchorPositioningParameters,
  UseAnchorPositioningReturnValue,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import type { Store } from '../../solid-utils/store';
import type { Accessor } from 'solid-js';
import type { AdaptiveOriginMiddleware } from './positioning/adaptiveOriginConstants';
import { usePositioner } from './positioning/usePositioner';
import type { PositioningInteractionStore } from './types';
import type { PopupStoreContext, PopupStoreSelectors, PopupStoreState } from './store';

/**
 * The state every popup Positioner shares.
 */
export interface PopupPositionerState {
  open: boolean;
  side: Side;
  align: Align;
  anchorHidden: boolean;
  instant: string | undefined;
}

type PopupPositionerStoreState = PopupStoreState<unknown> & {
  instantType: string | undefined;
  adaptiveOrigin: AdaptiveOriginMiddleware | undefined;
};

type PopupPositionerStore = Store<
  Readonly<PopupPositionerStoreState>,
  PopupStoreContext<never>,
  PopupStoreSelectors & {
    instantType: (state: PopupPositionerStoreState) => string | undefined;
    adaptiveOrigin: (state: PopupPositionerStoreState) => AdaptiveOriginMiddleware | undefined;
  }
> &
  PositioningInteractionStore;

export interface UsePopupPositionerOptions<State extends PopupPositionerState> {
  /**
   * Whether the popup stays mounted while closed. Reactive; use a getter.
   */
  keepMounted: boolean;
  /**
   * Positioning parameters that replace the props, such as values derived from the popup's parent.
   * Reactive object (use getters for reactive values).
   */
  positioning?:
    | Partial<
        Omit<
          UseAnchorPositioningParameters,
          'interactionStore' | 'mounted' | 'keepMounted' | 'adaptiveOrigin'
        >
      >
    | undefined;
  /**
   * State that the part adds to or changes in the shared state (use getters for reactive fields).
   */
  state?: (Omit<State, keyof PopupPositionerState> & Partial<PopupPositionerState>) | undefined;
  /**
   * Whether the positioner ignores pointer events. Reactive; use a getter.
   * @default !open
   */
  inert?: boolean | undefined;
}

export interface UsePopupPositionerReturnValue {
  /**
   * Creates the positioner element. Solid port deviation from React (which returns the element
   * itself): the element's children resolve under the owner active when this is called
   * (PORTING.md rule 32b), so a part that provides a context its positioner subtree consumes
   * (such as a positioner context read by an arrow) must invoke it lexically inside that
   * provider's JSX. Call it exactly once.
   */
  renderElement: () => JSX.Element;
  positioning: UseAnchorPositioningReturnValue;
  open: Accessor<boolean>;
  mounted: Accessor<boolean>;
}

const POSITIONING_PROP_KEYS = [
  'anchor',
  'positionMethod',
  'side',
  'align',
  'sideOffset',
  'alignOffset',
  'collisionBoundary',
  'collisionPadding',
  'arrowPadding',
  'sticky',
  'disableAnchorTracking',
  'collisionAvoidance',
] as const;

/**
 * Runs what every popup Positioner does: it positions the popup against its anchor, registers the
 * positioner element, and renders it with the shared state.
 * The part adds what is specific to its popup, such as a backdrop or a scroll lock.
 *
 * Solid port notes: `componentProps` and `options` are reactive objects; the user's ref arrives as
 * `componentProps.ref` (the React version's `forwardedRef` option).
 */
export function usePopupPositioner<State extends PopupPositionerState>(
  store: PopupPositionerStore,
  componentProps: BaseUIComponentProps<'div', State> & UseAnchorPositioningSharedParameters,
  options: UsePopupPositionerOptions<State>,
): UsePopupPositionerReturnValue {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
    ...POSITIONING_PROP_KEYS,
  );

  const open = store.useState('open');
  const mounted = store.useState('mounted');
  const transitionStatus = store.useState('transitionStatus');
  const instantType = store.useState('instantType');
  const adaptiveOrigin = store.useState('adaptiveOrigin');

  const positioningOverrides = () => options.positioning;

  const positioningParams: UseAnchorPositioningParameters = {
    interactionStore: store,
    get anchor() {
      return positioningOverrides()?.anchor ?? componentProps.anchor;
    },
    get positionMethod() {
      return positioningOverrides()?.positionMethod ?? componentProps.positionMethod;
    },
    get mounted() {
      return mounted();
    },
    get side() {
      return positioningOverrides()?.side ?? componentProps.side;
    },
    get sideOffset() {
      return positioningOverrides()?.sideOffset ?? componentProps.sideOffset;
    },
    get align() {
      return positioningOverrides()?.align ?? componentProps.align;
    },
    get alignOffset() {
      return positioningOverrides()?.alignOffset ?? componentProps.alignOffset;
    },
    get arrowPadding() {
      return positioningOverrides()?.arrowPadding ?? componentProps.arrowPadding;
    },
    get collisionBoundary() {
      return positioningOverrides()?.collisionBoundary ?? componentProps.collisionBoundary;
    },
    get collisionPadding() {
      return positioningOverrides()?.collisionPadding ?? componentProps.collisionPadding;
    },
    get sticky() {
      return positioningOverrides()?.sticky ?? componentProps.sticky;
    },
    get disableAnchorTracking() {
      return positioningOverrides()?.disableAnchorTracking ?? componentProps.disableAnchorTracking;
    },
    get keepMounted() {
      return options.keepMounted;
    },
    get collisionAvoidance() {
      return (
        positioningOverrides()?.collisionAvoidance ??
        componentProps.collisionAvoidance ??
        POPUP_COLLISION_AVOIDANCE
      );
    },
    get adaptiveOrigin() {
      return adaptiveOrigin();
    },
    get shift() {
      return positioningOverrides()?.shift;
    },
    get lazyFlip() {
      return positioningOverrides()?.lazyFlip;
    },
    get inline() {
      return positioningOverrides()?.inline;
    },
  };

  const positioning = useAnchorPositioning(positioningParams);

  const baseState: PopupPositionerState = {
    get open() {
      return open();
    },
    get side() {
      return positioning.side();
    },
    get align() {
      return positioning.align();
    },
    get anchorHidden() {
      return positioning.anchorHidden();
    },
    get instant() {
      return instantType();
    },
  };
  // Copy property descriptors (not values) so the part state's getters stay live.
  const state = (
    options.state
      ? Object.defineProperties(
          Object.defineProperties({}, Object.getOwnPropertyDescriptors(baseState)),
          Object.getOwnPropertyDescriptors(options.state),
        )
      : baseState
  ) as State;

  const renderElement = () =>
    usePositioner(componentProps, state, {
      get styles() {
        return positioning.positionerStyles();
      },
      get transitionStatus() {
        return transitionStatus();
      },
      props: elementProps,
      refs: [componentProps.ref, store.useStateSetter('positionerElement')],
      get hidden() {
        return !mounted();
      },
      get inert() {
        return options.inert ?? !open();
      },
    });

  return { renderElement, positioning, open, mounted };
}
