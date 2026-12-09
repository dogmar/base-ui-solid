import { onCleanup } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { useButton } from '../../internals/use-button';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import { applyRef, clearRef } from '../../solid-utils/refs';
import type { RefInput } from '../../solid-utils/refs';
import { visuallyHiddenInput } from '../../solid-utils/visuallyHidden';

type DismissEvent = MouseEvent | KeyboardEvent;

/**
 * @internal
 */
export function ComboboxInternalDismissButton(props: {
  ref?: RefInput<HTMLSpanElement> | undefined;
}): JSX.Element {
  const store = useComboboxRootContext();

  const { buttonRef, getButtonProps } = useButton({
    native: false,
  });

  let element: HTMLSpanElement | null = null;
  const mergedRef = (el: HTMLSpanElement | null) => {
    element = el;
    applyRef(props.ref, el);
    applyRef(buttonRef, el);
  };
  // Solid port note: Solid doesn't call a ref with `null` on unmount as React does. The store keeps
  // the dismiss button refs after the popup closes, and a detached button would keep the popup's
  // elements alive through them.
  void onCleanup(() => clearRef(props.ref, element));

  function handleDismiss(event: Event) {
    store.setOpen(
      false,
      createChangeEventDetails(
        REASONS.closePress,
        event as DismissEvent,
        (event.currentTarget as Element | null) ?? undefined,
      ),
    );
  }

  const dismissProps = getButtonProps({
    onClick: handleDismiss,
  });

  return (
    <span
      ref={mergedRef}
      {...dismissProps}
      aria-label="Dismiss"
      tabindex={undefined}
      style={visuallyHiddenInput}
    />
  );
}
