import { omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { EMPTY_ARRAY } from '../base-utils/empty';
import { useControlled } from '../solid-utils/useControlled';
import { applyRef } from '../solid-utils/refs';
import type { BaseUIComponentProps, HTMLProps, Orientation } from '../internals/types';
import { useRenderElement } from '../internals/useRenderElement';
import { CompositeRoot } from '../internals/composite/root/CompositeRoot';
import { useToolbarRootContext } from '../toolbar/root/ToolbarRootContext';
import { useToolbarGroupContext } from '../toolbar/group/ToolbarGroupContext';
import { ToggleGroupContext } from './ToggleGroupContext';
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails';
import type { REASONS } from '../internals/reasons';

/**
 * Provides a shared state to a series of toggle buttons.
 *
 * Documentation: [Base UI Toggle Group](https://base-ui.com/react/components/toggle-group)
 */
export function ToggleGroup<Value extends string>(
  componentProps: ToggleGroup.Props<Value>,
): JSX.Element {
  const elementProps = omit(
    componentProps,
    'defaultValue',
    'disabled',
    'loopFocus',
    'onValueChange',
    'orientation',
    'multiple',
    'value',
    'className',
    'class',
    'render',
    'style',
    'ref',
  );

  const toolbarContext = useToolbarRootContext(true);
  const toolbarGroupContext = useToolbarGroupContext();

  const disabled = () =>
    (toolbarContext?.disabled() ?? false) ||
    (toolbarGroupContext?.disabled() ?? false) ||
    (componentProps.disabled ?? false);
  const loopFocus = () => componentProps.loopFocus ?? true;
  const orientation = () => componentProps.orientation ?? 'horizontal';
  const multiple = () => componentProps.multiple ?? false;

  // Use the raw props to distinguish an omitted value from the empty default.
  const isValueInitialized = () =>
    componentProps.value !== undefined || componentProps.defaultValue !== undefined;

  const [groupValue, setValueState] = useControlled<readonly Value[]>({
    controlled: () => componentProps.value,
    default: componentProps.defaultValue ?? EMPTY_ARRAY,
    name: 'ToggleGroup',
    state: 'value',
  });

  const setGroupValue = (
    newValue: Value,
    nextPressed: boolean,
    eventDetails: BaseUIChangeEventDetails<typeof REASONS.none>,
  ) => {
    const currentValue = groupValue();
    let newGroupValue: Value[];
    if (multiple()) {
      newGroupValue = currentValue.slice();
      if (nextPressed) {
        newGroupValue.push(newValue);
      } else {
        newGroupValue.splice(currentValue.indexOf(newValue), 1);
      }
    } else {
      newGroupValue = nextPressed ? [newValue] : [];
    }

    componentProps.onValueChange?.(newGroupValue, eventDetails);

    if (eventDetails.isCanceled) {
      return;
    }

    setValueState(newGroupValue);
  };

  const state: ToggleGroupState = {
    get disabled() {
      return disabled();
    },
    get multiple() {
      return multiple();
    },
    get orientation() {
      return orientation();
    },
  };

  const contextValue: ToggleGroupContext<Value> = {
    disabled,
    setGroupValue,
    value: groupValue,
    isValueInitialized,
  };

  const defaultProps: HTMLProps = {
    role: 'group',
  };

  // Inside a toolbar the group is a plain `role="group"` element: its items
  // register with the toolbar's composite root so the whole toolbar keeps a
  // single roving tab stop. Context presence is fixed for the lifetime of the
  // component, so this is a static branch (not a reactive condition).
  if (toolbarContext) {
    return (
      <ToggleGroupContext value={contextValue}>
        {useRenderElement('div', componentProps, {
          state,
          props: [defaultProps, elementProps],
        })}
      </ToggleGroupContext>
    );
  }

  return (
    <ToggleGroupContext value={contextValue}>
      <CompositeRoot
        render={componentProps.render}
        className={componentProps.className}
        class={componentProps.class}
        style={componentProps.style}
        state={state}
        refs={[(el: HTMLElement | null) => applyRef(componentProps.ref, el)]}
        props={[defaultProps, elementProps]}
        loopFocus={loopFocus()}
        enableHomeAndEndKeys
        orientation={orientation()}
      />
    </ToggleGroupContext>
  );
}

export interface ToggleGroupState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean;
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple: boolean;
  /**
   * The orientation of the toggle group.
   */
  orientation: Orientation;
}

export interface ToggleGroupProps<Value extends string> extends BaseUIComponentProps<
  'div',
  ToggleGroupState
> {
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: readonly Value[] | undefined;
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the uncontrolled counterpart of `value`.
   */
  defaultValue?: readonly Value[] | undefined;
  /**
   * Callback fired when the pressed states of the toggle group changes.
   */
  onValueChange?:
    ((groupValue: Value[], eventDetails: ToggleGroup.ChangeEventDetails) => void) | undefined;
  /**
   * Whether the toggle group should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined;
  /**
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined;
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined;
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple?: boolean | undefined;
}

export type ToggleGroupChangeEventReason = typeof REASONS.none;

export type ToggleGroupChangeEventDetails = BaseUIChangeEventDetails<ToggleGroup.ChangeEventReason>;

export namespace ToggleGroup {
  export type State = ToggleGroupState;
  export type Props<Value extends string = string> = ToggleGroupProps<Value>;
  export type ChangeEventReason = ToggleGroupChangeEventReason;
  export type ChangeEventDetails = ToggleGroupChangeEventDetails;
}
