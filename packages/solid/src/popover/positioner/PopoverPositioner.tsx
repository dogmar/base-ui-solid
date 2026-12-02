import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { PopupTreeNode, useRegisterPopupNode } from '../../utils/popups/tree/PopupTree';
import { usePopoverRootContext } from '../root/PopoverRootContext';
import { PopoverPositionerContext } from './PopoverPositionerContext';
import type {
  Side,
  Align,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning';
import type { BaseUIComponentProps } from '../../internals/types';
import { usePopoverPortalContext } from '../portal/PopoverPortalContext';
import { InternalBackdrop } from '../../utils/popups/InternalBackdrop';
import { REASONS } from '../../internals/reasons';
import { useTriggerSwitchTransition } from '../../internals/useTriggerSwitchTransition';
import { usePopupPositioner } from '../../utils/popups/popupPositioner';
import { useAnchoredPopupScrollLock } from '../../utils/popups/useAnchoredPopupScrollLock';
import { IsolateChildren } from '../../solid-utils/isolateChildren';

/**
 * Positions the popover against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Popover](https://base-ui.com/react/components/popover)
 */
export function PopoverPositioner(componentProps: PopoverPositioner.Props): JSX.Element {
  const store = usePopoverRootContext();
  const keepMounted = usePopoverPortalContext();
  const nodeId = store.useState('popupNodeId');
  useRegisterPopupNode(nodeId);

  const { renderElement, positioning, open, mounted } = usePopupPositioner<PopoverPositionerState>(
    store,
    componentProps,
    {
      get keepMounted() {
        return keepMounted();
      },
    },
  );

  const openReason = store.useState('openChangeReason');
  const triggerElement = store.useState('activeTriggerElement');
  const modal = store.useState('modal');
  const openMethod = store.useState('openMethod');
  const positionerElement = store.useState('positionerElement');
  const domReference = store.useState('anchorElement');

  useTriggerSwitchTransition({
    store,
    get domReference() {
      return domReference();
    },
    get positionerElement() {
      return positionerElement();
    },
    get open() {
      return open();
    },
  });

  const trueModalNonHover = () => modal() === true && openReason() !== REASONS.triggerHover;

  useAnchoredPopupScrollLock(
    () => open() && trueModalNonHover(),
    () => openMethod() === 'touch',
    positionerElement,
    triggerElement,
  );

  return (
    <PopoverPositionerContext value={positioning}>
      <IsolateChildren>
        <Show when={mounted() && trueModalNonHover()}>
          <InternalBackdrop inert={!open()} cutout={triggerElement()} />
        </Show>
        <PopupTreeNode id={nodeId()}>{renderElement()}</PopupTreeNode>
      </IsolateChildren>
    </PopoverPositionerContext>
  );
}

export interface PopoverPositionerState {
  /**
   * Whether the popover is currently open.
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
   * Whether CSS transitions should be disabled.
   */
  instant: string | undefined;
}

export interface PopoverPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', PopoverPositionerState> {}

export namespace PopoverPositioner {
  export type State = PopoverPositionerState;
  export type Props = PopoverPositionerProps;
}
