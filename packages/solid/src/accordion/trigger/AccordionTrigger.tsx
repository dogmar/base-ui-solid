import { createEffect, omit } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { triggerOpenStateMapping } from '../../utils/collapsibleOpenStateMapping';
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types';
import { useButton } from '../../internals/use-button';
import { useCollapsibleRootContext } from '../../collapsible/root/CollapsibleRootContext';
import type { StateAttributesMapping } from '../../internals/getStateAttributesProps';
import type { AccordionItemState } from '../item/AccordionItem';
import { useAccordionItemContext } from '../item/AccordionItemContext';
import { accordionStateAttributesMapping } from '../item/stateAttributesMapping';
import { useRenderElement } from '../../internals/useRenderElement';
import { resolveRenderedId } from '../../internals/resolveRenderedId';
import { resolveNativeButton } from '../../utils/resolveNativeButton';

const stateAttributesMapping: StateAttributesMapping<AccordionItemState> = {
  ...accordionStateAttributesMapping,
  ...triggerOpenStateMapping,
};

/**
 * A button that opens and closes the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionTrigger(componentProps: AccordionTrigger.Props): JSX.Element {
  const elementProps = omit(
    componentProps,
    'disabled',
    'className',
    'class',
    'id',
    'render',
    'nativeButton',
    'style',
    'ref',
  );

  const collapsibleContext = useCollapsibleRootContext();

  const disabled = () => componentProps.disabled || collapsibleContext.disabled();

  const { getButtonProps, buttonRef } = useButton({
    get disabled() {
      return disabled();
    },
    get native() {
      return resolveNativeButton(componentProps, true);
    },
  });

  const { defaultTriggerId, state, setTriggerId } = useAccordionItemContext();
  // The Solid `resolveRenderedId` ignores `render` (its element can't be introspected ahead of
  // render, PORTING.md rule 26), so the prop isn't read here: a `render` getter would create a
  // fresh element on every access.
  const id = () =>
    resolveRenderedId({ id: componentProps.id || undefined }, defaultTriggerId()) || undefined;
  // `null` tells the panel that the rendered element has no id.
  const registeredId = () => {
    const resolved = id();
    return resolved === defaultTriggerId() ? undefined : (resolved ?? null);
  };

  createEffect(
    () => registeredId(),
    (currentRegisteredId) => {
      setTriggerId((currentId) => {
        if (currentRegisteredId !== undefined) {
          return currentRegisteredId;
        }
        return currentId === null ? undefined : currentId;
      });
      return () => {
        setTriggerId((currentId) => (currentId === currentRegisteredId ? null : currentId));
      };
    },
  );

  const props = {
    get 'aria-controls'() {
      return collapsibleContext.open() ? collapsibleContext.panelId() : undefined;
    },
    get 'aria-expanded'() {
      // Solid renders boolean attribute values as presence/absence; aria
      // attributes need explicit strings.
      return collapsibleContext.open() ? 'true' : 'false';
    },
    get id() {
      return id();
    },
    onClick: collapsibleContext.handleTrigger,
  };

  const triggerState: AccordionTriggerState = {
    get value() {
      return state.value;
    },
    get orientation() {
      return state.orientation;
    },
    get hidden() {
      return state.hidden;
    },
    get index() {
      return state.index;
    },
    get open() {
      return state.open;
    },
    get disabled() {
      return disabled();
    },
  };

  return useRenderElement('button', componentProps, {
    state: triggerState,
    ref: buttonRef,
    props: [props, elementProps, getButtonProps],
    stateAttributesMapping,
  });
}

export interface AccordionTriggerState extends AccordionItemState {}

export interface AccordionTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', AccordionTriggerState> {}

export namespace AccordionTrigger {
  export type State = AccordionTriggerState;
  export type Props = AccordionTriggerProps;
}
