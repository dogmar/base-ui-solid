/**
 * The pointer modality that produced an interaction.
 *
 * Vendored from `@base-ui/utils/useEnhancedClickHandler`, whose hook itself is
 * React-only; the Solid port inlines the handler logic and only shares this type.
 */
export type InteractionType = 'mouse' | 'touch' | 'pen' | 'keyboard' | '';
