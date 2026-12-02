import { createRenderEffect, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePreviewCardRootContext } from '../root/PreviewCardContext';
import { PreviewCardPositionerContext } from './PreviewCardPositionerContext';
import { FloatingNode, useFloatingNodeId } from '../../floating-ui-react';
import {
  type Side,
  type Align,
  useAnchorPositioning,
  type UseAnchorPositioningSharedParameters,
} from '../../internals/legacyUseAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import { usePreviewCardPortalContext } from '../portal/PreviewCardPortalContext';
import { POPUP_COLLISION_AVOIDANCE } from '../../internals/constants';
import { usePositioner } from '../../utils/usePositioner';
import { createInlineMiddleware } from '../../utils/legacy-popups';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardPositioner(componentProps: PreviewCardPositioner.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'render',
    'className',
    'class',
    'style',
    'ref',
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
  );

  const store = usePreviewCardRootContext();
  const keepMounted = usePreviewCardPortalContext();
  const nodeId = useFloatingNodeId();

  const open = store.useState('open');
  const mounted = store.useState('mounted');
  const instantType = store.useState('instantType');
  const transitionStatus = store.useState('transitionStatus');
  const adaptiveOrigin = store.useState('adaptiveOrigin');
  const inlineRectCoordsRef = store.context.inlineRectCoordsRef;

  const positioning = useAnchorPositioning({
    get anchor() {
      return componentProps.anchor;
    },
    floatingRootContext: store.state.floatingRootContext,
    get positionMethod() {
      return componentProps.positionMethod ?? 'absolute';
    },
    get mounted() {
      return mounted();
    },
    get side() {
      return componentProps.side ?? 'bottom';
    },
    get sideOffset() {
      return componentProps.sideOffset ?? 0;
    },
    get align() {
      return componentProps.align ?? 'center';
    },
    get alignOffset() {
      return componentProps.alignOffset ?? 0;
    },
    get arrowPadding() {
      return componentProps.arrowPadding ?? 5;
    },
    get collisionBoundary() {
      return componentProps.collisionBoundary ?? 'clipping-ancestors';
    },
    get collisionPadding() {
      return componentProps.collisionPadding ?? 5;
    },
    get sticky() {
      return componentProps.sticky ?? false;
    },
    get disableAnchorTracking() {
      return componentProps.disableAnchorTracking ?? false;
    },
    get keepMounted() {
      return keepMounted();
    },
    nodeId,
    get collisionAvoidance() {
      return componentProps.collisionAvoidance ?? POPUP_COLLISION_AVOIDANCE;
    },
    get adaptiveOrigin() {
      return adaptiveOrigin();
    },
    inline: createInlineMiddleware(inlineRectCoordsRef),
  });
  const updatePosition = positioning.update;

  createRenderEffect(
    () => ({ open: open(), mounted: mounted() }),
    (current) => {
      if (current.open && current.mounted) {
        updatePosition();
      }
    },
  );

  const state: PreviewCardPositionerState = {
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

  const contextValue: PreviewCardPositionerContext = {
    side: positioning.side,
    align: positioning.align,
    arrowRef: positioning.arrowRef,
    arrowUncentered: positioning.arrowUncentered,
    arrowStyles: positioning.arrowStyles,
  };

  return (
    <PreviewCardPositionerContext value={contextValue}>
      <IsolateChildren>
        <FloatingNode id={nodeId}>
          {usePositioner(componentProps, state, {
            get styles() {
              return positioning.positionerStyles();
            },
            get transitionStatus() {
              return transitionStatus();
            },
            props: elementProps,
            refs: [store.useStateSetter('positionerElement')],
            get hidden() {
              return !mounted();
            },
            get inert() {
              return !open();
            },
          })}
        </FloatingNode>
      </IsolateChildren>
    </PreviewCardPositionerContext>
  );
}

export interface PreviewCardPositionerState {
  /**
   * Whether the preview card is currently open.
   */
  open: boolean;
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side;
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align;
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean;
  /**
   * Whether transitions should be skipped.
   */
  instant: 'dismiss' | 'focus' | undefined;
}

export interface PreviewCardPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', PreviewCardPositionerState> {}

export namespace PreviewCardPositioner {
  export type State = PreviewCardPositionerState;
  export type Props = PreviewCardPositionerProps;
}
