import { renderWithProps, createRenderer, describeConformance } from '#test-utils';

import { beforeEach, describe, expect, it } from 'vitest';

import { createSignal, flush, Show } from 'solid-js';

import { render, screen } from '@solidjs/testing-library';

import { Popover } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Popover.Description />', () => {
  const { render: renderUpstream } = createRenderer();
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

    function Fixture(props: { oldRender?: Popover.Description.Props['render'] | undefined }) {
      return (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description id="old-description" render={props.oldRender}>
                  Old
                </Popover.Description>
                <Popover.Description id="new-description">New</Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      );
    }

    it('does not let an older description without an id clear the newer description', async () => {
      const { setProps } = await renderWithProps<Parameters<typeof Fixture>[0]>(
        renderUpstream,
        Fixture,
        {},
      );

      const popup = screen.getByRole('dialog');
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');

      await setProps({ oldRender: (props) => <p {...props} id={undefined} /> });
      expect(screen.getByText('Old')).not.toHaveAttribute('id');
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');
    });
  });

  describeConformance(
    (props) => <Popover.Description {...props} />,
    () => ({
      refInstanceof: window.HTMLParagraphElement,
      render(node) {
        return render(() => (
          <Popover.Root open>
            <Popover.Trigger>Trigger</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup>{node()}</Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ));
      },
    }),
  );

  describe('prop: render', () => {
    it('describes the popup with the id of the render element', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description render="p" id="custom">
                  Description
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(screen.getByText('Description')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/popover/description/PopoverDescription.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Popover.Root open>
          <Popover.Trigger>Trigger</Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner>
              <Popover.Popup>
                <Popover.Description render="p" id={undefined}>
                  Description
                </Popover.Description>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      ));

      expect(screen.getByText('Description')).not.toHaveAttribute('id');
      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
    });
  });
});
