import { beforeEach, describe, expect, it } from 'vitest';
import { createRenderEffect, flush } from 'solid-js';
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

describe.skipIf(!isJSDOM)('<Popover.Backdrop />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it.each([
    { name: 'uncontrolled', controlled: false },
    { name: 'controlled', controlled: true },
  ])('does not start an entry phase when initially open ($name)', async ({ controlled }) => {
    const statuses = new Set<Popover.Backdrop.State['transitionStatus']>();

    render(() => (
      <Popover.Root open={controlled ? true : undefined} defaultOpen={!controlled}>
        <Popover.Backdrop
          render={(props, state) => {
            createRenderEffect(
              () => state.transitionStatus,
              (status) => {
                statuses.add(status);
              },
            );
            return <div {...props} />;
          }}
        />
      </Popover.Root>
    ));
    await settle();

    expect(statuses).toEqual(new Set([undefined]));
  });

  it('renders a presentational backdrop while the popover is mounted', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const backdrop = screen.getByTestId('backdrop');
    expect(backdrop).toHaveAttribute('role', 'presentation');
    expect(backdrop).toHaveAttribute('data-open');
    expect(backdrop).not.toHaveAttribute('hidden');
  });

  it('is hidden with data-closed while closed and kept mounted', async () => {
    render(() => (
      <Popover.Root defaultOpen>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal keepMounted>
          <Popover.Backdrop data-testid="backdrop" />
          <Popover.Positioner>
            <Popover.Popup>Content</Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    fireEvent.keyDown(document.body, { key: 'Escape' });
    await settle();

    const backdrop = screen.getByTestId('backdrop');
    expect(backdrop).toHaveAttribute('data-closed');
    expect(backdrop).toHaveAttribute('hidden');
  });
});
