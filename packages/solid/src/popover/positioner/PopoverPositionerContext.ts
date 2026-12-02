import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import type { UseAnchorPositioningReturnValue } from '../../internals/legacyUseAnchorPositioning';

export type PopoverPositionerContext = Pick<
  UseAnchorPositioningReturnValue,
  'side' | 'align' | 'arrowRef' | 'arrowUncentered' | 'arrowStyles' | 'context'
>;

export const PopoverPositionerContext = createOptionalContext<PopoverPositionerContext>();

export function usePopoverPositionerContext() {
  const context = useOptionalContext(PopoverPositionerContext);
  if (!context) {
    throw new Error(
      'Base UI: PopoverPositionerContext is missing. PopoverPositioner parts must be placed within <Popover.Positioner>.',
    );
  }
  return context;
}
