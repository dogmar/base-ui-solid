import type { InteractionType } from '../../../base-utils/useEnhancedClickHandler';
import type { RefObject } from '../../../solid-utils/refs';
import type { Side } from '../../../internals/useAnchorPositioning';
import { BasePopupStore, getPressPopupInstantType, popupStoreSelectors } from '../store';
import type {
  PopupOpenChangeEventDetails,
  PopupOpenChangeState,
  PopupStoreContext,
  PopupStoreState,
} from '../store';

/**
 * State common to popups that pick a value from a list of items: Select, Combobox and
 * Autocomplete.
 */
export type ValuePopupState = PopupStoreState<unknown> & {
  id: string | undefined;
  labelId: string | undefined;

  itemToStringLabel?: ((item: any) => string) | undefined;
  isItemEqualToValue: (itemValue: any, selectedValue: any) => boolean;

  selectedValue: any;
  selectionMode: 'single' | 'multiple' | 'none';

  /**
   * Whether the popup subtree is mounted while closed, so the items can register.
   */
  forceMounted: boolean;
  openMethod: InteractionType | null;
  instantType: 'click' | 'dismiss' | undefined;

  activeIndex: number | null;
  selectedIndex: number | null;

  triggerElement: HTMLElement | null;
  listElement: HTMLElement | null;
  popupSide: Side | null;

  disabled: boolean;
  readOnly: boolean;
  required: boolean;
  modal: boolean;
};

/**
 * Non-reactive values common to popups that pick a value from a list of items.
 */
export type ValuePopupContext<ChangeEventDetails> = PopupStoreContext<ChangeEventDetails> & {
  // Solid port note: these refs always hold their arrays (never `null`), matching the React
  // `useRef([])` initialization, so they are typed with a non-null `current`.
  /** Item elements in list order. */
  readonly listRef: RefObject<Array<HTMLElement | null>> & { current: Array<HTMLElement | null> };
  /** Item text labels in list order, used for typeahead. */
  readonly labelsRef: RefObject<Array<string | null>> & { current: Array<string | null> };
  /** Item values in list order. */
  readonly valuesRef: RefObject<Array<any>> & { current: Array<any> };
};

type S = ValuePopupState;

export const valuePopupSelectors = {
  ...popupStoreSelectors,
  id: (state: S) => state.id,
  labelId: (state: S) => state.labelId,

  itemToStringLabel: (state: S) => state.itemToStringLabel,
  isItemEqualToValue: (state: S) => state.isItemEqualToValue,

  selectedValue: (state: S) => state.selectedValue,
  selectionMode: (state: S) => state.selectionMode,

  forceMounted: (state: S) => state.forceMounted,
  openMethod: (state: S) => state.openMethod,
  instantType: (state: S) => state.instantType,

  activeIndex: (state: S) => state.activeIndex,
  selectedIndex: (state: S) => state.selectedIndex,
  isActive: (state: S, index: number) => state.activeIndex === index,

  triggerElement: (state: S) => state.triggerElement,
  listElement: (state: S) => state.listElement,
  popupSide: (state: S) => state.popupSide,
  // The popup anchors to the element the Root keeps in `anchorElement` rather than to the element
  // that opened it.
  // Solid port note: the parameter is the base popup state (both fields live there), so the
  // subclass stores stay assignable to `PopupRootStore`, whose selector properties are compared
  // with strict function-type contravariance.
  anchor: (state: PopupStoreState<unknown>) => state.anchorOverride ?? state.anchorElement,

  disabled: (state: S) => state.disabled,
  readOnly: (state: S) => state.readOnly,
  required: (state: S) => state.required,
  modal: (state: S) => state.modal,
};

/**
 * The store of a popup that picks a value from a list of items. It has a single anchor (see
 * `getAnchorElement`) and no trigger registry.
 */
export abstract class ValuePopupStore<
  State extends ValuePopupState,
  Context extends ValuePopupContext<ChangeEventDetails>,
  Selectors extends Record<string, (state: Readonly<State>, ...args: any[]) => any>,
  ChangeEventDetails extends PopupOpenChangeEventDetails,
> extends BasePopupStore<State, Context, Selectors, ChangeEventDetails> {
  /**
   * Returns the element the popup belongs to, which the interaction hooks see as its anchor.
   */
  protected abstract getAnchorElement(state: Readonly<State>): Element | null;

  private readonly valueOwners = new Map<number, () => void>();

  registerItemValue(index: number, value: unknown): () => void {
    const values = this.context.valuesRef.current;
    values[index] = value;
    // An older item's cleanup can run after a replacement has claimed the same index.
    const unregister = () => {
      if (this.valueOwners.get(index) === unregister) {
        delete values[index];
        this.valueOwners.delete(index);
      }
    };
    this.valueOwners.set(index, unregister);
    return unregister;
  }

  override setState(newState: Readonly<State>): void {
    const previous = this.state;
    // A press on another element and positioning both change `anchorElement`, so it's restored
    // whenever the anchor, the open state or the positioner changes. Deriving it here rather than
    // in an effect keeps it in the same commit as the change.
    const anchorElement = this.getAnchorElement(newState);
    if (
      anchorElement !== this.getAnchorElement(previous) ||
      popupStoreSelectors.open(newState) !== popupStoreSelectors.open(previous) ||
      newState.positionerElement !== previous.positionerElement
    ) {
      super.setState({ ...newState, anchorElement });
      return;
    }
    super.setState(newState);
  }

  protected override anchorsToActiveTrigger() {
    return false;
  }

  protected override prepareOpenChange(
    nextOpen: boolean,
    eventDetails: ChangeEventDetails,
  ): PopupOpenChangeState<State> {
    // `State` is generic, so TypeScript can't see that `instantType` is one of its keys.
    return {
      instantType: getPressPopupInstantType(nextOpen, eventDetails.reason, eventDetails.event),
    } as PopupOpenChangeState<State>;
  }

  protected override prepareOpenPropChange(): PopupOpenChangeState<State> {
    return { instantType: undefined } as PopupOpenChangeState<State>;
  }
}
