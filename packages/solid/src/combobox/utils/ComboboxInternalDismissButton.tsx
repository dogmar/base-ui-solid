import type { JSX } from '@solidjs/web';
import { useButton } from '../../internals/use-button';
import { createChangeEventDetails } from '../../internals/createBaseUIEventDetails';
import { REASONS } from '../../internals/reasons';
import { useComboboxRootContext } from '../root/ComboboxRootContext';
import { applyRef } from '../../solid-utils/refs';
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

  const mergedRef = (el: HTMLSpanElement | null) => {
    applyRef(props.ref, el);
    applyRef(buttonRef, el);
  };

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
