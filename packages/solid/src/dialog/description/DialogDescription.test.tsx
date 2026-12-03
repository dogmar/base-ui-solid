import { renderWithProps, createRenderer, describeConformance } from '#test-utils';

import { beforeEach, describe, expect, it } from 'vitest';

import { createSignal, flush, Show } from 'solid-js';

import { render, screen } from '@solidjs/testing-library';

import { Dialog } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe('<Dialog.Description />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders a p and describes the dialog', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Description data-testid="description">Description text</Dialog.Description>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    const description = screen.getByTestId('description');
    expect(description.tagName).toBe('P');
    expect(screen.getByTestId('popup').getAttribute('aria-describedby')).toBe(description.id);
  });

  describe('with two descriptions', () => {
    it('does not let an older description that unmounts clear the newer description', async () => {
      const [withOld, setWithOld] = createSignal(true);

      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Show when={withOld()}>
                <Dialog.Description id="old-description">Old</Dialog.Description>
              </Show>
              <Dialog.Description id="new-description">New</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');

      setWithOld(false);
      await settle();
      expect(popup).toHaveAttribute('aria-describedby', 'new-description');
    });

    function Fixture(props: { oldRender?: Dialog.Description.Props['render'] | undefined }) {
      return (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Description id="old-description" render={props.oldRender}>
                Old
              </Dialog.Description>
              <Dialog.Description id="new-description">New</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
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
    (props) => <Dialog.Description {...props} />,
    () => ({
      refInstanceof: window.HTMLParagraphElement,
      render: (node) => {
        return render(() => (
          <Dialog.Root open modal={false}>
            <Dialog.Portal>
              <Dialog.Popup>{node()}</Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ));
      },
    }),
  );

  describe('prop: render', () => {
    it('describes the popup with the id of the render element', async () => {
      await renderUpstream(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Description render="p" id="custom">
                Description
              </Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByText('Description')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-describedby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/dialog/description/DialogDescription.test.tsx.
    // React inspects render={<tag id={undefined} />} to suppress its generated id.
    // Solid accepts tag names/functions, and undefined on the component requests the default id.
    // Keep this case for upstream comparisons. Revisit if Solid adds an explicit way to suppress
    // generated ids; a render callback must forward the supplied id and is not equivalent.
    // eslint-disable-next-line vitest/no-disabled-tests -- Deliberate React-only case; see the explanation above.
    it.skip('does not reference a missing id when the render element removes it', async () => {
      await renderUpstream(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Description render="p" id={undefined}>
                Description
              </Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByText('Description')).not.toHaveAttribute('id');
      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby');
    });
  });
});
