import { createRenderer , describeConformance, isJSDOM } from '#test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { flush } from 'solid-js';
import { fireEvent, render, screen } from '@solidjs/testing-library';
import { Dialog } from '..';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Dialog.Close />', () => {
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('closes the dialog when clicked', async () => {
    render(() => (
      <Dialog.Root defaultOpen>
        <Dialog.Portal>
          <Dialog.Popup data-testid="popup">
            <Dialog.Close data-testid="close">Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));
    await settle();

    fireEvent.click(screen.getByTestId('close'));
    await settle();

    expect(screen.queryByTestId('popup')).toBeNull();
  });

  describe('prop: disabled', () => {
    it('disables the button and does not close the dialog', async () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Dialog.Close data-testid="close" disabled>
                Close
              </Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const close = screen.getByTestId('close');
      expect(close).toHaveAttribute('disabled');
      expect(close).toHaveAttribute('data-disabled');

      fireEvent.click(close);
      await settle();

      expect(screen.getByTestId('popup')).toBeInTheDocument();
    });
  

    it('disables the button', async () => {
      const handleOpenChange = vi.fn();

      const { user } = await renderUpstream(() => (
        <Dialog.Root onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close disabled>Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(handleOpenChange.mock.calls.length).toBe(0);

      const openButton = screen.getByText('Open');
      await user.click(openButton);

      expect(handleOpenChange.mock.calls.length).toBe(1);
      expect(handleOpenChange.mock.calls[0][0]).toBe(true);

      const closeButton = screen.getByText('Close');
      expect(closeButton).toHaveAttribute('disabled');
      expect(closeButton).toHaveAttribute('data-disabled');
      await user.click(closeButton);

      expect(handleOpenChange.mock.calls.length).toBe(1);
    });
  

    it('custom element', async () => {
      const handleOpenChange = vi.fn();

      const { user } = await renderUpstream(() => (
        <Dialog.Root onOpenChange={handleOpenChange}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close disabled render="span" nativeButton={false}>
                Close
              </Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(handleOpenChange.mock.calls.length).toBe(0);

      const openButton = screen.getByText('Open');
      await user.click(openButton);

      expect(handleOpenChange.mock.calls.length).toBe(1);
      expect(handleOpenChange.mock.calls[0][0]).toBe(true);

      const closeButton = screen.getByText('Close');
      expect(closeButton).not.toHaveAttribute('disabled');
      expect(closeButton).toHaveAttribute('data-disabled');
      expect(closeButton).toHaveAttribute('aria-disabled', 'true');
      await user.click(closeButton);

      expect(handleOpenChange.mock.calls.length).toBe(1);
    });
  
});

  describeConformance(
    (props) => <Dialog.Close {...props} />,
    () => ({
      refInstanceof: window.HTMLButtonElement,
      testRenderPropWith: 'button',
      button: true,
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

  const { render: renderUpstream } = createRenderer();
  

  

  it('closes the dialog when undefined is passed to the `onClick` prop', async () => {
    const handleOpenChange = vi.fn();

    const { user } = await renderUpstream(() => (
      <Dialog.Root onOpenChange={handleOpenChange}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Close onClick={undefined}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));

    expect(handleOpenChange.mock.calls.length).toBe(0);

    const openButton = screen.getByText('Open');
    await user.click(openButton);

    expect(handleOpenChange.mock.calls.length).toBe(1);
    expect(handleOpenChange.mock.calls[0][0]).toBe(true);

    const closeButton = screen.getByText('Close');
    await user.click(closeButton);

    expect(handleOpenChange.mock.calls.length).toBe(2);
    expect(handleOpenChange.mock.calls[1][0]).toBe(false);
  });

  it('does not close the dialog when the Base UI click handler is prevented', async () => {
    const handleOpenChange = vi.fn();

    const { user } = await renderUpstream(() => (
      <Dialog.Root defaultOpen modal={false} onOpenChange={handleOpenChange}>
        <Dialog.Portal>
          <Dialog.Popup>
            <Dialog.Close onClick={(event) => event.preventBaseUIHandler()}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));

    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.getByRole('dialog')).not.toBe(null);
    expect(handleOpenChange.mock.calls.length).toBe(0);
  });

  it('does not request another close when clicked after the dialog has closed', async () => {
    const handleOpenChange = vi.fn();
    const handleClick = vi.fn();

    await renderUpstream(() => (
      <Dialog.Root open={false} modal={false} onOpenChange={handleOpenChange}>
        <Dialog.Portal keepMounted>
          <Dialog.Popup>
            <Dialog.Close onClick={handleClick}>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ));

    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));

    expect(handleClick.mock.calls.length).toBe(1);
    expect(handleOpenChange.mock.calls.length).toBe(0);
  });
});
