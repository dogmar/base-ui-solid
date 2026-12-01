import { describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Popover.Trigger />', () => {
  it('throws a descriptive error when rendered without a root or a handle', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      expect(() => render(() => <Popover.Trigger>Trigger</Popover.Trigger>)).toThrow(
        'Base UI: <Popover.Trigger> must be either used within a <Popover.Root> component or provided with a handle.',
      );
    } finally {
      errorSpy.mockRestore();
    }
  });

  it('renders a button with the click trigger identifier', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
      </Popover.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger.tagName).toBe('BUTTON');
    expect(trigger).toHaveAttribute('data-base-ui-click-trigger');
  });

  it('applies data-popup-open and data-pressed while open via press', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).not.toHaveAttribute('data-popup-open');

    fireEvent.click(trigger);
    await settle();

    const openTrigger = screen.getByTestId('trigger');
    expect(openTrigger).toHaveAttribute('data-popup-open');
    expect(openTrigger).toHaveAttribute('data-pressed');
  });

  it('opens when the rendered trigger element has its own id', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger
          render={(props) => <button {...props} id="custom-button" data-testid="trigger" />}
        >
          Trigger
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('id', 'custom-button');

    fireEvent.click(trigger);
    await settle();

    expect(screen.getByTestId('popup')).toBeInTheDocument();
  });

  it('does not open when disabled', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger" disabled>
          Trigger
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const trigger = screen.getByTestId('trigger');
    expect(trigger).toHaveAttribute('disabled');

    fireEvent.click(trigger);
    await settle();

    expect(screen.queryByTestId('popup')).toBeNull();
  });

  it('renders focus guards around the trigger while it owns the open popup', async () => {
    render(() => (
      <Popover.Root>
        <Popover.Trigger data-testid="trigger">Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup data-testid="popup">Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const countGuards = () => document.querySelectorAll('[data-base-ui-focus-guard]').length;

    const guardsBefore = countGuards();

    fireEvent.click(screen.getByTestId('trigger'));
    await settle();

    // Two trigger-adjacent guards are added while open (non-modal focus management).
    expect(countGuards()).toBeGreaterThan(guardsBefore);
  });
});
