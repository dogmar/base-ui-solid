import { beforeEach, describe, expect, it } from 'vitest';
import { createSignal, flush, Show } from 'solid-js';
import { render, screen } from '@solidjs/testing-library';
import { isJSDOM } from '#test-utils';
import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Popover.Description />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('describes the popup element with its id', async () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Description data-testid="part">Description</Popover.Description>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const part = screen.getByTestId('part');
    expect(part.tagName).toBe('P');
    expect(part.id).not.toBe('');
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', part.id);
  });

  describe('prop: id', () => {
    it('describes the popup element with a custom id', async () => {
      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description data-testid="part" id="custom-description">
                  Description
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      expect(screen.getByTestId('part')).toHaveAttribute('id', 'custom-description');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', 'custom-description');
    });

    it('keeps the generated id when undefined', async () => {
      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description data-testid="part" id={undefined}>
                  Description
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const part = screen.getByTestId('part');
      expect(part.id).not.toBe('');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', part.id);
    });
  });

  describe('with two descriptions', () => {
    it('does not let an older description that unmounts clear the newer description', async () => {
      const [withOld, setWithOld] = createSignal(true);

      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Show when={withOld()}>
                  <Popover.Description id="old-description">Old</Popover.Description>
                </Show>
                <Popover.Description id="new-description">New</Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const popup = screen.getByRole('dialog');
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');

      setWithOld(false);
      await settle();
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');
    });
  });
});
