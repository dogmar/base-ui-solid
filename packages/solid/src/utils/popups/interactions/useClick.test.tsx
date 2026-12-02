import { describe, it, expect } from 'vitest';
import { createSignal, flush } from 'solid-js';
import { screen, render } from '@solidjs/testing-library';
import userEvent from '@testing-library/user-event';
import { useClick } from './useClick';
import { useFloatingRootStore } from '../floating-root/useFloatingRootStore';
import { mergeProps } from '../../../merge-props';
import type { UseClickProps } from './useClick';

function App(props: UseClickProps & { initiallyOpen?: boolean }) {
  const [open, setOpen] = createSignal(props.initiallyOpen ?? false, { ownedWrite: true });
  const [reference, setReference] = createSignal<Element | null>(null);
  const [floating, setFloating] = createSignal<HTMLElement | null>(null);

  const store = useFloatingRootStore({
    get open() {
      return open();
    },
    onOpenChange: (nextOpen: boolean) => setOpen(nextOpen),
    elements: {
      get anchor() {
        return reference();
      },
      get positionerElement() {
        return floating();
      },
    },
  });

  const click = useClick(store, props);

  return (
    <>
      <button
        {...mergeProps(click.reference, {})}
        ref={(el: HTMLButtonElement) => setReference(el)}
        data-testid="reference"
      />
      {open() && <div role="tooltip" ref={(el: HTMLDivElement) => setFloating(el)} />}
    </>
  );
}

describe('useClick', () => {
  it('opens on click and toggles closed on repeated click', async () => {
    const user = userEvent.setup();
    render(() => <App />);
    const button = screen.getByTestId('reference');

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();

    await user.click(button);
    flush();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('does not close on repeated click when toggle is false', async () => {
    const user = userEvent.setup();
    render(() => <App toggle={false} />);
    const button = screen.getByTestId('reference');

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();

    await user.click(button);
    flush();
    expect(screen.getByRole('tooltip')).not.toBeNull();
  });

  it('does nothing when disabled', async () => {
    const user = userEvent.setup();
    render(() => <App enabled={false} />);

    await user.click(screen.getByTestId('reference'));
    flush();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });
});
