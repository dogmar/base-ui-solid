import {
  captureRenderError,
  popupFocusPropsTests,
  createRenderer,
  describeConformance,
  isJSDOM,
} from '#test-utils';
import { AlertDialog } from '@base-ui/solid/alert-dialog';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flush } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { Dialog } from '..';
import type { DialogPopup } from './DialogPopup';
import { createRef } from '../../solid-utils/refs';

async function settle() {
  flush();
  await Promise.resolve();
  flush();
  await Promise.resolve();
  flush();
}

describe.skipIf(!isJSDOM)('<Dialog.Popup />', () => {
  const { render: renderUpstream } = createRenderer();
  beforeEach(() => {
    (globalThis as Record<string, any>).BASE_UI_ANIMATIONS_DISABLED = true;
  });

  it('throws a descriptive error when rendered outside <Dialog.Root>', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await captureRenderError(() => <Dialog.Popup />)).toThrow(
      /DialogRootContext is missing|<Dialog.Portal> is missing/,
    );
    spy.mockRestore();
  });

  describe('prop: keepMounted', () => {
    it('keeps the dialog mounted in the DOM when the portal has keepMounted=true', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal keepMounted>
            <Dialog.Popup data-testid="popup" />
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toBeInTheDocument();
      expect(popup).toHaveAttribute('hidden');
      expect(popup).toHaveAttribute('data-closed');

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      expect(popup).not.toHaveAttribute('hidden');
      expect(popup).toHaveAttribute('data-open');
    });

    it('does not keep the dialog mounted when keepMounted is not set', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup" />
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      expect(screen.queryByTestId('popup')).toBeNull();
    });

    it('should keep the dialog mounted when keepMounted=true', async () => {
      await renderUpstream(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal keepMounted>
            <Dialog.Popup />
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.getByRole('dialog', { hidden: true })).toBeInaccessible();
    });

    it.each([
      { name: 'false', keepMounted: false },
      { name: 'undefined', keepMounted: undefined },
    ])('should not keep the dialog mounted when keepMounted=$name', async ({ keepMounted }) => {
      await renderUpstream(() => (
        <Dialog.Root open={false} modal={false}>
          <Dialog.Portal keepMounted={keepMounted}>
            <Dialog.Popup />
          </Dialog.Portal>
        </Dialog.Root>
      ));

      expect(screen.queryByRole('dialog', { hidden: true })).toBe(null);
    });
  });

  describe('ARIA attributes', () => {
    it('renders role="dialog" and wires the title and description ids', async () => {
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              <Dialog.Title data-testid="title">Title text</Dialog.Title>
              <Dialog.Description data-testid="description">Description text</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      const title = screen.getByTestId('title');
      const description = screen.getByTestId('description');

      expect(popup).toHaveAttribute('role', 'dialog');
      expect(popup.getAttribute('aria-labelledby')).toBe(title.id);
      expect(popup.getAttribute('aria-describedby')).toBe(description.id);
    });

    it('removes aria-labelledby and aria-describedby when the parts unmount', async () => {
      const [showParts, setShowParts] = (await import('solid-js')).createSignal(true);
      render(() => (
        <Dialog.Root defaultOpen>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup">
              {showParts() ? <Dialog.Title>Title text</Dialog.Title> : null}
              {showParts() ? <Dialog.Description>Description text</Dialog.Description> : null}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const popup = screen.getByTestId('popup');
      expect(popup).toHaveAttribute('aria-labelledby');

      setShowParts(false);
      await settle();

      expect(popup).not.toHaveAttribute('aria-labelledby');
      expect(popup).not.toHaveAttribute('aria-describedby');
    });
  });

  describe('prop: initialFocus', () => {
    function TestDialog(props: {
      initialFocus?: DialogPopup.Props['initialFocus'];
      extraContent?: JSX.Element;
    }): JSX.Element {
      return (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="popup" initialFocus={props.initialFocus}>
              <input data-testid="first-input" />
              <input data-testid="second-input" />
              {props.extraContent}
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      );
    }

    it('focuses the first focusable element within the popup by default', async () => {
      render(() => <TestDialog />);
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('first-input')).toHaveFocus();
      });
    });

    it('focuses the element provided as a ref when open', async () => {
      const inputRef = createRef<HTMLInputElement>();
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup initialFocus={inputRef}>
              <input data-testid="first-input" />
              <input
                data-testid="second-input"
                ref={(el) => {
                  inputRef.current = el;
                }}
              />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('second-input')).toHaveFocus();
      });
    });

    it('focuses the element returned by the function when open', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup
              initialFocus={() =>
                document.querySelector<HTMLElement>('[data-testid="second-input"]')
              }
            >
              <input data-testid="first-input" />
              <input data-testid="second-input" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('second-input')).toHaveFocus();
      });
    });

    it('does not move focus when initialFocus is false', async () => {
      render(() => <TestDialog initialFocus={false} />);
      await settle();

      const trigger = screen.getByTestId('trigger');
      trigger.focus();
      fireEvent.click(trigger);
      await settle();
      await Promise.resolve();

      expect(screen.getByTestId('first-input')).not.toHaveFocus();
    });

    it('focuses the popup itself rather than inner content when opened by touch', async () => {
      await renderUpstream(() => (
        <Dialog.Root modal={false}>
          <Dialog.Trigger>Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup data-testid="dialog">
              <input data-testid="input" />
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      const trigger = screen.getByText('Open');
      fireEvent.pointerDown(trigger, { pointerType: 'touch' });
      fireEvent.click(trigger, { detail: 1 });

      // On touch the default focuses the popup to avoid opening the virtual keyboard.
      await waitFor(() => {
        expect(screen.getByTestId('dialog')).toHaveFocus();
      });
      expect(screen.getByTestId('input')).not.toHaveFocus();
    });
  });

  describe('prop: finalFocus', () => {
    it('focuses the trigger by default when closed', async () => {
      render(() => (
        <Dialog.Root>
          <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Popup>
              <Dialog.Close data-testid="close">Close</Dialog.Close>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      ));
      await settle();

      const trigger = screen.getByTestId('trigger');
      fireEvent.click(trigger);
      await settle();

      fireEvent.click(screen.getByTestId('close'));
      await settle();

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });

    it('focuses the element provided to the prop when closed', async () => {
      const finalRef = createRef<HTMLButtonElement>();
      render(() => (
        <>
          <button
            data-testid="final"
            ref={(el) => {
              finalRef.current = el;
            }}
          >
            Final
          </button>
          <Dialog.Root>
            <Dialog.Trigger data-testid="trigger">Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup finalFocus={finalRef}>
                <Dialog.Close data-testid="close">Close</Dialog.Close>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        </>
      ));
      await settle();

      fireEvent.click(screen.getByTestId('trigger'));
      await settle();

      fireEvent.click(screen.getByTestId('close'));
      await settle();

      await waitFor(() => {
        expect(screen.getByTestId('final')).toHaveFocus();
      });
    });
  });

  describeConformance(
    (props) => <Dialog.Popup {...props} />,
    () => ({
      refInstanceof: window.HTMLDivElement,
      render: (node) => {
        return render(() => (
          <Dialog.Root open modal={false}>
            <Dialog.Portal>{node()}</Dialog.Portal>
          </Dialog.Root>
        ));
      },
    }),
  );

  describe('prop: id', () => {
    it.each([
      {
        name: 'Dialog',
        role: 'dialog',
        element: (
          <Dialog.Root>
            <Dialog.Trigger>Open</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup id={undefined} />
            </Dialog.Portal>
          </Dialog.Root>
        ),
      },
      {
        name: 'AlertDialog',
        role: 'alertdialog',
        element: (
          <AlertDialog.Root>
            <AlertDialog.Trigger>Open</AlertDialog.Trigger>
            <AlertDialog.Portal>
              <AlertDialog.Popup id={undefined} />
            </AlertDialog.Portal>
          </AlertDialog.Root>
        ),
      },
    ])('keeps the generated id when undefined ($name)', async ({ role, element }) => {
      const { user } = await renderUpstream(() => element);

      const trigger = screen.getByRole('button', { name: 'Open' });
      await user.click(trigger);

      const popup = await screen.findByRole(role);
      expect(popup.id).not.toBe('');
      expect(trigger).toHaveAttribute('aria-controls', popup.id);
    });
  });

  describe.skipIf(isJSDOM)('browser behavior', () => {
    describe('display: contents ancestors', () => {
      it('keeps initial focus working when the popup is wrapped by a display: contents ancestor', async () => {
        const { user } = await renderUpstream(() => (
          <div>
            <button data-testid="outside-before">Outside before</button>
            <Dialog.Root modal={false}>
              <Dialog.Trigger>Open</Dialog.Trigger>
              <Dialog.Portal>
                <form style={{ display: 'contents' }}>
                  <Dialog.Popup data-testid="dialog-popup">
                    <input data-testid="dialog-input" />
                    <button type="button">Close</button>
                  </Dialog.Popup>
                </form>
              </Dialog.Portal>
            </Dialog.Root>
            <button data-testid="outside-after">Outside after</button>
          </div>
        ));

        await user.click(screen.getByText('Open'));

        await waitFor(() => {
          expect(screen.getByTestId('dialog-input')).toHaveFocus();
        });
      });

      it('keeps trap-focus tab cycling inside the popup when wrapped by a display: contents ancestor', async () => {
        const { user } = await renderUpstream(() => (
          <div>
            <button data-testid="outside-before">Outside before</button>
            <Dialog.Root defaultOpen modal="trap-focus">
              <Dialog.Portal>
                <form style={{ display: 'contents' }}>
                  <Dialog.Popup data-testid="dialog-popup">
                    <input data-testid="first-input" />
                    <button type="button" data-testid="second-button">
                      Second
                    </button>
                  </Dialog.Popup>
                </form>
              </Dialog.Portal>
            </Dialog.Root>
            <button data-testid="outside-after">Outside after</button>
          </div>
        ));

        const popup = screen.getByTestId('dialog-popup');

        await waitFor(() => {
          expect(screen.getByTestId('first-input')).toHaveFocus();
        });

        await user.keyboard('[Tab]');
        expect(screen.getByTestId('second-button')).toHaveFocus();

        await user.keyboard('[Tab]');
        await waitFor(() => {
          expect(screen.getByTestId('first-input')).toHaveFocus();
        });
        expect(screen.getByTestId('outside-before')).not.toHaveFocus();
        expect(screen.getByTestId('outside-after')).not.toHaveFocus();

        await user.keyboard('[ShiftLeft>][Tab][/ShiftLeft]');
        await waitFor(() => {
          expect(screen.getByTestId('second-button')).toHaveFocus();
        });
        expect(popup.contains(document.activeElement)).toBe(true);
      });
    });

    describe('nested dialog count', () => {
      it('provides the number of open nested dialogs as a CSS variable', async () => {
        const { user } = await renderUpstream(() => (
          <Dialog.Root>
            <Dialog.Trigger>Trigger 0</Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Popup data-testid="popup0">
                <Dialog.Root>
                  <Dialog.Trigger>Trigger 1</Dialog.Trigger>
                  <Dialog.Portal>
                    <Dialog.Popup data-testid="popup1">
                      <Dialog.Root>
                        <Dialog.Trigger>Trigger 2</Dialog.Trigger>
                        <Dialog.Portal>
                          <Dialog.Popup data-testid="popup2">
                            <Dialog.Close>Close 2</Dialog.Close>
                          </Dialog.Popup>
                        </Dialog.Portal>
                      </Dialog.Root>
                      <Dialog.Close>Close 1</Dialog.Close>
                    </Dialog.Popup>
                  </Dialog.Portal>
                </Dialog.Root>
              </Dialog.Popup>
            </Dialog.Portal>
          </Dialog.Root>
        ));

        await user.click(screen.getByRole('button', { name: 'Trigger 0' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup0')).not.toBe(null);
        });

        const computedStyles = getComputedStyle(screen.getByTestId('popup0'));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');

        await user.click(screen.getByRole('button', { name: 'Trigger 1' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup1')).not.toBe(null);
        });

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('1');

        await user.click(screen.getByRole('button', { name: 'Trigger 2' }));

        await waitFor(() => {
          expect(screen.getByTestId('popup2')).not.toBe(null);
        });

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('2');

        await user.click(screen.getByRole('button', { name: 'Close 2' }));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('1');

        await user.click(screen.getByRole('button', { name: 'Close 1' }));

        expect(computedStyles.getPropertyValue('--nested-dialogs')).toBe('0');
      });
    });
  });

  describe('style hooks', () => {
    it('adds the `nested` and `nested-dialog-open` style hooks if a dialog has a parent dialog', async () => {
      await renderUpstream(() => (
        <Dialog.Root open>
          <Dialog.Portal>
            <Dialog.Popup data-testid="parent-dialog" />
            <Dialog.Root open>
              <Dialog.Portal>
                <Dialog.Popup data-testid="nested-dialog">
                  <Dialog.Root>
                    <Dialog.Portal>
                      <Dialog.Popup />
                    </Dialog.Portal>
                  </Dialog.Root>
                </Dialog.Popup>
              </Dialog.Portal>
            </Dialog.Root>
          </Dialog.Portal>
        </Dialog.Root>
      ));

      const parentDialog = screen.getByTestId('parent-dialog');
      const nestedDialog = screen.getByTestId('nested-dialog');

      expect(parentDialog).not.toHaveAttribute('data-nested');
      expect(nestedDialog).toHaveAttribute('data-nested');

      expect(parentDialog).toHaveAttribute('data-nested-dialog-open');
      expect(nestedDialog).not.toHaveAttribute('data-nested-dialog-open');
    });
  });
});

describe('modal focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Dialog.Root>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Backdrop />
          <Dialog.Popup {...focusProps}>
            {children}
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  });
});
describe('non-modal focus conformance', () => {
  popupFocusPropsTests({
    render: createRenderer().render,
    createComponent: ({ children, ...focusProps }) => (
      <Dialog.Root modal={false}>
        <Dialog.Trigger>Open</Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Popup {...focusProps}>
            {children}
            <Dialog.Close>Close</Dialog.Close>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
    ),
  });
});
