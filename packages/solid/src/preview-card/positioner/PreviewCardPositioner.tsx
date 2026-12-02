import { createRenderEffect } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { usePreviewCardRootContext } from '../root/PreviewCardContext';
import { PreviewCardPositionerContext } from './PreviewCardPositionerContext';
import { PopupTreeNode, useRegisterPopupNode } from '../../utils/popups/tree/PopupTree';
import type {
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import { usePreviewCardPortalContext } from '../portal/PreviewCardPortalContext';
import { usePopupPositioner } from '../../utils/popups/popupPositioner';
import { createInlineMiddleware } from '../../utils/popups/inlineRect';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardPositioner(componentProps: PreviewCardPositioner.Props): JSX.Element {
  const store = usePreviewCardRootContext();
  const keepMounted = usePreviewCardPortalContext();
  const nodeId = store.useState('popupNodeId');
  useRegisterPopupNode(nodeId);

  const inlineRectCoordsRef = store.context.inlineRectCoordsRef;

  const { renderElement, positioning, open, mounted } =
    usePopupPositioner<PreviewCardPositionerState>(store, componentProps, {
      get keepMounted() {
        return keepMounted();
      },
      positioning: {
        inline: createInlineMiddleware(inlineRectCoordsRef),
      },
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

  return (
    <PreviewCardPositionerContext value={positioning}>
      <IsolateChildren>
        <PopupTreeNode id={nodeId()}>{renderElement()}</PopupTreeNode>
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
