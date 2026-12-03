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

describe('<Dialog.Title />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('renders an h2 and labels the dialog', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Title data-testid="title">Title text</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    const title = screen.getByTestId('title');
    expect(title.tagName).toBe('H2');
    expect(screen.getByTestId('popup').getAttribute('aria-labelledby')).toBe(title.id);
  });

  it('supports a custom id', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Title id="custom-title-id">Title text</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    expect(screen.getByTestId('popup')).toHaveAttribute('aria-labelledby', 'custom-title-id');
  });

  describe('with two titles', () => {
    it('does not let an older title that unmounts clear the newer title', async () => {
      const [withOld, setWithOld] = createSignal(true);

      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Show when={withOld()}>
                <Dialog.Title id="old-title">Old</Dialog.Title>
              </Show>
              <Dialog.Title id="new-title">New</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');

      setWithOld(false);
      await settle();
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');
    });

    function Fixture(props: { oldRender?: Dialog.Title.Props['render'] | undefined }) {
      return (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title id="old-title" render={props.oldRender}>
                Old
              </Dialog.Title>
              <Dialog.Title id="new-title">New</Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    it('does not let an older title without an id clear the newer title', async () => {
      const { setProps } = await renderWithProps<Parameters<typeof Fixture>[0]>(
        renderUpstream,
        Fixture,
        {},
      );

      const popup = screen.getByRole('dialog');
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');

      await setProps({ oldRender: (props) => <h2 {...props} id={undefined} /> });
      expect(screen.getByText('Old')).not.toHaveAttribute('id');
      expect(popup).toHaveAttribute('aria-labelledby', 'new-title');
    });
  });

  describeConformance(
    (props) => <Dialog.Title {...props} />,
    () => ({
      refInstanceof: window.HTMLHeadingElement,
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
    it('labels the popup with the id of the render element', async () => {
      await renderUpstream(() => (
        <Dialog.Root open modal={false}>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Title render="h2" id="custom">
                Title
              </Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByRole('heading')).toHaveAttribute('id', 'custom');
      expect(screen.getByRole('dialog')).toHaveAttribute('aria-labelledby', 'custom');
    });

    // Deliberately skipped: the same-named upstream test is in ../../../../react/src/dialog/title/DialogTitle.test.tsx.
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
              <Dialog.Title render="h2" id={undefined}>
                Title
              </Dialog.Title>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByRole('heading')).not.toHaveAttribute('id');
      expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-labelledby');
    });
  });
});
