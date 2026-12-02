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

describe.skipIf(!isJSDOM)('<Popover.Title />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('labels the popup element with its id', async () => {
    render(() => (
      <Popover.Root open>
        <Popover.Trigger>Trigger</Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner>
            <Popover.Popup>
              <Popover.Title data-testid="part">Title</Popover.Title>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    ));
    await settle();

    const part = screen.getByTestId('part');
    expect(part.tagName).toBe('H2');
    expect(part.id).not.toBe('');
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', part.id);
  });

  describe('prop: id', () => {
    it('labels the popup element with a custom id', async () => {
      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Title data-testid="part" id="custom-title">
                  Title
                </Popover.Title>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      expect(screen.getByTestId('part')).toHaveAttribute('id', 'custom-title');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'custom-title');
    });

    it('keeps the generated id when undefined', async () => {
      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Title data-testid="part" id={undefined}>
                  Title
                </Popover.Title>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const part = screen.getByTestId('part');
      expect(part.id).not.toBe('');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', part.id);
    });
  });

  describe('with two titles', () => {
    it('does not let an older title that unmounts clear the newer title', async () => {
      const [withOld, setWithOld] = createSignal(true);

      render(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Show when={withOld()}>
                  <Popover.Title id="old-title">Old</Popover.Title>
                </Show>
                <Popover.Title id="new-title">New</Popover.Title>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));
      await settle();

      const popup = screen.getByRole('dialog');
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');

      setWithOld(false);
      await settle();
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');
    });
  });
});
