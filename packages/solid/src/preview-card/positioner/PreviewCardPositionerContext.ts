import { createOptionalContext, useOptionalContext } from '../../solid-utils/optionalContext';
import type { UseAnchorPositioningReturnValue } from '../../internals/legacyUseAnchorPositioning';

export type PreviewCardPositionerContext = Pick<
  UseAnchorPositioningReturnValue,
  'side' | 'align' | 'arrowRef' | 'arrowUncentered' | 'arrowStyles'
>;

export const PreviewCardPositionerContext = createOptionalContext<PreviewCardPositionerContext>();

export function usePreviewCardPositionerContext() {
  const context = useOptionalContext(PreviewCardPositionerContext);
  if (context === undefined) {
    throw new Error(
      'Base UI: PreviewCardPositionerContext is missing. PreviewCardPositioner parts must be placed within <PreviewCard.Positioner>.',
    );
  }

  return context;
}
